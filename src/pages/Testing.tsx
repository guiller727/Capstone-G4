import { useEffect, useState } from 'react';
import { Download, Pencil, Plus, ScanSearch, Trash2 } from 'lucide-react';
import { FormModal, type Field } from '../components/FormModal';
import { Button, EmptyState, IconButton, PageHeader, Segmented, StatCard, StatusBadge } from '../components/ui';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { useFocusFlash } from '../lib/router';
import { TEST_STATUSES, type TestCase } from '../lib/types';
import { downloadCSV, fmtDate, pct, todayISO } from '../lib/utils';

const fields: Field[] = [
  { name: 'test_code', label: 'Test case ID', type: 'text', required: true, half: true, placeholder: 'TC-004' },
  { name: 'status', label: 'Result', type: 'select', options: [...TEST_STATUSES], required: true, half: true },
  { name: 'description', label: 'Test description', type: 'textarea', required: true },
  { name: 'pcb_type', label: 'PCB type', type: 'text', half: true, placeholder: 'e.g. Arduino Uno clone' },
  { name: 'pcb_side', label: 'PCB side', type: 'select', options: ['Front', 'Back'], required: true, half: true },
  { name: 'expected_result', label: 'Expected result', type: 'textarea' },
  { name: 'actual_result', label: 'Actual result', type: 'textarea' },
  { name: 'date_tested', label: 'Date tested', type: 'date', half: true },
  { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Confidence scores, lighting, inference time…' },
];

export function Testing({ focus }: { focus: string | null }) {
  const { state, remove, create, saveEdit, patch, loading } = useStore();
  const { confirm } = useFeedback();
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState<TestCase | 'new' | null>(null);
  useEffect(() => { if (focus) setFilter('all'); }, [focus]);
  useFocusFlash(focus, !loading);

  const tests = state.test_cases;
  const c = (s: string) => tests.filter((t) => t.status === s).length;
  const run = tests.length - c('Not Tested');
  const list = tests.filter((t) => filter === 'all' || t.status === filter);

  const nextCode = () => {
    const n = tests.reduce((m, t) => Math.max(m, Number(t.test_code.match(/(\d+)\s*$/)?.[1] ?? 0)), 0) + 1;
    return `TC-${String(n).padStart(3, '0')}`;
  };
  const del = async (t: TestCase) => {
    if (await confirm({ title: `Delete ${t.test_code}?`, message: 'This test record will be removed for everyone.', confirmLabel: 'Delete test case', danger: true })) remove('test_cases', t.id, 'Test case deleted');
  };
  const exportCSV = () => downloadCSV(`test-cases-${todayISO()}.csv`,
    ['Test case ID', 'Description', 'PCB type', 'PCB side', 'Expected result', 'Actual result', 'Status', 'Date tested', 'Notes'],
    tests.map((t) => [t.test_code, t.description, t.pcb_type, t.pcb_side, t.expected_result, t.actual_result, t.status, t.date_tested, t.notes]));

  return (
    <div>
      <PageHeader title="Testing and evaluation" description="Record each inspection run and compare the chamber's verdict with the expected result."
        actions={<>
          <Button icon={<Download className="h-4 w-4" />} onClick={exportCSV}>Export CSV</Button>
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add test case</Button>
        </>} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Pass" value={c('Pass')} tone="pcb" sub={run ? `${pct(c('Pass'), run)}% of tests run` : 'No tests run yet'} />
        <StatCard label="Fail" value={c('Fail')} tone={c('Fail') ? 'fail' : undefined} />
        <StatCard label="Review" value={c('Review')} sub="Needs manual check" />
        <StatCard label="Not tested" value={c('Not Tested')} sub={`${run} of ${tests.length} run`} />
      </div>

      <div className="mb-3">
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All', count: tests.length }, ...TEST_STATUSES.map((s) => ({ value: s, label: s, count: c(s) }))]} />
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<ScanSearch className="h-8 w-8" />} title={tests.length ? 'No tests with this result' : 'No test cases yet'}
          action={!tests.length && <Button variant="primary" onClick={() => setEditing('new')}>Add test case</Button>} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {list.map((t) => (
            <article key={t.id} id={`rec-test_cases-${t.id}`} className="card flex flex-col p-4">
              <div className="flex items-start gap-3">
                <span className="rounded-md bg-navy-900 px-2 py-1 font-display text-sm font-semibold text-white dark:bg-navy-700">{t.test_code}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{t.description}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{t.pcb_type || 'PCB type not set'}, {t.pcb_side.toLowerCase()} side · {t.date_tested ? `tested ${fmtDate(t.date_tested)}` : 'not tested yet'}</p>
                </div>
                <IconButton label="Edit test case" onClick={() => setEditing(t)}><Pencil className="h-4 w-4" /></IconButton>
                <IconButton label="Delete test case" onClick={() => del(t)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
              </div>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-navy-900">
                  <dt className="text-xs text-slate-500">Expected</dt><dd>{t.expected_result || '—'}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-navy-900">
                  <dt className="text-xs text-slate-500">Actual</dt><dd>{t.actual_result || '—'}</dd>
                </div>
              </dl>
              {t.notes && <p className="mt-2 text-xs text-slate-500">{t.notes}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-navy-700">
                <span className="mr-1 text-xs text-slate-500">Result</span>
                {TEST_STATUSES.map((s) => (
                  <button key={s} onClick={() => patch('test_cases', t.id, { status: s, ...(s !== 'Not Tested' && !t.date_tested ? { date_tested: todayISO() } : {}) })}
                    aria-pressed={t.status === s} className={t.status === s ? '' : 'opacity-40 grayscale hover:opacity-80'}>
                    <StatusBadge status={s} />
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <FormModal title={editing === 'new' ? 'Add test case' : `Edit ${editing.test_code}`} fields={fields}
          initial={editing === 'new' ? { test_code: nextCode(), status: 'Not Tested', pcb_side: 'Front' } : editing}
          submitLabel={editing === 'new' ? 'Add test case' : 'Save changes'}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => (editing === 'new' ? Boolean(await create('test_cases', v, 'Test case added')) : saveEdit('test_cases', editing, v, 'Test case saved'))} />
      )}
    </div>
  );
}
