import { useEffect, useMemo, useState } from 'react';
import { Cpu, Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormModal, type Field } from '../components/FormModal';
import { Button, CheckBox, EmptyState, IconButton, PageHeader, Progress, Segmented, StatCard, statusClass } from '../components/ui';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { useFocusFlash } from '../lib/router';
import { COMPONENT_STATUSES, type Component } from '../lib/types';
import { componentScore, computeStats, cx, downloadCSV, fmtDate, fmtPeso, round2, todayISO } from '../lib/utils';

const fields: Field[] = [
  { name: 'name', label: 'Component name', type: 'text', required: true },
  { name: 'description', label: 'Description / specifications', type: 'textarea' },
  { name: 'planned_qty', label: 'Planned quantity', type: 'number', min: 0, integer: true, half: true, help: 'Leave blank if the quantity varies.' },
  { name: 'purchased_qty', label: 'Purchased quantity', type: 'number', min: 0, integer: true, half: true },
  { name: 'available_qty', label: 'Available quantity', type: 'number', min: 0, integer: true, half: true },
  { name: 'status', label: 'Procurement status', type: 'select', options: COMPONENT_STATUSES, required: true, half: true },
  { name: 'estimated_price', label: 'Estimated price (₱, total)', type: 'number', min: 0, step: '0.01', half: true },
  { name: 'actual_price', label: 'Actual price (₱, total)', type: 'number', min: 0, step: '0.01', half: true },
  { name: 'supplier', label: 'Supplier / store', type: 'text', half: true },
  { name: 'purchase_date', label: 'Purchase date', type: 'date', half: true },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

type Filter = 'all' | 'needed' | 'have';

export function Hardware({ focus }: { focus: string | null }) {
  const { state, patch, remove, create, saveEdit, loading } = useStore();
  const { confirm } = useFeedback();
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<Component | 'new' | null>(null);
  const stats = useMemo(() => computeStats(state), [state]);
  useEffect(() => { if (focus) setFilter('all'); }, [focus]);
  useFocusFlash(focus, !loading);

  const needed = (c: Component) => (componentScore(c) ?? 1) < 1;
  const list = state.components.filter((c) => filter === 'all' || (filter === 'needed' ? needed(c) : !needed(c) && c.status !== 'Not Needed'));
  const estTotal = round2(state.components.filter((c) => c.status !== 'Not Needed').reduce((a, c) => a + (c.estimated_price ?? 0), 0));
  const actTotal = round2(state.components.reduce((a, c) => a + (c.actual_price ?? 0), 0));

  const del = async (c: Component) => {
    if (await confirm({ title: 'Delete this component?', message: `“${c.name}” will be removed from the inventory. Linked expense records are kept.`, confirmLabel: 'Delete component', danger: true })) {
      remove('components', c.id, 'Component deleted');
    }
  };
  const exportCSV = () => downloadCSV(`components-${todayISO()}.csv`,
    ['Component', 'Description', 'Planned qty', 'Purchased qty', 'Available qty', 'Status', 'Estimated price', 'Actual price', 'Supplier', 'Purchase date', 'Notes'],
    state.components.map((c) => [c.name, c.description, c.planned_qty ?? 'Variable', c.purchased_qty, c.available_qty, c.status, c.estimated_price, c.actual_price, c.supplier, c.purchase_date, c.notes]));

  const qty = (n: number | null) => (n == null ? 'Variable' : n);

  return (
    <div>
      <PageHeader
        title="Hardware and components"
        description="What the chamber needs, what the group already has, and what is still to buy."
        actions={<>
          <Button icon={<Download className="h-4 w-4" />} onClick={exportCSV}>Export CSV</Button>
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add component</Button>
        </>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card col-span-2 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-slate-500">Procurement progress</span>
            <span className="font-display text-2xl font-semibold tnum">{stats.procurement.pct}%</span>
          </div>
          <Progress value={stats.procurement.pct} size="lg" className="mt-2" />
          <p className="mt-1.5 text-xs text-slate-500">{stats.procurement.tracked - stats.procurement.needed} of {stats.procurement.tracked} items in hand (items marked “Not Needed” are excluded)</p>
        </div>
        <StatCard label="Estimated cost" value={fmtPeso(estTotal)} sub="Planning figure" />
        <StatCard label="Actual cost so far" value={fmtPeso(actTotal)} sub="From component prices" tone="pcb" />
      </div>

      <div className="mb-3">
        <Segmented<Filter> value={filter} onChange={setFilter} options={[
          { value: 'all', label: 'All', count: state.components.length },
          { value: 'needed', label: 'Still needed', count: state.components.filter(needed).length },
          { value: 'have', label: 'In hand', count: state.components.filter((c) => !needed(c) && c.status !== 'Not Needed').length },
        ]} />
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<Cpu className="h-8 w-8" />} title={state.components.length ? 'Nothing in this view' : 'No components yet'}
          action={!state.components.length && <Button variant="primary" onClick={() => setEditing('new')}>Add component</Button>} />
      ) : (
        <>
          {/* Desktop table */}
          <div className="card hidden overflow-x-auto xl:block">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 text-left text-xs text-slate-500 dark:border-navy-700">
                <tr>
                  <th className="w-12 px-3 py-3 font-medium"><span className="sr-only">Acquired</span></th>
                  <th className="px-3 py-3 font-medium">Component</th>
                  <th className="px-3 py-3 text-right font-medium">Planned</th>
                  <th className="px-3 py-3 text-right font-medium">Bought</th>
                  <th className="px-3 py-3 text-right font-medium">On hand</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 text-right font-medium">Est. price</th>
                  <th className="px-3 py-3 text-right font-medium">Actual</th>
                  <th className="px-3 py-3 font-medium">Supplier / date</th>
                  <th className="w-24 px-3 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-700">
                {list.map((c) => (
                  <tr key={c.id} id={`rec-components-${c.id}`} className={cx(c.status === 'Not Needed' && 'opacity-60')}>
                    <td className="px-3 py-2.5"><CheckBox checked={c.acquired} label={c.acquired ? 'Mark as still needed' : 'Mark as purchased / acquired'} onChange={(v) => patch('components', c.id, { acquired: v })} /></td>
                    <td className="max-w-[280px] px-3 py-2.5">
                      <div className="font-medium">{c.name}</div>
                      {c.description && <div className="truncate text-xs text-slate-500" title={c.description}>{c.description}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-right tnum">{qty(c.planned_qty)}</td>
                    <td className="px-3 py-2.5 text-right tnum">{c.purchased_qty}</td>
                    <td className="px-3 py-2.5 text-right tnum">{c.available_qty}</td>
                    <td className="px-3 py-2.5">
                      <select aria-label={`Status of ${c.name}`} value={c.status} onChange={(e) => patch('components', c.id, { status: e.target.value })}
                        className={cx('cursor-pointer rounded-md border-0 py-1 pl-2 pr-7 text-xs font-semibold ring-1 ring-inset', statusClass(c.status))}>
                        {COMPONENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-right tnum">{fmtPeso(c.estimated_price)}</td>
                    <td className="px-3 py-2.5 text-right font-medium tnum">{fmtPeso(c.actual_price)}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">{c.supplier ?? '—'}<br />{c.purchase_date && fmtDate(c.purchase_date)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end">
                        <IconButton label="Edit component" onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></IconButton>
                        <IconButton label="Delete component" onClick={() => del(c)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards for phones and tablets */}
          <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
            {list.map((c) => (
              <li key={c.id} id={`rec-components-${c.id}`} className={cx('card p-4', c.status === 'Not Needed' && 'opacity-60')}>
                <div className="flex items-start gap-3">
                  <CheckBox className="mt-0.5" checked={c.acquired} label={c.acquired ? 'Mark as still needed' : 'Mark as purchased / acquired'} onChange={(v) => patch('components', c.id, { acquired: v })} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{c.name}</p>
                    {c.description && <p className="text-sm text-slate-500">{c.description}</p>}
                  </div>
                  <IconButton label="Edit component" onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></IconButton>
                  <IconButton label="Delete component" onClick={() => del(c)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                </div>
                <select aria-label={`Status of ${c.name}`} value={c.status} onChange={(e) => patch('components', c.id, { status: e.target.value })}
                  className={cx('mt-3 w-full cursor-pointer rounded-md border-0 py-2 pl-2 pr-7 text-sm font-semibold ring-1 ring-inset', statusClass(c.status))}>
                  {COMPONENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div><dt className="text-xs text-slate-500">Planned</dt><dd className="tnum">{qty(c.planned_qty)}</dd></div>
                  <div><dt className="text-xs text-slate-500">Bought</dt><dd className="tnum">{c.purchased_qty}</dd></div>
                  <div><dt className="text-xs text-slate-500">On hand</dt><dd className="tnum">{c.available_qty}</dd></div>
                  <div><dt className="text-xs text-slate-500">Estimated</dt><dd className="tnum">{fmtPeso(c.estimated_price)}</dd></div>
                  <div><dt className="text-xs text-slate-500">Actual</dt><dd className="font-medium tnum">{fmtPeso(c.actual_price)}</dd></div>
                  <div><dt className="text-xs text-slate-500">Bought on</dt><dd>{fmtDate(c.purchase_date)}</dd></div>
                </dl>
                {(c.supplier || c.notes) && <p className="mt-2 text-xs text-slate-500">{[c.supplier, c.notes].filter(Boolean).join('. ')}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-4 text-xs text-slate-500">
        Component prices are for planning and tracking only. Money owed by members is calculated on the Expenses page from expense records, so purchases are never counted twice.
      </p>

      {editing && (
        <FormModal
          title={editing === 'new' ? 'Add component' : 'Edit component'}
          fields={fields}
          initial={editing === 'new' ? { status: 'Not Purchased', planned_qty: 1, purchased_qty: 0, available_qty: 0 } : editing}
          submitLabel={editing === 'new' ? 'Add component' : 'Save changes'}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => {
            const data = { ...v, purchased_qty: v.purchased_qty ?? 0, available_qty: v.available_qty ?? 0 };
            return editing === 'new' ? Boolean(await create('components', data, 'Component added')) : saveEdit('components', editing, data, 'Component saved');
          }}
        />
      )}
    </div>
  );
}
