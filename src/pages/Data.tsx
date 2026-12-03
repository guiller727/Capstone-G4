import { useRef, useState } from 'react';
import { DatabaseBackup, Download, RotateCcw, ShieldAlert, Upload } from 'lucide-react';
import { Button, PageHeader } from '../components/ui';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { downloadBlob } from '../lib/utils';

const TABLE_LABEL: Record<string, string> = {
  members: 'members', chapters: 'chapters', chapter_sections: 'paper parts', tasks: 'tasks', reminders: 'reminders',
  components: 'components', expenses: 'expenses', software_tasks: 'software items', test_cases: 'test cases', milestones: 'milestones',
};

export function DataPage() {
  const { refresh } = useStore();
  const { confirm, toast } = useFeedback();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const data = await api('/backup');
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      downloadBlob(`capstone-tracker-backup-${stamp}.json`, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      toast('Backup downloaded');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const restore = async (f: File) => {
    let backup: any;
    try {
      backup = JSON.parse(await f.text());
    } catch {
      toast('That file is not valid JSON. Choose a backup downloaded from this page.', 'error');
      return;
    }
    if (backup?.app !== 'capstone-tracker' || !backup.data) {
      toast('That file is not a Capstone Tracker backup.', 'error');
      return;
    }
    const summary = Object.entries(TABLE_LABEL)
      .map(([k, l]) => (Array.isArray(backup.data[k]) ? `${backup.data[k].length} ${l}` : null))
      .filter(Boolean)
      .join(', ');
    const ok = await confirm({
      title: 'Replace all current data with this backup?',
      message: (
        <>
          <p>Backup from {backup.exported_at ? new Date(backup.exported_at).toLocaleString('en-PH') : 'an unknown date'}: {summary}.</p>
          <p className="mt-2 font-medium text-fail-600">Everything currently in the tracker will be replaced for the whole group. Download a backup of the current data first if you might need it.</p>
        </>
      ),
      confirmLabel: 'Replace with backup',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await api<{ records: number }>('/restore', { method: 'POST', body: backup });
      await refresh();
      toast(`Restored ${res.records} records from the backup`);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const reset = async (mode: 'empty' | 'starter' | 'sample') => {
    const text = {
      empty: { t: 'Delete every record?', m: 'All chapters, tasks, components, members, expenses, tests and milestones will be deleted for everyone.', b: 'Delete everything' },
      starter: { t: 'Reset to the starter template?', m: 'All current records are replaced with the original chapters, component list, software modules and milestones. Tasks, members and expenses are cleared.', b: 'Reset to template' },
      sample: { t: 'Reset to the sample data?', m: 'All current records are replaced with the starter template plus sample tasks, members, expenses and test cases.', b: 'Load sample data' },
    }[mode];
    if (!(await confirm({ title: text.t, message: <>{text.m} <strong>This cannot be undone.</strong></>, confirmLabel: text.b, danger: true }))) return;
    setBusy(true);
    try {
      await api('/reset', { method: 'POST', body: { mode } });
      await refresh();
      toast('Workspace reset');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Backup and data" description="Save a copy of everything, restore it later, or start over." />

      <section className="card mb-5 p-5">
        <div className="flex gap-4">
          <DatabaseBackup className="mt-0.5 h-6 w-6 shrink-0 text-pcb-600" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">Download a backup</h2>
            <p className="mt-1 text-[15px] text-slate-600 dark:text-slate-400">
              A single JSON file with every chapter, task, reminder, component, member, expense, software item, test case, milestone and the activity log. Keep one before major changes and before your defense.
            </p>
            <Button className="mt-3" variant="primary" icon={<Download className="h-4 w-4" />} disabled={busy} onClick={download}>Download backup</Button>
          </div>
        </div>
      </section>

      <section className="card mb-5 p-5">
        <div className="flex gap-4">
          <Upload className="mt-0.5 h-6 w-6 shrink-0 text-ebl-500" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">Restore from a backup</h2>
            <p className="mt-1 text-[15px] text-slate-600 dark:text-slate-400">
              Replaces all current data with the contents of a backup file. You will see what the file contains and be asked to confirm first.
            </p>
            <input ref={file} type="file" accept="application/json,.json" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) restore(f); }} />
            <Button className="mt-3" icon={<Upload className="h-4 w-4" />} disabled={busy} onClick={() => file.current?.click()}>Choose backup file</Button>
          </div>
        </div>
      </section>

      <section className="card mb-5 p-5">
        <div className="flex gap-4">
          <RotateCcw className="mt-0.5 h-6 w-6 shrink-0 text-fail-500" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">Start over</h2>
            <p className="mt-1 text-[15px] text-slate-600 dark:text-slate-400">
              The tracker started with sample tasks and expenses so every page had something to show. When the group is ready to track real data, reset to the template.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => reset('starter')}>Reset to template</Button>
              <Button disabled={busy} onClick={() => reset('sample')}>Load sample data</Button>
              <Button variant="danger" disabled={busy} onClick={() => reset('empty')}>Delete everything</Button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-volt-600/40 bg-volt-50 p-5 text-navy-900 dark:bg-volt-500/10 dark:text-volt-100">
        <div className="flex gap-4">
          <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-volt-800 dark:text-volt-500" />
          <div>
            <h2 className="text-lg font-semibold">About access</h2>
            <p className="mt-1 text-[15px]">
              There are no accounts. Anyone who has this website's link can view, edit and delete everything, including restoring or resetting data. Share the link only with your group, and download a backup regularly.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
