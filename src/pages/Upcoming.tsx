import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BellRing, CalendarDays, ChevronLeft, ChevronRight, List, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormModal, type Field } from '../components/FormModal';
import { Badge, Button, CheckBox, DueChip, EmptyState, IconButton, PageHeader, PriorityBadge, Segmented } from '../components/ui';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { useFocusFlash } from '../lib/router';
import { PRIORITIES, type Reminder } from '../lib/types';
import { addDays, agendaItems, cx, fmtDate, parseISO, toISO, todayISO, type AgendaItem } from '../lib/utils';
import { useTaskEditor } from './Tasks';

const KIND_STYLE: Record<AgendaItem['kind'], string> = {
  task: 'bg-ebl-50 text-ebl-700 ring-ebl-500/30 dark:bg-ebl-500/20 dark:text-sky-200',
  reminder: 'bg-volt-50 text-volt-800 ring-volt-600/40 dark:bg-volt-500/15 dark:text-volt-100',
  milestone: 'bg-pcb-50 text-pcb-700 ring-pcb-500/40 dark:bg-pcb-500/15 dark:text-pcb-100',
};
const KIND_NAME = { task: 'Task', reminder: 'Reminder', milestone: 'Milestone' };
const RESOURCE = { task: 'tasks', reminder: 'reminders', milestone: 'milestones' } as const;

export function Upcoming({ focus }: { focus: string | null }) {
  const { state, patch, remove, create, saveEdit, loading } = useStore();
  const { confirm } = useFeedback();
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [kinds, setKinds] = useState({ task: true, reminder: true, milestone: true });
  const [editing, setEditing] = useState<Reminder | 'new' | null>(null);
  const [newDate, setNewDate] = useState<string>(todayISO());
  const taskEditor = useTaskEditor();
  const today = todayISO();

  useEffect(() => { if (focus) setView('list'); }, [focus]);
  useFocusFlash(focus, !loading);

  const items = useMemo(() => agendaItems(state).filter((i) => kinds[i.kind]), [state, kinds]);

  const reminderFields: Field[] = [
    { name: 'title', label: 'Reminder', type: 'text', required: true, placeholder: 'e.g. Consultation with adviser' },
    { name: 'description', label: 'Details', type: 'textarea' },
    { name: 'remind_date', label: 'Date', type: 'date', required: true, half: true },
    { name: 'remind_time', label: 'Time', type: 'time', half: true },
    { name: 'priority', label: 'Priority', type: 'select', options: PRIORITIES, required: true, half: true },
    { name: 'task_id', label: 'Related task', type: 'select', half: true, options: state.tasks.map((t) => ({ value: String(t.id), label: t.title })) },
    { name: 'completed', label: 'Done', type: 'checkbox' },
  ];

  const openNew = (date = todayISO()) => { setNewDate(date); setEditing('new'); };

  const toggle = (i: AgendaItem, v: boolean) => patch(RESOURCE[i.kind], i.id, { completed: v });
  const edit = (i: AgendaItem) => {
    if (i.kind === 'reminder') setEditing(state.reminders.find((r) => r.id === i.id) ?? null);
    else if (i.kind === 'task') { const t = state.tasks.find((x) => x.id === i.id); if (t) taskEditor.openEdit(t); }
    else window.location.hash = `/milestones?focus=milestones-${i.id}`;
  };
  const del = async (i: AgendaItem) => {
    if (await confirm({ title: 'Delete this reminder?', message: `“${i.title}” will be removed for everyone.`, confirmLabel: 'Delete reminder', danger: true })) {
      remove('reminders', i.id, 'Reminder deleted');
    }
  };

  const Row = ({ i }: { i: AgendaItem }) => (
    <li id={`rec-${i.kind}-${i.id}`} className="flex items-start gap-3 px-3 py-3 sm:px-4">
      <CheckBox className="mt-0.5" checked={i.completed} label={i.completed ? 'Mark as not done' : 'Mark as done'} onChange={(v) => toggle(i, v)} />
      <div className="min-w-0 flex-1">
        <p className={cx('break-words font-medium', i.completed && 'text-slate-400 line-through')}>{i.title}</p>
        {i.description && <p className="mt-0.5 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{i.description}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Badge className={KIND_STYLE[i.kind]}>{KIND_NAME[i.kind]}</Badge>
          {i.priority && <PriorityBadge priority={i.priority} />}
          <DueChip date={i.date} completed={i.completed} />
          <span className="tnum">{fmtDate(i.date)}{i.time ? `, ${i.time}` : ''}</span>
        </div>
      </div>
      <div className="flex shrink-0">
        <IconButton label={`Edit ${KIND_NAME[i.kind].toLowerCase()}`} onClick={() => edit(i)}><Pencil className="h-4 w-4" /></IconButton>
        {i.kind === 'reminder' && <IconButton label="Delete reminder" onClick={() => del(i)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>}
      </div>
    </li>
  );

  const groups = useMemo(() => {
    const open = items.filter((i) => !i.completed);
    return [
      { key: 'overdue', title: 'Overdue', tone: 'text-fail-600', items: open.filter((i) => i.date < today) },
      { key: 'today', title: 'Today', tone: 'text-volt-800 dark:text-volt-500', items: open.filter((i) => i.date === today) },
      { key: 'week', title: 'Next 7 days', tone: 'text-ebl-600 dark:text-sky-300', items: open.filter((i) => i.date > today && i.date <= addDays(today, 7)) },
      { key: 'later', title: 'Later', tone: '', items: open.filter((i) => i.date > addDays(today, 7)) },
      { key: 'done', title: 'Recently completed', tone: 'text-slate-500', items: items.filter((i) => i.completed).reverse().slice(0, 10) },
    ];
  }, [items, today]);

  return (
    <div>
      <PageHeader
        title="Upcoming"
        description="Task deadlines, reminders and milestones in one place."
        actions={<Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => openNew()}>Add reminder</Button>}
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented value={view} onChange={setView} options={[{ value: 'list', label: 'List' }, { value: 'calendar', label: 'Calendar' }]} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {(['task', 'reminder', 'milestone'] as const).map((k) => (
            <button key={k} onClick={() => setKinds((s) => ({ ...s, [k]: !s[k] }))} aria-pressed={kinds[k]}
              className={cx('rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition-opacity', KIND_STYLE[k], !kinds[k] && 'opacity-40')}>
              {KIND_NAME[k]}s
            </button>
          ))}
        </div>
      </div>

      {view === 'list' ? (
        items.length === 0 ? (
          <EmptyState icon={<BellRing className="h-8 w-8" />} title="Nothing scheduled" message="Give tasks a due date or add a reminder." />
        ) : (
          <div className="space-y-5">
            {groups.filter((g) => g.items.length).map((g) => (
              <section key={g.key}>
                <h2 className={cx('mb-2 flex items-center gap-2 text-base font-semibold', g.tone)}>
                  {g.key === 'overdue' && <span className="h-2 w-2 rounded-full bg-fail-500" />}
                  {g.key === 'today' && <span className="h-2 w-2 rounded-full bg-volt-500" />}
                  {g.title} <span className="text-sm font-normal text-slate-500 tnum">{g.items.length}</span>
                </h2>
                <ul className="card divide-y divide-slate-100 dark:divide-navy-700">
                  {g.items.map((i) => <Row key={i.key} i={i} />)}
                </ul>
              </section>
            ))}
          </div>
        )
      ) : (
        <CalendarView items={items} onAdd={openNew} renderRow={(i) => <Row key={i.key} i={i} />} />
      )}

      {editing && (
        <FormModal
          title={editing === 'new' ? 'Add reminder' : 'Edit reminder'}
          fields={reminderFields}
          initial={editing === 'new' ? { priority: 'Medium', remind_date: newDate } : editing}
          submitLabel={editing === 'new' ? 'Add reminder' : 'Save changes'}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => {
            const data = { ...v, task_id: v.task_id ? Number(v.task_id) : null };
            return editing === 'new' ? Boolean(await create('reminders', data, 'Reminder added')) : saveEdit('reminders', editing, data, 'Reminder saved');
          }}
        />
      )}
      {taskEditor.modal}
    </div>
  );
}

function CalendarView({ items, onAdd, renderRow }: { items: AgendaItem[]; onAdd: (d: string) => void; renderRow: (i: AgendaItem) => ReactNode }) {
  const today = todayISO();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const first = parseISO(`${month}-01`);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return toISO(d); });
  const byDate = useMemo(() => {
    const m = new Map<string, AgendaItem[]>();
    for (const i of items) m.set(i.date, [...(m.get(i.date) ?? []), i]);
    return m;
  }, [items]);
  const shift = (n: number) => { const d = new Date(first); d.setMonth(d.getMonth() + n); setMonth(toISO(d).slice(0, 7)); };
  const selectedItems = byDate.get(selected) ?? [];

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
      <div className="card p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between">
          <IconButton label="Previous month" onClick={() => shift(-1)}><ChevronLeft className="h-5 w-5" /></IconButton>
          <div className="text-center">
            <h2 className="text-lg font-semibold">{first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</h2>
            {month !== today.slice(0, 7) && (
              <button className="text-xs font-medium text-ebl-600 hover:underline dark:text-sky-300" onClick={() => { setMonth(today.slice(0, 7)); setSelected(today); }}>Back to today</button>
            )}
          </div>
          <IconButton label="Next month" onClick={() => shift(1)}><ChevronRight className="h-5 w-5" /></IconButton>
        </div>
        <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-500">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-1.5">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-slate-200 dark:bg-navy-700">
          {days.map((d) => {
            const list = byDate.get(d) ?? [];
            const open = list.filter((i) => !i.completed);
            const inMonth = d.startsWith(month);
            const overdue = open.some(() => d < today);
            return (
              <button key={d} onClick={() => setSelected(d)} aria-label={`${fmtDate(d)}, ${list.length} items`} aria-pressed={selected === d}
                className={cx('flex min-h-[54px] flex-col items-stretch bg-white p-1 text-left sm:min-h-[92px] sm:p-1.5 dark:bg-navy-800',
                  !inMonth && 'bg-slate-50 text-slate-400 dark:bg-navy-900 dark:text-slate-600',
                  selected === d && 'ring-2 ring-inset ring-ebl-500')}>
                <span className={cx('mx-auto flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tnum sm:mx-0',
                  d === today && 'bg-volt-500 text-navy-900')}>{parseISO(d).getDate()}</span>
                {/* phones: dots */}
                <span className="mt-1 flex flex-wrap justify-center gap-0.5 sm:hidden">
                  {list.slice(0, 4).map((i) => (
                    <span key={i.key} className={cx('h-1.5 w-1.5 rounded-full', i.completed ? 'bg-slate-300' : overdue ? 'bg-fail-500' : i.kind === 'task' ? 'bg-ebl-500' : i.kind === 'reminder' ? 'bg-volt-600' : 'bg-pcb-500')} />
                  ))}
                </span>
                {/* larger screens: labels */}
                <span className="mt-1 hidden space-y-0.5 sm:block">
                  {list.slice(0, 3).map((i) => (
                    <span key={i.key} className={cx('block truncate rounded px-1 py-0.5 text-[11px] font-medium ring-1 ring-inset',
                      i.completed ? 'text-slate-400 line-through ring-slate-200 dark:ring-navy-600' : d < today ? 'bg-fail-500 text-white ring-fail-500' : KIND_STYLE[i.kind])}>
                      {i.title}
                    </span>
                  ))}
                  {list.length > 3 && <span className="block px-1 text-[11px] text-slate-500">+{list.length - 3} more</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold">{parseISO(selected).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
          <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => onAdd(selected)}>Reminder</Button>
        </div>
        {selectedItems.length === 0 ? (
          <div className="card flex items-center gap-3 px-4 py-6 text-sm text-slate-500"><CalendarDays className="h-5 w-5" />Nothing on this day.</div>
        ) : (
          <ul className="card divide-y divide-slate-100 dark:divide-navy-700">{selectedItems.map(renderRow)}</ul>
        )}
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><List className="h-3.5 w-3.5" />Tap a day to see what is due.</p>
      </div>
    </div>
  );
}
