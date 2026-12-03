import { useState } from 'react';
import { Flag, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormModal, type Field } from '../components/FormModal';
import { Button, CheckBox, EmptyState, IconButton, PageHeader, Progress } from '../components/ui';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { useFocusFlash } from '../lib/router';
import type { Milestone } from '../lib/types';
import { cx, daysBetween, fmtDate, pct, todayISO } from '../lib/utils';

const fields: Field[] = [
  { name: 'title', label: 'Milestone', type: 'text', required: true },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'target_date', label: 'Target date', type: 'date', half: true },
  { name: 'completed_date', label: 'Completed on', type: 'date', half: true, help: 'Filled in automatically when ticked.' },
  { name: 'sort_order', label: 'Order', type: 'number', integer: true, half: true, help: 'Lower numbers appear first.' },
  { name: 'completed', label: 'Completed', type: 'checkbox', half: true },
];

export function Milestones({ focus }: { focus: string | null }) {
  const { state, patch, remove, create, saveEdit, loading } = useStore();
  const { confirm } = useFeedback();
  const [editing, setEditing] = useState<Milestone | 'new' | null>(null);
  useFocusFlash(focus, !loading);
  const today = todayISO();
  const ms = state.milestones;
  const done = ms.filter((m) => m.completed).length;
  const next = ms.find((m) => !m.completed);

  const del = async (m: Milestone) => {
    if (await confirm({ title: 'Delete this milestone?', message: `“${m.title}” will be removed for everyone.`, confirmLabel: 'Delete milestone', danger: true })) remove('milestones', m.id, 'Milestone deleted');
  };
  const timing = (m: Milestone) => {
    if (m.completed) return { text: m.completed_date ? `Completed ${fmtDate(m.completed_date)}` : 'Completed', cls: 'text-pcb-700 dark:text-pcb-400' };
    if (!m.target_date) return { text: 'No target date', cls: 'text-slate-500' };
    const n = daysBetween(today, m.target_date);
    if (n < 0) return { text: `${-n} day${n === -1 ? '' : 's'} behind schedule`, cls: 'text-fail-600 font-semibold' };
    if (n === 0) return { text: 'Due today', cls: 'text-volt-800 dark:text-volt-500 font-semibold' };
    return { text: `In ${n} day${n === 1 ? '' : 's'}`, cls: 'text-slate-500' };
  };

  return (
    <div>
      <PageHeader title="Project milestones" description="Major checkpoints from proposal to final defense, in order."
        actions={<Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add milestone</Button>} />
      <div className="card mb-6 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-slate-500">{done} of {ms.length} milestones reached{next ? `. Next: ${next.title}` : ''}</span>
          <span className="font-display text-2xl font-semibold tnum">{pct(done, ms.length)}%</span>
        </div>
        <Progress value={pct(done, ms.length)} size="lg" className="mt-2" />
      </div>

      {ms.length === 0 ? (
        <EmptyState icon={<Flag className="h-8 w-8" />} title="No milestones yet" action={<Button variant="primary" onClick={() => setEditing('new')}>Add milestone</Button>} />
      ) : (
        <ol className="relative ml-4 border-l-2 border-slate-200 dark:border-navy-600">
          {ms.map((m, i) => {
            const t = timing(m);
            return (
              <li key={m.id} id={`rec-milestones-${m.id}`} className="relative mb-3 pl-6 last:mb-0 sm:pl-8">
                <span className={cx('absolute -left-[13px] top-4 flex h-6 w-6 items-center justify-center rounded-full border-2 font-display text-[11px] font-semibold',
                  m.completed ? 'border-pcb-500 bg-pcb-500 text-white dark:text-navy-950' : m === next ? 'border-ebl-500 bg-white text-ebl-600 dark:bg-navy-900' : 'border-slate-300 bg-white text-slate-500 dark:border-navy-600 dark:bg-navy-900')}>
                  {i + 1}
                </span>
                <div className={cx('card flex items-start gap-3 p-3 sm:p-4', m === next && 'border-ebl-500/50')}>
                  <CheckBox className="mt-0.5" checked={m.completed} label={m.completed ? 'Mark as not reached' : 'Mark as reached'} onChange={(v) => patch('milestones', m.id, { completed: v })} />
                  <div className="min-w-0 flex-1">
                    <p className={cx('font-medium', m.completed && 'text-slate-500')}>{m.title}</p>
                    {m.description && <p className="text-sm text-slate-500 dark:text-slate-400">{m.description}</p>}
                    <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
                      <span className="text-slate-500 tnum">Target {fmtDate(m.target_date)}</span>
                      <span className={t.cls}>{t.text}</span>
                    </p>
                  </div>
                  <IconButton label="Edit milestone" onClick={() => setEditing(m)}><Pencil className="h-4 w-4" /></IconButton>
                  <IconButton label="Delete milestone" onClick={() => del(m)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {editing && (
        <FormModal title={editing === 'new' ? 'Add milestone' : 'Edit milestone'} fields={fields}
          initial={editing === 'new' ? { sort_order: ms.reduce((a, m) => Math.max(a, m.sort_order), 0) + 1 } : editing}
          submitLabel={editing === 'new' ? 'Add milestone' : 'Save changes'}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => (editing === 'new' ? Boolean(await create('milestones', v, 'Milestone added')) : saveEdit('milestones', editing, v, 'Milestone saved'))} />
      )}
    </div>
  );
}
