import { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Printer, Receipt, Trash2, UserPlus, Users } from 'lucide-react';
import { FormModal, type Field } from '../components/FormModal';
import { Button, CheckBox, EmptyState, IconButton, PageHeader, Progress, Segmented, Select, StatCard } from '../components/ui';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { useFocusFlash } from '../lib/router';
import type { Expense, Member } from '../lib/types';
import { cx, downloadCSV, fmtDate, fmtPeso, memberSummaries, pct, round2, todayISO } from '../lib/utils';

type PaidFilter = 'all' | 'unpaid' | 'paid';

export function Expenses({ focus }: { focus: string | null }) {
  const { state, patch, remove, create, saveEdit, loading } = useStore();
  const { confirm, toast } = useFeedback();
  const [member, setMember] = useState('all');
  const [paidFilter, setPaidFilter] = useState<PaidFilter>('all');
  const [editing, setEditing] = useState<Expense | 'new' | null>(null);
  const [memberForm, setMemberForm] = useState<Member | 'new' | null>(null);
  useEffect(() => { if (focus) { setMember('all'); setPaidFilter('all'); } }, [focus]);
  useFocusFlash(focus, !loading);

  const summaries = useMemo(() => memberSummaries(state), [state]);
  const totals = useMemo(() => {
    const total = round2(state.expenses.reduce((a, e) => a + Number(e.total), 0));
    const paid = round2(state.expenses.filter((e) => e.paid).reduce((a, e) => a + Number(e.total), 0));
    return { total, paid, unpaid: round2(total - paid) };
  }, [state.expenses]);

  const memberName = (id: number) => state.members.find((m) => m.id === id)?.name ?? 'Unknown member';
  const list = state.expenses.filter((e) => (member === 'all' || e.member_id === Number(member)) && (paidFilter === 'all' || (paidFilter === 'paid' ? e.paid : !e.paid)));
  const listTotal = round2(list.reduce((a, e) => a + Number(e.total), 0));

  const expenseFields: Field[] = [
    { name: 'member_id', label: 'Member', type: 'select', required: true, half: true, options: state.members.map((m) => ({ value: String(m.id), label: m.name })) },
    { name: 'component_id', label: 'Linked component (optional)', type: 'select', half: true, options: state.components.map((c) => ({ value: String(c.id), label: c.name })) },
    { name: 'item', label: 'Item purchased', type: 'text', required: true },
    { name: 'quantity', label: 'Quantity', type: 'number', required: true, positive: true, step: '1', half: true },
    { name: 'unit_price', label: 'Unit price (₱)', type: 'number', required: true, min: 0, step: '0.01', half: true },
    { name: 'purchase_date', label: 'Purchase date', type: 'date', half: true },
    { name: 'paid', label: 'Member has paid / settled this', type: 'checkbox', half: true },
    { name: 'remarks', label: 'Remarks', type: 'textarea' },
  ];

  const delExpense = async (e: Expense) => {
    if (await confirm({ title: 'Delete this expense?', message: `“${e.item}” (${fmtPeso(e.total)}) assigned to ${memberName(e.member_id)} will be removed and all totals recalculated.`, confirmLabel: 'Delete expense', danger: true })) {
      remove('expenses', e.id, 'Expense deleted');
    }
  };
  const delMember = async (m: Member) => {
    const n = state.expenses.filter((e) => e.member_id === m.id).length;
    if (n) {
      toast(`${m.name} still has ${n} expense record${n === 1 ? '' : 's'}. Reassign or delete them first.`, 'error');
      return;
    }
    if (await confirm({ title: `Remove ${m.name}?`, message: 'This member has no expense records and will be removed from the list.', confirmLabel: 'Remove member', danger: true })) {
      remove('members', m.id, 'Member removed');
    }
  };

  const exportCSV = () => downloadCSV(`expenses-${todayISO()}.csv`,
    ['Member', 'Item', 'Quantity', 'Unit price', 'Total', 'Purchase date', 'Paid', 'Paid date', 'Remarks'],
    [
      ...state.expenses.map((e) => [memberName(e.member_id), e.item, e.quantity, e.unit_price.toFixed(2), Number(e.total).toFixed(2), e.purchase_date, e.paid ? 'Yes' : 'No', e.paid_date, e.remarks]),
      [],
      ['Member summary'],
      ['Member', 'Total assigned', 'Total paid', 'Outstanding balance'],
      ...summaries.map((s) => [s.member.name, s.total.toFixed(2), s.paid.toFixed(2), s.balance.toFixed(2)]),
      [],
      ['Overall group cost', totals.total.toFixed(2)],
      ['Total paid', totals.paid.toFixed(2)],
      ['Total unpaid', totals.unpaid.toFixed(2)],
    ]);

  const PaidToggle = ({ e }: { e: Expense }) => (
    <label className="inline-flex items-center gap-2">
      <CheckBox checked={e.paid} label={e.paid ? 'Mark as unpaid' : 'Mark as paid'} onChange={(v) => patch('expenses', e.id, { paid: v })} />
      <span className={cx('text-xs font-semibold', e.paid ? 'text-pcb-700 dark:text-pcb-400' : 'text-fail-600')}>{e.paid ? 'Paid' : 'Unpaid'}</span>
    </label>
  );

  return (
    <div>
      <PageHeader
        title="Contributions and expenses"
        description="Who bought what, and how much each member still owes. Everything is recalculated as soon as a record changes."
        actions={<>
          <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print summary</Button>
          <Button icon={<Download className="h-4 w-4" />} onClick={exportCSV}>Export CSV</Button>
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} disabled={!state.members.length} onClick={() => setEditing('new')}>Add expense</Button>
        </>}
      />
      <p className="mb-4 hidden text-sm text-slate-500 print:block">Printed {new Date().toLocaleString('en-PH')}</p>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Total group expenses" value={fmtPeso(totals.total)} sub={`${state.expenses.length} records`} />
        <StatCard label="Paid by members" value={fmtPeso(totals.paid)} tone="pcb" sub={`${pct(totals.paid, totals.total)}% settled`} />
        <div className="col-span-2 lg:col-span-1">
          <StatCard label="Still unpaid" value={fmtPeso(totals.unpaid)} tone={totals.unpaid > 0 ? 'fail' : undefined} sub="Outstanding across all members" />
        </div>
      </div>

      <div className="mb-6 rounded-xl border border-ebl-500/30 bg-ebl-50/60 px-4 py-3 text-sm text-ebl-700 dark:bg-ebl-500/10 dark:text-sky-200">
        <strong className="font-semibold">Purchase expense</strong> is what the item cost (quantity × unit price).{' '}
        <strong className="font-semibold">Member payment</strong> is whether the assigned member has settled that share. Only expenses marked paid count toward a member's paid total.
      </div>

      {/* Member summary */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Member summary</h2>
          <Button size="sm" icon={<UserPlus className="h-4 w-4" />} onClick={() => setMemberForm('new')} className="no-print">Add member</Button>
        </div>
        {summaries.length === 0 ? (
          <EmptyState icon={<Users className="h-8 w-8" />} title="No members yet" message="Add the group members first, then record expenses for each one."
            action={<Button variant="primary" onClick={() => setMemberForm('new')}>Add member</Button>} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {summaries.map((s) => (
              <div key={s.member.id} id={`rec-members-${s.member.id}`} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-semibold">{s.member.name}</p>
                    <p className="text-xs text-slate-500">{s.member.role || `${s.count} expense${s.count === 1 ? '' : 's'}`}</p>
                  </div>
                  <div className="no-print -mr-2 flex">
                    <IconButton label={`Edit ${s.member.name}`} onClick={() => setMemberForm(s.member)}><Pencil className="h-4 w-4" /></IconButton>
                    <IconButton label={`Remove ${s.member.name}`} onClick={() => delMember(s.member)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                  </div>
                </div>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-500">Assigned</dt><dd className="tnum">{fmtPeso(s.total)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Paid</dt><dd className="text-pcb-700 tnum dark:text-pcb-400">{fmtPeso(s.paid)}</dd></div>
                  <div className="flex justify-between border-t border-slate-100 pt-1.5 font-semibold dark:border-navy-700">
                    <dt>Balance</dt><dd className={cx('tnum', s.balance > 0 ? 'text-fail-600' : 'text-pcb-700 dark:text-pcb-400')}>{fmtPeso(s.balance)}</dd>
                  </div>
                </dl>
                <Progress value={s.total ? (s.paid / s.total) * 100 : 0} size="sm" className="mt-3" />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Expense records */}
      <section>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold">Expense records</h2>
          <div className="no-print flex flex-wrap gap-2">
            <Select label="Member" value={member} onChange={setMember} options={[{ value: 'all', label: 'All members' }, ...state.members.map((m) => ({ value: String(m.id), label: m.name }))]} />
            <Segmented<PaidFilter> value={paidFilter} onChange={setPaidFilter} options={[{ value: 'all', label: 'All' }, { value: 'unpaid', label: 'Unpaid' }, { value: 'paid', label: 'Paid' }]} />
          </div>
        </div>

        {list.length === 0 ? (
          <EmptyState icon={<Receipt className="h-8 w-8" />} title={state.expenses.length ? 'No expenses match these filters' : 'No expenses recorded yet'}
            message={state.members.length ? undefined : 'Add a member first.'}
            action={!state.expenses.length && state.members.length > 0 && <Button variant="primary" onClick={() => setEditing('new')}>Add expense</Button>} />
        ) : (
          <>
            <div className="card hidden overflow-x-auto md:block print:block">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-left text-xs text-slate-500 dark:border-navy-700">
                  <tr>
                    <th className="px-3 py-3 font-medium">Member</th>
                    <th className="px-3 py-3 font-medium">Item</th>
                    <th className="px-3 py-3 text-right font-medium">Qty</th>
                    <th className="px-3 py-3 text-right font-medium">Unit price</th>
                    <th className="px-3 py-3 text-right font-medium">Total</th>
                    <th className="px-3 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Payment</th>
                    <th className="no-print w-24 px-3 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-navy-700">
                  {list.map((e) => (
                    <tr key={e.id} id={`rec-expenses-${e.id}`}>
                      <td className="whitespace-nowrap px-3 py-2.5 font-medium">{memberName(e.member_id)}</td>
                      <td className="max-w-[260px] px-3 py-2.5">
                        {e.item}
                        {e.remarks && <span className="block truncate text-xs text-slate-500" title={e.remarks}>{e.remarks}</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right tnum">{e.quantity}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tnum">{fmtPeso(e.unit_price)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tnum">{fmtPeso(e.total)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-500">{fmtDate(e.purchase_date)}</td>
                      <td className="px-3 py-2.5"><PaidToggle e={e} /></td>
                      <td className="no-print px-3 py-2.5">
                        <div className="flex justify-end">
                          <IconButton label="Edit expense" onClick={() => setEditing(e)}><Pencil className="h-4 w-4" /></IconButton>
                          <IconButton label="Delete expense" onClick={() => delExpense(e)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 font-semibold dark:border-navy-600">
                  {(member !== 'all' || paidFilter !== 'all') && (
                    <tr>
                      <td className="px-3 py-3 text-slate-500" colSpan={4}>Total shown</td>
                      <td className="px-3 py-3 text-right tnum">{fmtPeso(listTotal)}</td>
                      <td colSpan={3} />
                    </tr>
                  )}
                  <tr className="bg-navy-900 text-white dark:bg-navy-950 print:bg-white print:text-black">
                    <td className="rounded-bl-xl px-3 py-3" colSpan={4}>Overall group cost</td>
                    <td className="px-3 py-3 text-right font-display text-base tnum">{fmtPeso(totals.total)}</td>
                    <td className="rounded-br-xl px-3 py-3 text-sm font-normal" colSpan={3}>{fmtPeso(totals.paid)} paid · {fmtPeso(totals.unpaid)} unpaid</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <ul className="space-y-3 md:hidden print:hidden">
              {list.map((e) => (
                <li key={e.id} id={`rec-expenses-${e.id}`} className="card p-4">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{e.item}</p>
                      <p className="text-sm text-slate-500">{memberName(e.member_id)} · {fmtDate(e.purchase_date)}</p>
                    </div>
                    <IconButton label="Edit expense" onClick={() => setEditing(e)}><Pencil className="h-4 w-4" /></IconButton>
                    <IconButton label="Delete expense" onClick={() => delExpense(e)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <PaidToggle e={e} />
                    <div className="text-right">
                      <p className="text-xs text-slate-500 tnum">{e.quantity} × {fmtPeso(e.unit_price)}</p>
                      <p className="font-display text-lg font-semibold tnum">{fmtPeso(e.total)}</p>
                    </div>
                  </div>
                  {e.remarks && <p className="mt-2 text-xs text-slate-500">{e.remarks}</p>}
                </li>
              ))}
              <li className="rounded-xl bg-navy-900 p-4 text-white">
                <div className="flex items-baseline justify-between">
                  <span className="font-medium">Overall group cost</span>
                  <span className="font-display text-xl font-semibold tnum">{fmtPeso(totals.total)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-300">{fmtPeso(totals.paid)} paid, {fmtPeso(totals.unpaid)} unpaid</p>
              </li>
            </ul>
          </>
        )}
      </section>

      {editing && (
        <FormModal
          title={editing === 'new' ? 'Add expense' : 'Edit expense'}
          fields={expenseFields}
          initial={editing === 'new' ? { member_id: member !== 'all' ? member : state.members[0]?.id, quantity: 1, purchase_date: todayISO() } : editing}
          submitLabel={editing === 'new' ? 'Add expense' : 'Save changes'}
          extra={(v) => {
            const t = Number(v.quantity) * Number(v.unit_price);
            return Number.isFinite(t) ? (
              <div className="flex items-baseline justify-between rounded-lg bg-slate-100 px-4 py-3 dark:bg-navy-900">
                <span className="text-sm text-slate-600 dark:text-slate-300">Total (calculated)</span>
                <span className="font-display text-xl font-semibold tnum">{fmtPeso(round2(t))}</span>
              </div>
            ) : null;
          }}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => {
            const data = { ...v, member_id: Number(v.member_id), component_id: v.component_id ? Number(v.component_id) : null };
            return editing === 'new' ? Boolean(await create('expenses', data, 'Expense recorded')) : saveEdit('expenses', editing, data, 'Expense saved');
          }}
        />
      )}
      {memberForm && (
        <FormModal
          title={memberForm === 'new' ? 'Add member' : `Edit ${memberForm.name}`}
          fields={[
            { name: 'name', label: 'Name', type: 'text', required: true },
            { name: 'role', label: 'Role (optional)', type: 'text', placeholder: 'e.g. Hardware lead' },
            { name: 'notes', label: 'Notes', type: 'textarea' },
          ]}
          initial={memberForm === 'new' ? {} : memberForm}
          submitLabel={memberForm === 'new' ? 'Add member' : 'Save changes'}
          onClose={() => setMemberForm(null)}
          onSubmit={async (v) => (memberForm === 'new' ? Boolean(await create('members', v, 'Member added')) : saveEdit('members', memberForm, v, 'Member saved'))}
        />
      )}
    </div>
  );
}
