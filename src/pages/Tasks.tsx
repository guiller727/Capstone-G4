import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Download, ListChecks, NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormModal, type Field } from '../components/FormModal';
import { Button, CheckBox, DueChip, EmptyState, IconButton, PageHeader, PriorityBadge, Progress, Segmented, Select } from '../components/ui';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { useFocusFlash } from '../lib/router';
import { PRIORITIES, TASK_CATEGORIES, type Task } from '../lib/types';
import { cx, downloadCSV, PRIORITY_RANK, todayISO, pct } from '../lib/utils';

export const taskFields: Field[] = [
  { name: 'title', label: 'Task title', type: 'text', required: true, placeholder: 'e.g. Revise Scope and Delimitations' },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'category', label: 'Category', type: 'select', options: TASK_CATEGORIES, required: true, half: true },
  { name: 'priority', label: 'Priority', type: 'select', options: PRIORITIES, required: true, half: true },
  { name: 'due_date', label: 'Due date', type: 'date', half: true },
  { name: 'completed', label: 'Completed', type: 'checkbox', half: true },
  { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Links, adviser comments, who is handling it…' },
];

type Filter = 'all' | 'pending' | 'completed' | 'overdue';
type Sort = 'deadline' | 'priority' | 'newest' | 'title';

export function useTaskEditor() {
  const { create, saveEdit } = useStore();
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [defaults, setDefaults] = useState<Partial<Task>>({});
  const modal = editing ? (
    <FormModal
      title={editing === 'new' ? 'Add task' : 'Edit task'}
      fields={taskFields}
      initial={editing === 'new' ? { category: 'Research and Documentation', priority: 'Medium', ...defaults } : editing}
      submitLabel={editing === 'new' ? 'Add task' : 'Save changes'}
      onClose={() => setEditing(null)}
      onSubmit={async (v) =>
        editing === 'new' ? Boolean(await create('tasks', v, 'Task added')) : saveEdit('tasks', editing, v, 'Task saved')
      }
    />
  ) : null;
  return {
    modal,
    openNew: (d: Partial<Task> = {}) => { setDefaults(d); setEditing('new'); },
    openEdit: (t: Task) => setEditing(t),
  };
}

export function Tasks({ focus }: { focus: string | null }) {
  const { state, patch, remove, loading } = useStore();
  const { confirm } = useFeedback();
  const [filter, setFilter] = useState<Filter>('all');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<Sort>('deadline');
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const editor = useTaskEditor();
  const today = todayISO();

  useEffect(() => {
    if (focus?.startsWith('tasks-')) { setFilter('all'); setCategory('all'); }
  }, [focus]);
  useFocusFlash(focus, !loading);

  const counts = useMemo(() => ({
    all: state.tasks.length,
    pending: state.tasks.filter((t) => !t.completed).length,
    completed: state.tasks.filter((t) => t.completed).length,
    overdue: state.tasks.filter((t) => !t.completed && t.due_date && t.due_date < today).length,
  }), [state.tasks, today]);

  const list = useMemo(() => {
    let l = state.tasks.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (filter === 'pending') return !t.completed;
      if (filter === 'completed') return t.completed;
      if (filter === 'overdue') return !t.completed && !!t.due_date && t.due_date < today;
      return true;
    });
    const byDeadline = (a: Task, b: Task) => (a.due_date ?? '9999-99').localeCompare(b.due_date ?? '9999-99');
    const byPriority = (a: Task, b: Task) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    l = [...l].sort((a, b) => {
      if (filter === 'all' && a.completed !== b.completed) return a.completed ? 1 : -1;
      if (sort === 'deadline') return byDeadline(a, b) || byPriority(a, b);
      if (sort === 'priority') return byPriority(a, b) || byDeadline(a, b);
      if (sort === 'title') return a.title.localeCompare(b.title);
      return b.id - a.id;
    });
    return l;
  }, [state.tasks, filter, category, sort, today]);

  const del = async (t: Task) => {
    if (await confirm({ title: 'Delete this task?', message: `“${t.title}” will be removed for everyone.`, confirmLabel: 'Delete task', danger: true })) {
      remove('tasks', t.id, 'Task deleted');
    }
  };

  const exportCSV = () =>
    downloadCSV(`tasks-${today}.csv`, ['Title', 'Description', 'Category', 'Priority', 'Due date', 'Completed', 'Notes'],
      list.map((t) => [t.title, t.description, t.category, t.priority, t.due_date, t.completed ? 'Yes' : 'No', t.notes]));

  return (
    <div>
      <PageHeader
        title="Tasks"
        description={`${counts.completed} of ${counts.all} done${counts.overdue ? `, ${counts.overdue} overdue` : ''}.`}
        actions={<>
          <Button icon={<Download className="h-4 w-4" />} onClick={exportCSV}>Export CSV</Button>
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => editor.openNew()}>Add task</Button>
        </>}
      />
      <Progress value={pct(counts.completed, counts.all)} className="mb-5" />

      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <Segmented<Filter> value={filter} onChange={setFilter} options={[
          { value: 'all', label: 'All', count: counts.all },
          { value: 'pending', label: 'Pending', count: counts.pending },
          { value: 'completed', label: 'Completed', count: counts.completed },
          { value: 'overdue', label: 'Overdue', count: counts.overdue },
        ]} />
        <div className="flex flex-1 gap-2 lg:justify-end">
          <Select label="Category" value={category} onChange={setCategory} className="min-w-0 flex-1 lg:max-w-[260px]"
            options={[{ value: 'all', label: 'All categories' }, ...TASK_CATEGORIES]} />
          <Select label="Sort by" value={sort} onChange={(v) => setSort(v as Sort)} className="shrink-0"
            options={[{ value: 'deadline', label: 'By deadline' }, { value: 'priority', label: 'By priority' }, { value: 'newest', label: 'Newest first' }, { value: 'title', label: 'A–Z' }]} />
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<ListChecks className="h-8 w-8" />}
          title={state.tasks.length ? 'No tasks match these filters' : 'No tasks yet'}
          message={state.tasks.length ? 'Try another filter or category.' : 'Add the first task for the group.'}
          action={!state.tasks.length && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => editor.openNew()}>Add task</Button>} />
      ) : (
        <ul className="card divide-y divide-slate-100 dark:divide-navy-700">
          {list.map((t) => {
            const open = expanded.has(t.id);
            const hasMore = Boolean(t.description || t.notes);
            return (
              <li key={t.id} id={`rec-tasks-${t.id}`} className="px-3 py-3 sm:px-4">
                <div className="flex items-start gap-3">
                  <CheckBox className="mt-0.5" checked={t.completed} label={t.completed ? 'Mark as not done' : 'Mark as done'}
                    onChange={(v) => patch('tasks', t.id, { completed: v })} />
                  <button
                    className="min-w-0 flex-1 text-left"
                    onClick={() => hasMore && setExpanded((s) => { const n = new Set(s); n.has(t.id) ? n.delete(t.id) : n.add(t.id); return n; })}
                    aria-expanded={hasMore ? open : undefined}
                  >
                    <span className={cx('block break-words font-medium', t.completed && 'text-slate-400 line-through dark:text-slate-500')}>{t.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <PriorityBadge priority={t.priority} />
                      <DueChip date={t.due_date} completed={t.completed} />
                      <span>{t.category}</span>
                      {t.notes && <NotebookPen className="h-3.5 w-3.5" aria-label="Has notes" />}
                      {hasMore && <ChevronDown className={cx('h-4 w-4 transition-transform', open && 'rotate-180')} />}
                    </span>
                  </button>
                  <div className="flex shrink-0">
                    <IconButton label="Edit task" onClick={() => editor.openEdit(t)}><Pencil className="h-4 w-4" /></IconButton>
                    <IconButton label="Delete task" onClick={() => del(t)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                  </div>
                </div>
                {open && hasMore && (
                  <div className="ml-9 mt-2 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                    {t.description && <p className="whitespace-pre-wrap">{t.description}</p>}
                    {t.notes && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 dark:bg-navy-900"><span className="font-medium">Notes: </span>{t.notes}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editor.modal}
    </div>
  );
}
