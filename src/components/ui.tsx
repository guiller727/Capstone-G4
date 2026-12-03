import { forwardRef, useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { cx, dueLabel, dueState } from '../lib/utils';

// ------------------------------------------------------------------ buttons
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; icon?: ReactNode }>(
  function Button({ variant = 'secondary', size = 'md', icon, className, children, ...rest }, ref) {
    return (
      <button
        ref={ref}
        className={cx(
          'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
          size === 'md' ? 'min-h-[42px] px-4 text-[15px]' : 'min-h-[36px] px-3 text-sm',
          variant === 'primary' && 'bg-pcb-600 text-white hover:bg-pcb-700 dark:bg-pcb-500 dark:text-navy-950 dark:hover:bg-pcb-400',
          variant === 'secondary' && 'border border-slate-300 bg-white text-navy-900 hover:bg-slate-50 dark:border-navy-600 dark:bg-navy-800 dark:text-slate-100 dark:hover:bg-navy-700',
          variant === 'ghost' && 'text-slate-600 hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-navy-700 dark:hover:text-white',
          variant === 'danger' && 'bg-fail-500 text-white hover:bg-fail-600',
          className,
        )}
        {...rest}
      >
        {icon}
        {children}
      </button>
    );
  },
);

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-navy-700 dark:hover:text-white',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

// ------------------------------------------------------------------ checkbox
export function CheckBox({ checked, onChange, label, size = 'md', className }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; size?: 'md' | 'lg'; className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
      className={cx('group -m-2 inline-flex shrink-0 items-center justify-center p-2', className)}
    >
      <span
        className={cx(
          'flex items-center justify-center rounded-md border-2 transition-colors',
          size === 'lg' ? 'h-6 w-6' : 'h-[22px] w-[22px]',
          checked
            ? 'border-pcb-500 bg-pcb-500 text-white dark:text-navy-950'
            : 'border-slate-300 bg-white group-hover:border-pcb-500 dark:border-navy-600 dark:bg-navy-900',
        )}
      >
        {checked && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    </button>
  );
}

// ------------------------------------------------------------------ progress
export function Progress({ value, className, tone = 'pcb', size = 'md' }: { value: number; className?: string; tone?: 'pcb' | 'ebl' | 'volt' | 'fail'; size?: 'sm' | 'md' | 'lg' }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx('w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-700', size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-3' : 'h-2', className)}
    >
      <div
        className={cx(
          'h-full rounded-full transition-[width] duration-500',
          tone === 'pcb' && 'bg-pcb-500',
          tone === 'ebl' && 'bg-ebl-500',
          tone === 'volt' && 'bg-volt-500',
          tone === 'fail' && 'bg-fail-500',
        )}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

// ------------------------------------------------------------------ badges
const PRIORITY_STYLE: Record<string, string> = {
  Urgent: 'bg-fail-50 text-fail-700 ring-fail-500/30 dark:bg-fail-700/25 dark:text-red-200',
  High: 'bg-orange-50 text-orange-800 ring-orange-400/40 dark:bg-orange-500/15 dark:text-orange-200',
  Medium: 'bg-ebl-50 text-ebl-700 ring-ebl-500/30 dark:bg-ebl-500/20 dark:text-sky-200',
  Low: 'bg-slate-100 text-slate-600 ring-slate-300 dark:bg-navy-700 dark:text-slate-300 dark:ring-navy-600',
};
export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', className)}>
      {children}
    </span>
  );
}
export const PriorityBadge = ({ priority }: { priority: string }) => <Badge className={PRIORITY_STYLE[priority]}>{priority}</Badge>;

const STATUS_STYLE: Record<string, string> = {
  // test results — the chamber's own tri-tier language
  Pass: 'bg-pcb-50 text-pcb-700 ring-pcb-500/40 dark:bg-pcb-500/15 dark:text-pcb-100',
  Fail: PRIORITY_STYLE.Urgent,
  Review: 'bg-volt-50 text-volt-800 ring-volt-600/50 dark:bg-volt-500/15 dark:text-volt-100',
  'Not Tested': PRIORITY_STYLE.Low,
  // software
  Done: 'bg-pcb-50 text-pcb-700 ring-pcb-500/40 dark:bg-pcb-500/15 dark:text-pcb-100',
  'In Progress': PRIORITY_STYLE.Medium,
  Testing: 'bg-volt-50 text-volt-800 ring-volt-600/50 dark:bg-volt-500/15 dark:text-volt-100',
  Blocked: PRIORITY_STYLE.Urgent,
  'Not Started': PRIORITY_STYLE.Low,
  // components
  'Not Purchased': PRIORITY_STYLE.Low,
  'Partially Purchased': 'bg-volt-50 text-volt-800 ring-volt-600/50 dark:bg-volt-500/15 dark:text-volt-100',
  Purchased: PRIORITY_STYLE.Medium,
  'Acquired / Available': 'bg-pcb-50 text-pcb-700 ring-pcb-500/40 dark:bg-pcb-500/15 dark:text-pcb-100',
  'Not Needed': 'bg-transparent text-slate-500 ring-slate-300 line-through dark:ring-navy-600',
};
export const StatusBadge = ({ status }: { status: string }) => <Badge className={STATUS_STYLE[status]}>{status}</Badge>;
export const statusClass = (s: string) => STATUS_STYLE[s] ?? '';

export function DueChip({ date, completed }: { date: string | null; completed: boolean }) {
  const st = dueState(date, completed);
  if (st === 'none') return null;
  return (
    <span
      className={cx(
        'inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold tnum',
        st === 'overdue' && 'bg-fail-500 text-white',
        st === 'today' && 'bg-volt-500 text-navy-900',
        st === 'soon' && 'bg-ebl-50 text-ebl-700 ring-1 ring-inset ring-ebl-500/30 dark:bg-ebl-500/20 dark:text-sky-200',
        (st === 'later' || st === 'done') && 'text-slate-500 dark:text-slate-400',
      )}
    >
      {dueLabel(date, completed)}
    </span>
  );
}

// ------------------------------------------------------------------ layout bits
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[15px] text-slate-600 dark:text-slate-400">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, sub, tone, onClick }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'fail' | 'pcb' | 'volt' | 'ebl'; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={cx('card flex flex-col p-4 text-left', onClick && 'transition-colors hover:border-pcb-500/60')}
    >
      <span className="text-sm text-slate-500 dark:text-slate-400">{label}</span>
      <span
        className={cx(
          'mt-1 font-display text-2xl font-semibold tnum sm:text-[28px]',
          tone === 'fail' && 'text-fail-600 dark:text-fail-500',
          tone === 'pcb' && 'text-pcb-700 dark:text-pcb-400',
          tone === 'ebl' && 'text-ebl-600 dark:text-sky-300',
        )}
      >
        {value}
      </span>
      {sub && <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sub}</span>}
    </Tag>
  );
}

export function EmptyState({ icon, title, message, action }: { icon?: ReactNode; title: string; message?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center dark:border-navy-600">
      {icon && <div className="mb-3 text-slate-400">{icon}</div>}
      <p className="font-display text-lg font-semibold">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="flex max-w-full overflow-x-auto rounded-lg bg-slate-200/70 p-1 dark:bg-navy-800" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors',
            value === o.value ? 'bg-white text-navy-900 shadow-sm dark:bg-navy-600 dark:text-white' : 'text-slate-600 hover:text-navy-900 dark:text-slate-400 dark:hover:text-white',
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="tnum text-xs opacity-60">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ modal
export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-navy-950/60 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={cx(
          'card flex max-h-[92dvh] w-full animate-slide-in flex-col rounded-b-none sm:rounded-b-xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-navy-700">
          <h2 className="text-lg font-semibold">{title}</h2>
          <IconButton label="Close" onClick={onClose}><X className="h-5 w-5" /></IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-5 py-3.5 sm:flex-row sm:justify-end dark:border-navy-700">{footer}</div>}
      </div>
    </div>
  );
}

export function Select({ value, onChange, options, className, label }: { value: string; onChange: (v: string) => void; options: (string | { value: string; label: string })[]; className?: string; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cx('input min-h-[42px] w-auto py-2 pr-8', className)}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const l = typeof o === 'string' ? o : o.label;
        return <option key={v} value={v}>{l}</option>;
      })}
    </select>
  );
}
