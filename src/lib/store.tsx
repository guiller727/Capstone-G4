import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, CLIENT_ID } from './api';
import { useFeedback } from './feedback';
import { EMPTY_STATE, type AppState, type ResourceName } from './types';

type Status = 'connecting' | 'live' | 'offline';

interface StoreCtx {
  state: AppState;
  loading: boolean;
  loadError: string | null;
  status: Status;
  refresh: () => Promise<void>;
  /** Create a record. Returns the saved row, or null on failure (a toast is shown). */
  create: <T = any>(resource: ResourceName, data: Record<string, any>, successMsg?: string) => Promise<T | null>;
  /** Quick partial update (checkboxes, inline edits) applied optimistically. */
  patch: (resource: ResourceName, id: number, data: Record<string, any>, successMsg?: string) => Promise<boolean>;
  /** Save from an edit form, with protection against overwriting someone else's newer change. */
  saveEdit: (resource: ResourceName, original: { id: number; updated_at: string }, data: Record<string, any>, successMsg?: string) => Promise<boolean>;
  remove: (resource: ResourceName, id: number, successMsg?: string) => Promise<boolean>;
}

const Ctx = createContext<StoreCtx>(null!);
export const useStore = () => useContext(Ctx);
export const useData = () => useContext(Ctx).state;

export function StoreProvider({ children }: { children: ReactNode }) {
  const { toast, confirm } = useFeedback();
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('connecting');

  // Remote refreshes wait while this tab has writes in flight, so an older
  // server snapshot never flips a checkbox back while it is being saved.
  const pending = useRef(0);
  const refreshQueued = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const fetchSeq = useRef(0);

  const refresh = useCallback(async () => {
    if (pending.current > 0) {
      refreshQueued.current = true;
      return;
    }
    const seq = ++fetchSeq.current;
    try {
      const data = await api<AppState>('/state');
      if (seq !== fetchSeq.current || pending.current > 0) {
        if (pending.current > 0) refreshQueued.current = true;
        return; // a newer fetch or a local write superseded this one
      }
      setState({ ...EMPTY_STATE, ...data });
      setLoadError(null);
    } catch (err) {
      if (seq === fetchSeq.current) setLoadError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const scheduleRefresh = useCallback(
    (delay = 200) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(refresh, delay);
    },
    [refresh],
  );

  const begin = () => { pending.current++; };
  const end = () => {
    pending.current = Math.max(0, pending.current - 1);
    if (pending.current === 0 && refreshQueued.current) {
      refreshQueued.current = false;
      scheduleRefresh(50);
    }
  };

  // Initial load + live updates (Server-Sent Events) + safety nets
  useEffect(() => {
    refresh();
    let es: EventSource | null = null;
    let retry: number | undefined;
    const connect = () => {
      es = new EventSource('/api/events');
      es.addEventListener('hello', () => {
        setStatus('live');
        scheduleRefresh(0); // catch up on anything missed while disconnected
      });
      es.addEventListener('change', (e) => {
        try {
          const evt = JSON.parse((e as MessageEvent).data);
          if (evt.origin === CLIENT_ID && evt.resource !== '*') {
            // Our own write; the activity feed still needs updating
            scheduleRefresh(400);
          } else {
            scheduleRefresh(150);
          }
        } catch {
          scheduleRefresh();
        }
      });
      es.onerror = () => {
        setStatus('offline');
        if (es && es.readyState === EventSource.CLOSED) {
          es.close();
          retry = window.setTimeout(connect, 4000);
        }
      };
    };
    connect();
    const onVisible = () => document.visibilityState === 'visible' && scheduleRefresh(0);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    const poll = window.setInterval(() => scheduleRefresh(0), 60_000);
    return () => {
      es?.close();
      window.clearTimeout(retry);
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [refresh, scheduleRefresh]);

  const replaceRow = (resource: ResourceName, row: any) =>
    setState((s) => ({ ...s, [resource]: (s[resource] as any[]).map((r) => (r.id === row.id ? row : r)) }));

  const create = useCallback<StoreCtx['create']>(async (resource, data, successMsg) => {
    begin();
    try {
      const row = await api(`/${resource}`, { method: 'POST', body: data });
      setState((s) => ({ ...s, [resource]: [...(s[resource] as any[]), row] }));
      if (successMsg) toast(successMsg);
      return row;
    } catch (err) {
      toast((err as Error).message, 'error');
      return null;
    } finally {
      end();
    }
  }, [toast]);

  const patch = useCallback<StoreCtx['patch']>(async (resource, id, data, successMsg) => {
    begin();
    setState((s) => ({ ...s, [resource]: (s[resource] as any[]).map((r) => (r.id === id ? { ...r, ...data } : r)) }));
    try {
      const row = await api(`/${resource}/${id}`, { method: 'PATCH', body: data });
      replaceRow(resource, row);
      if (successMsg) toast(successMsg);
      return true;
    } catch (err) {
      toast((err as Error).message, 'error');
      refreshQueued.current = true;
      return false;
    } finally {
      end();
    }
  }, [toast]);

  const saveEdit = useCallback<StoreCtx['saveEdit']>(async (resource, original, data, successMsg) => {
    begin();
    try {
      let row;
      try {
        row = await api(`/${resource}/${original.id}`, {
          method: 'PATCH',
          body: { ...data, _expected_updated_at: original.updated_at },
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 409 && err.body?.conflict) {
          const overwrite = await confirm({
            title: 'This record changed while you were editing',
            message: 'Another group member saved a change to it a moment ago. Save your version anyway, or discard your edits and keep theirs?',
            confirmLabel: 'Save my version',
            cancelLabel: 'Keep theirs',
          });
          if (!overwrite) {
            refreshQueued.current = true;
            toast('Your edits were discarded. Showing the latest version.', 'info');
            return true;
          }
          row = await api(`/${resource}/${original.id}`, { method: 'PATCH', body: { ...data, _force: true } });
        } else {
          throw err;
        }
      }
      replaceRow(resource, row);
      if (successMsg) toast(successMsg);
      return true;
    } catch (err) {
      toast((err as Error).message, 'error');
      if (err instanceof ApiError && err.status === 404) refreshQueued.current = true;
      return false;
    } finally {
      end();
    }
  }, [toast, confirm]);

  const remove = useCallback<StoreCtx['remove']>(async (resource, id, successMsg) => {
    begin();
    let snapshot: any[] = [];
    setState((s) => {
      snapshot = s[resource] as any[];
      const next = { ...s, [resource]: snapshot.filter((r) => r.id !== id) };
      if (resource === 'chapters') next.chapter_sections = s.chapter_sections.filter((x) => x.chapter_id !== id);
      return next;
    });
    try {
      await api(`/${resource}/${id}`, { method: 'DELETE' });
      if (successMsg) toast(successMsg);
      return true;
    } catch (err) {
      toast((err as Error).message, 'error');
      refreshQueued.current = true;
      return false;
    } finally {
      end();
    }
  }, [toast]);

  const value = useMemo(
    () => ({ state, loading, loadError, status, refresh, create, patch, saveEdit, remove }),
    [state, loading, loadError, status, refresh, create, patch, saveEdit, remove],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
