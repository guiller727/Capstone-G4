import { useEffect, useMemo, useState } from 'react';
import { Code2, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormModal, type Field } from '../components/FormModal';
import { Button, CheckBox, EmptyState, IconButton, PageHeader, PriorityBadge, Progress, Segmented, statusClass } from '../components/ui';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { useFocusFlash } from '../lib/router';
import { PRIORITIES, SOFTWARE_STATUSES, type SoftwareTask } from '../lib/types';
import { cx, pct } from '../lib/utils';

const fields: Field[] = [
  { name: 'name', label: 'Task / module name', type: 'text', required: true },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'status', label: 'Status', type: 'select', options: SOFTWARE_STATUSES, required: true, half: true },
  { name: 'priority', label: 'Priority', type: 'select', options: PRIORITIES, required: true, half: true },
  { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Branch, blockers, test results…' },
];

export function Software({ focus }: { focus: string | null }) {
  const { state, patch, remove, create, saveEdit, loading } = useStore();
  const { confirm } = useFeedback();
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState<SoftwareTask | 'new' | null>(null);
  useEffect(() => { if (focus) setFilter('all'); }, [focus]);
  useFocusFlash(focus, !loading);

  const items = state.software_tasks;
  const done = items.filter((i) => i.completed).length;
  const counts = useMemo(() => Object.fromEntries(SOFTWARE_STATUSES.map((s) => [s, items.filter((i) => i.status === s).length])), [items]);
  const list = items.filter((i) => filter === 'all' || i.status === filter);

  const del = async (i: SoftwareTask) => {
    if (await confirm({ title: 'Delete this item?', message: `“${i.name}” will be removed for everyone.`, confirmLabel: 'Delete item', danger: true })) remove('software_tasks', i.id, 'Item deleted');
  };

  return (
    <div>
      <PageHeader title="Software development" description="Progress of each module in the inspection pipeline, from camera capture to Pass / Fail / Review."
        actions={<Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add item</Button>} />

      <div className="card mb-5 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-slate-500">{done} of {items.length} modules done</span>
          <span className="font-display text-2xl font-semibold tnum">{pct(done, items.length)}%</span>
        </div>
        <Progress value={pct(done, items.length)} size="lg" className="mt-2" />
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          {SOFTWARE_STATUSES.map((s) => <span key={s}><span className="font-semibold text-slate-700 dark:text-slate-200 tnum">{counts[s]}</span> {s}</span>)}
        </div>
      </div>

      <div className="mb-3">
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All', count: items.length }, ...SOFTWARE_STATUSES.map((s) => ({ value: s, label: s, count: counts[s] }))]} />
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<Code2 className="h-8 w-8" />} title={items.length ? 'Nothing with this status' : 'No software items yet'} />
      ) : (
        <ul className="card divide-y divide-slate-100 dark:divide-navy-700">
          {list.map((i) => (
            <li key={i.id} id={`rec-software_tasks-${i.id}`} className="flex flex-wrap items-start gap-3 px-3 py-3 sm:flex-nowrap sm:px-4">
              <CheckBox className="mt-0.5" checked={i.completed} label={i.completed ? 'Mark as not done' : 'Mark as done'} onChange={(v) => patch('software_tasks', i.id, { completed: v })} />
              <div className="min-w-0 flex-1">
                <p className={cx('font-medium', i.completed && 'text-slate-400 line-through')}>{i.name}</p>
                {i.description && <p className="text-sm text-slate-500 dark:text-slate-400">{i.description}</p>}
                {i.notes && <p className="mt-1 whitespace-pre-wrap rounded-md bg-slate-50 px-2 py-1 text-xs text-slate-600 dark:bg-navy-900 dark:text-slate-300">{i.notes}</p>}
              </div>
              <div className="ml-9 flex w-full items-center gap-2 sm:ml-0 sm:w-auto">
                <PriorityBadge priority={i.priority} />
                <select aria-label={`Status of ${i.name}`} value={i.status} onChange={(e) => patch('software_tasks', i.id, { status: e.target.value })}
                  className={cx('cursor-pointer rounded-md border-0 py-1.5 pl-2 pr-7 text-xs font-semibold ring-1 ring-inset', statusClass(i.status))}>
                  {SOFTWARE_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
                <span className="flex-1 sm:hidden" />
                <IconButton label="Edit item" onClick={() => setEditing(i)}><Pencil className="h-4 w-4" /></IconButton>
                <IconButton label="Delete item" onClick={() => del(i)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <FormModal title={editing === 'new' ? 'Add software item' : 'Edit software item'} fields={fields}
          initial={editing === 'new' ? { status: 'Not Started', priority: 'Medium' } : editing}
          submitLabel={editing === 'new' ? 'Add item' : 'Save changes'}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => (editing === 'new' ? Boolean(await create('software_tasks', v, 'Item added')) : saveEdit('software_tasks', editing, v, 'Item saved'))} />
      )}
    </div>
  );
}
