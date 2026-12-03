import { History } from 'lucide-react';
import { EmptyState, PageHeader } from '../components/ui';
import { useData } from '../lib/store';

const RES_LABEL: Record<string, string> = {
  tasks: 'Tasks', reminders: 'Reminders', chapters: 'Paper', chapter_sections: 'Paper', components: 'Hardware',
  expenses: 'Expenses', members: 'Members', software_tasks: 'Software', test_cases: 'Testing', milestones: 'Milestones', workspace: 'Workspace',
};

export function Activity() {
  const { activity_logs } = useData();
  const groups = new Map<string, typeof activity_logs>();
  for (const a of activity_logs) {
    const day = new Date(a.created_at).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    groups.set(day, [...(groups.get(day) ?? []), a]);
  }
  return (
    <div>
      <PageHeader title="Activity" description="The latest 150 changes made by the group. Edits are anonymous because the workspace has no accounts." />
      {activity_logs.length === 0 ? (
        <EmptyState icon={<History className="h-8 w-8" />} title="No activity yet" />
      ) : (
        <div className="space-y-6">
          {[...groups.entries()].map(([day, items]) => (
            <section key={day}>
              <h2 className="mb-2 text-base font-semibold">{day}</h2>
              <ul className="card divide-y divide-slate-100 dark:divide-navy-700">
                {items.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 px-4 py-2.5 text-sm">
                    <span className="w-16 shrink-0 text-xs text-slate-500 tnum">
                      {new Date(a.created_at).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}
                    </span>
                    <span className="w-24 shrink-0 text-xs font-medium text-ebl-600 dark:text-sky-300">{RES_LABEL[a.resource] ?? a.resource}</span>
                    <span className="min-w-0 flex-1 basis-60">{a.message}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
