import { useMemo } from 'react';
import { CalendarClock, Flag } from 'lucide-react';
import { BoardMap } from '../components/BoardMap';
import { Badge, DueChip, EmptyState, Progress, StatCard } from '../components/ui';
import { useStore } from '../lib/store';
import { navigate } from '../lib/router';
import { agendaItems, computeStats, cx, fmtDate, fmtPeso, fmtRelative, sectionsOf, sortChapters, todayISO, addDays } from '../lib/utils';

const KIND_LABEL = { task: 'Task', reminder: 'Reminder', milestone: 'Milestone' } as const;

export function Dashboard() {
  const { state } = useStore();
  const stats = useMemo(() => computeStats(state), [state]);
  const today = todayISO();

  const upcoming = useMemo(
    () => agendaItems(state).filter((i) => !i.completed && i.date <= addDays(today, 14)).slice(0, 8),
    [state, today],
  );
  const nextMilestones = useMemo(
    () => state.milestones.filter((m) => !m.completed).sort((a, b) => (a.target_date ?? '9999').localeCompare(b.target_date ?? '9999')).slice(0, 5),
    [state.milestones],
  );
  const chapters = sortChapters(state.chapters);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="max-w-4xl text-[22px] font-semibold leading-snug tracking-tight sm:text-[28px]">
          Portable Edge-AI Inspection Chamber for Dual-Sided PCB Component Detection
        </h1>
        <p className="mt-1 text-[15px] text-slate-600 dark:text-slate-400">
          Pass, Fail and Review classification on Raspberry Pi 5 with YOLOv8. Every figure below is calculated from the group's records.
        </p>
      </div>

      <BoardMap stats={stats} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Tasks completed" value={`${stats.tasks.done}/${stats.tasks.total}`} sub={`${stats.tasks.pending} pending`} tone="pcb" onClick={() => navigate('tasks')} />
        <StatCard label="Overdue tasks" value={stats.tasks.overdue} sub={stats.tasks.overdue ? 'Needs attention' : 'All on schedule'} tone={stats.tasks.overdue ? 'fail' : undefined} onClick={() => navigate('tasks')} />
        <StatCard label="Paper completion" value={`${stats.paper.pct}%`} sub={`${stats.paper.done} of ${stats.paper.total} parts`} tone="ebl" onClick={() => navigate('paper')} />
        <StatCard label="Group expenses" value={fmtPeso(stats.expenses.total)} sub={`${fmtPeso(stats.expenses.unpaid)} not yet settled`} onClick={() => navigate('expenses')} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card min-w-0 p-4 sm:p-5 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Upcoming deadlines</h2>
            <a href="#/upcoming" className="text-sm font-medium text-ebl-600 hover:underline dark:text-sky-300">Open calendar</a>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState icon={<CalendarClock className="h-8 w-8" />} title="Nothing due in the next two weeks" message="Add due dates to tasks or create reminders to see them here." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-navy-700">
              {upcoming.map((i) => (
                <li key={i.key}>
                  <button
                    onClick={() => navigate(i.kind === 'task' ? 'tasks' : i.kind === 'milestone' ? 'milestones' : 'upcoming', i.kind === 'task' ? `tasks-${i.id}` : i.kind === 'milestone' ? `milestones-${i.id}` : `reminder-${i.id}`)}
                    className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-left"
                  >
                    <span className="hidden w-20 shrink-0 text-xs text-slate-500 sm:block dark:text-slate-400">{KIND_LABEL[i.kind]}</span>
                    <span className="min-w-0 flex-1 basis-48 truncate font-medium"><span className="mr-2 text-xs font-normal text-slate-500 sm:hidden">{KIND_LABEL[i.kind]}</span>{i.title}</span>
                    <DueChip date={i.date} completed={false} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card min-w-0 p-4 sm:p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recent activity</h2>
            <a href="#/activity" className="text-sm font-medium text-ebl-600 hover:underline dark:text-sky-300">See all</a>
          </div>
          {state.activity_logs.length === 0 ? (
            <p className="text-sm text-slate-500">No changes yet.</p>
          ) : (
            <ul className="space-y-3">
              {state.activity_logs.slice(0, 7).map((a) => (
                <li key={a.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-pcb-500" />
                  <span className="min-w-0 flex-1">
                    <span className="text-slate-700 dark:text-slate-200">{a.message}</span>
                    <span className="block text-xs text-slate-500">{fmtRelative(a.created_at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Paper by chapter</h2>
            <span className="font-display text-lg font-semibold tnum">{stats.paper.pct}%</span>
          </div>
          <ul className="space-y-3.5">
            {chapters.map((c) => {
              const parts = sectionsOf(state.chapter_sections, c.id);
              const done = parts.length ? parts.filter((p) => p.completed).length : c.completed ? 1 : 0;
              const total = parts.length || 1;
              return (
                <li key={c.id}>
                  <button className="block w-full text-left" onClick={() => navigate('paper', `chapter-${c.id}`)}>
                    <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate"><span className="font-display font-semibold">Ch. {c.number}</span> {c.title}</span>
                      <span className="shrink-0 text-slate-500 tnum">{done}/{total}</span>
                    </span>
                    <Progress value={(done / total) * 100} tone="ebl" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Next milestones</h2>
            <a href="#/milestones" className="text-sm font-medium text-ebl-600 hover:underline dark:text-sky-300">All milestones</a>
          </div>
          {nextMilestones.length === 0 ? (
            <EmptyState icon={<Flag className="h-8 w-8" />} title="No open milestones" />
          ) : (
            <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5 dark:border-navy-600">
              {nextMilestones.map((m) => (
                <li key={m.id} className="relative">
                  <span className={cx('absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white dark:border-navy-800', m.target_date && m.target_date < today ? 'bg-fail-500' : 'bg-ebl-500')} />
                  <button className="block text-left" onClick={() => navigate('milestones', `milestones-${m.id}`)}>
                    <span className="font-medium">{m.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                      {fmtDate(m.target_date)}
                      {m.target_date && m.target_date < today && <Badge className="bg-fail-50 text-fail-700 ring-fail-500/30">Behind schedule</Badge>}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm dark:border-navy-700">
            <div>
              <span className="text-slate-500">Hardware procured</span>
              <Progress value={stats.procurement.pct} className="mt-1.5" />
              <span className="mt-1 block text-xs text-slate-500">{stats.procurement.pct}% · {stats.procurement.needed} still needed</span>
            </div>
            <div>
              <span className="text-slate-500">Tests run</span>
              <Progress value={stats.tests.total ? (stats.tests.run / stats.tests.total) * 100 : 0} className="mt-1.5" tone="volt" />
              <span className="mt-1 block text-xs text-slate-500">{stats.tests.pass} pass, {stats.tests.fail} fail, {stats.tests.review} review</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
