import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BookOpen, Bell, CalendarClock, Code2, Cpu, DatabaseBackup, Flag, History, LayoutDashboard,
  ListChecks, Moon, MoreHorizontal, ScanSearch, Search, Sun, Wallet, X,
} from 'lucide-react';
import { LogoMark } from './Logo';
import { GlobalSearch } from './Search';
import { useStore } from '../lib/store';
import { navigate, type Page } from '../lib/router';
import { agendaItems, cx, todayISO } from '../lib/utils';

export const NAV: { page: Page; label: string; icon: typeof ListChecks }[] = [
  { page: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { page: 'tasks', label: 'Tasks', icon: ListChecks },
  { page: 'upcoming', label: 'Upcoming', icon: CalendarClock },
  { page: 'paper', label: 'Research paper', icon: BookOpen },
  { page: 'hardware', label: 'Hardware', icon: Cpu },
  { page: 'expenses', label: 'Expenses', icon: Wallet },
  { page: 'software', label: 'Software', icon: Code2 },
  { page: 'testing', label: 'Testing', icon: ScanSearch },
  { page: 'milestones', label: 'Milestones', icon: Flag },
  { page: 'activity', label: 'Activity', icon: History },
  { page: 'data', label: 'Backup & data', icon: DatabaseBackup },
];
const MOBILE_PRIMARY: Page[] = ['dashboard', 'tasks', 'upcoming', 'paper'];

export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch { /* private mode */ }
  };
  return { dark, toggle };
}

function useAlertCount() {
  const { state } = useStore();
  return useMemo(() => {
    const t = todayISO();
    return agendaItems(state).filter((i) => !i.completed && i.date <= t).length;
  }, [state]);
}

function LiveDot() {
  const { status } = useStore();
  const label = status === 'live' ? 'Live: changes sync automatically' : status === 'connecting' ? 'Connecting…' : 'Offline: reconnecting';
  return (
    <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400" title={label}>
      <span className="relative flex h-2.5 w-2.5">
        {status === 'live' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pcb-400 opacity-50 motion-reduce:hidden" />}
        <span className={cx('relative inline-flex h-2.5 w-2.5 rounded-full', status === 'live' ? 'bg-pcb-500' : status === 'connecting' ? 'bg-volt-500' : 'bg-fail-500')} />
      </span>
      <span className="hidden sm:inline">{status === 'live' ? 'Live' : status === 'connecting' ? 'Connecting' : 'Offline'}</span>
    </span>
  );
}

function SidebarNav({ page, onPick, alerts }: { page: Page; onPick?: () => void; alerts: number }) {
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Sections">
      {NAV.map(({ page: p, label, icon: Icon }) => (
        <a
          key={p}
          href={`#/${p}`}
          onClick={onPick}
          aria-current={page === p ? 'page' : undefined}
          className={cx(
            'group relative flex min-h-[42px] items-center gap-3 rounded-lg px-3 text-[15px] transition-colors',
            page === p ? 'bg-white/10 font-medium text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white',
          )}
        >
          {page === p && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-pcb-500" />}
          <Icon className={cx('h-[18px] w-[18px]', page === p ? 'text-pcb-400' : 'text-slate-400 group-hover:text-slate-200')} />
          <span className="flex-1">{label}</span>
          {p === 'upcoming' && alerts > 0 && (
            <span className="rounded-full bg-volt-500 px-1.5 text-xs font-bold text-navy-900 tnum">{alerts}</span>
          )}
        </a>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <a href="#/dashboard" className="flex items-center gap-3">
      <LogoMark className="h-10 w-10 shrink-0" />
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-[17px] font-semibold text-white">Capstone Tracker</span>
        <span className="block truncate text-xs text-slate-400">Edge-AI PCB Inspection Chamber</span>
      </span>
    </a>
  );
}

export function Layout({ page, children }: { page: Page; children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const { dark, toggle } = useTheme();
  const alerts = useAlertCount();

  useEffect(() => { setDrawer(false); setMobileSearch(false); }, [page]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [page]);

  return (
    <div className="min-h-dvh lg:pl-[264px]">
      {/* Desktop sidebar */}
      <aside className="no-print bg-circuit fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-navy-700 px-4 py-5 lg:flex">
        <div className="px-1"><Brand /></div>
        <div className="mt-7 flex-1 overflow-y-auto"><SidebarNav page={page} alerts={alerts} /></div>
        <p className="mt-4 px-2 text-xs leading-relaxed text-slate-500">
          Shared workspace. Anyone with this link can view and edit.
        </p>
      </aside>

      {/* Top bar */}
      <header className="no-print sticky top-0 z-20 border-b border-slate-200/80 bg-paper/90 backdrop-blur dark:border-navy-700 dark:bg-navy-950/90">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:px-6 lg:h-16">
          <a href="#/dashboard" className="lg:hidden"><LogoMark className="h-8 w-8" /></a>
          <span className="truncate font-display text-base font-semibold lg:hidden">Capstone Tracker</span>
          <div className="hidden max-w-md flex-1 lg:block"><GlobalSearch /></div>
          <div className="flex-1" />
          <LiveDot />
          <button
            onClick={() => setMobileSearch(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-navy-800"
            aria-label="Search"
          >
            <Search className="h-5 w-5" />
          </button>
          <button
            onClick={() => navigate('upcoming')}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"
            aria-label={alerts ? `${alerts} items due today or overdue` : 'No items due today'}
            title={alerts ? `${alerts} due today or overdue` : 'Nothing due today'}
          >
            <Bell className="h-5 w-5" />
            {alerts > 0 && (
              <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-fail-500 px-1 text-[11px] font-bold text-white tnum">
                {alerts}
              </span>
            )}
          </button>
          <button
            onClick={toggle}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={dark ? 'Light mode' : 'Dark mode'}
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
        {mobileSearch && (
          <div className="flex items-center gap-2 border-t border-slate-200 px-3 py-2 lg:hidden dark:border-navy-700">
            <GlobalSearch autoFocus onDone={() => setMobileSearch(false)} />
            <button onClick={() => setMobileSearch(false)} className="p-2 text-slate-500" aria-label="Close search"><X className="h-5 w-5" /></button>
          </div>
        )}
      </header>

      <main className="print-area mx-auto max-w-7xl px-3 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-7">{children}</main>

      {/* Mobile bottom navigation */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-navy-700 bg-navy-900 pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
        <div className="grid grid-cols-5">
          {MOBILE_PRIMARY.map((p) => {
            const item = NAV.find((n) => n.page === p)!;
            const Icon = item.icon;
            return (
              <a key={p} href={`#/${p}`} aria-current={page === p ? 'page' : undefined}
                className={cx('relative flex min-h-[58px] flex-col items-center justify-center gap-1 text-[11px]', page === p ? 'text-pcb-400' : 'text-slate-400')}>
                <Icon className="h-5 w-5" />
                {item.label === 'Research paper' ? 'Paper' : item.label}
                {p === 'upcoming' && alerts > 0 && <span className="absolute right-[22%] top-2 h-2 w-2 rounded-full bg-volt-500" />}
              </a>
            );
          })}
          <button
            onClick={() => setDrawer(true)}
            className={cx('flex min-h-[58px] flex-col items-center justify-center gap-1 text-[11px]', !MOBILE_PRIMARY.includes(page) ? 'text-pcb-400' : 'text-slate-400')}
          >
            <MoreHorizontal className="h-5 w-5" />
            More
          </button>
        </div>
      </nav>

      {/* Mobile drawer */}
      {drawer && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-0 bg-navy-950/60" />
          <div className="bg-circuit absolute inset-y-0 left-0 flex w-[82%] max-w-[300px] animate-slide-in flex-col px-4 py-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setDrawer(false)} className="p-2 text-slate-300" aria-label="Close menu"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-6 flex-1 overflow-y-auto"><SidebarNav page={page} alerts={alerts} onPick={() => setDrawer(false)} /></div>
            <p className="mt-4 px-2 text-xs text-slate-500">Anyone with this link can view and edit.</p>
          </div>
        </div>
      )}
    </div>
  );
}
