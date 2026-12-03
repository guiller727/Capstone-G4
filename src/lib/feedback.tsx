import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cx } from './utils';

// ------------------------------------------------------------------ toasts
type ToastKind = 'success' | 'error' | 'info';
interface ToastItem { id: number; kind: ToastKind; message: string }

// ------------------------------------------------------------------ confirm
export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface FeedbackCtx {
  toast: (message: string, kind?: ToastKind) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}
const Ctx = createContext<FeedbackCtx>(null!);
export const useFeedback = () => useContext(Ctx);

let toastSeq = 1;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  const toast = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = toastSeq++;
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3200);
  }, []);

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })),
    [],
  );

  const close = (v: boolean) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <div
        className="no-print pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:pr-6"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              'pointer-events-auto flex w-full max-w-sm animate-slide-in items-start gap-3 rounded-lg px-4 py-3 text-sm shadow-lift',
              'bg-navy-900 text-white dark:bg-slate-100 dark:text-navy-900',
            )}
          >
            {t.kind === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-pcb-400 dark:text-pcb-700" />}
            {t.kind === 'error' && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-fail-500" />}
            {t.kind === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-ebl-100 dark:text-ebl-600" />}
            <span className="flex-1">{t.message}</span>
            <button
              className="opacity-60 hover:opacity-100"
              onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {dialog && <ConfirmDialog opts={dialog} onClose={close} />}
    </Ctx.Provider>
  );
}

function ConfirmDialog({ opts, onClose }: { opts: ConfirmOptions; onClose: (v: boolean) => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="no-print fixed inset-0 z-[80] flex items-end justify-center bg-navy-950/60 p-4 sm:items-center" onClick={() => onClose(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        className="card w-full max-w-md animate-slide-in p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex gap-3">
          {opts.danger && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fail-50 text-fail-600 dark:bg-fail-700/30">
              <AlertTriangle className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{opts.title}</h2>
            {opts.message && <div className="mt-1 text-[15px] text-slate-600 dark:text-slate-300">{opts.message}</div>}
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="rounded-lg border border-slate-300 px-4 py-2.5 font-medium hover:bg-slate-50 dark:border-navy-600 dark:hover:bg-navy-700" onClick={() => onClose(false)}>
            {opts.cancelLabel ?? 'Cancel'}
          </button>
          <button
            ref={btn}
            className={cx(
              'rounded-lg px-4 py-2.5 font-medium text-white',
              opts.danger ? 'bg-fail-500 hover:bg-fail-600' : 'bg-pcb-600 hover:bg-pcb-700',
            )}
            onClick={() => onClose(true)}
          >
            {opts.confirmLabel ?? 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}
