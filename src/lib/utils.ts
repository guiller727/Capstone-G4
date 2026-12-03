import type { AppState, Chapter, Component, Section } from './types';

// ------------------------------------------------------------------ dates
export function todayISO(): string {
  const t = new Date();
  return toISO(t);
}
export function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function parseISO(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
export function daysBetween(fromISO: string, toISO_: string): number {
  return Math.round((parseISO(toISO_).getTime() - parseISO(fromISO).getTime()) / 86_400_000);
}
export function fmtDate(s: string | null | undefined, withYear = true): string {
  if (!s) return '—';
  return parseISO(s).toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}),
  });
}
export function fmtRelative(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 45) return 'just now';
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`;
  if (diff < 86400 * 7) return `${Math.round(diff / 86400)} d ago`;
  return new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

export type DueState = 'done' | 'overdue' | 'today' | 'soon' | 'later' | 'none';
export function dueState(date: string | null, completed: boolean): DueState {
  if (completed) return 'done';
  if (!date) return 'none';
  const t = todayISO();
  if (date < t) return 'overdue';
  if (date === t) return 'today';
  if (date <= addDays(t, 7)) return 'soon';
  return 'later';
}
export function dueLabel(date: string | null, completed: boolean): string {
  if (!date) return 'No due date';
  const n = daysBetween(todayISO(), date);
  if (completed) return fmtDate(date);
  if (n === 0) return 'Due today';
  if (n === 1) return 'Due tomorrow';
  if (n === -1) return 'Overdue by 1 day';
  if (n < 0) return `Overdue by ${-n} days`;
  if (n <= 7) return `Due in ${n} days`;
  return `Due ${fmtDate(date, parseISO(date).getFullYear() !== new Date().getFullYear())}`;
}

// ------------------------------------------------------------------ money
const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 });
export const fmtPeso = (n: number | null | undefined) => (n == null ? '—' : peso.format(n));
export const round2 = (n: number) => Math.round(n * 100) / 100;

// ------------------------------------------------------------------ misc
export const pct = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export const naturalCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
export const PRIORITY_RANK: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

export function sortChapters(chapters: Chapter[]): Chapter[] {
  return [...chapters].sort((a, b) => naturalCompare(a.number || '', b.number || '') || a.sort_order - b.sort_order || a.id - b.id);
}
export function sectionsOf(sections: Section[], chapterId: number): Section[] {
  return sections.filter((s) => s.chapter_id === chapterId).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

// ------------------------------------------------------------------ derived stats
export function componentScore(c: Component): number | null {
  if (c.status === 'Not Needed') return null;
  if (c.status === 'Purchased' || c.status === 'Acquired / Available' || c.acquired) return 1;
  if (c.status === 'Partially Purchased') {
    if (c.planned_qty && c.planned_qty > 0) return Math.min(c.purchased_qty / c.planned_qty, 0.99);
    return 0.5;
  }
  return 0;
}

export function computeStats(s: AppState) {
  const t = todayISO();
  const tasksDone = s.tasks.filter((x) => x.completed).length;
  const tasksOverdue = s.tasks.filter((x) => !x.completed && x.due_date && x.due_date < t).length;

  // Paper: every part counts once; a chapter with no parts counts as one unit using its own checkbox
  let paperDone = 0;
  let paperTotal = 0;
  for (const ch of s.chapters) {
    const parts = s.chapter_sections.filter((p) => p.chapter_id === ch.id);
    if (parts.length) {
      paperTotal += parts.length;
      paperDone += parts.filter((p) => p.completed).length;
    } else {
      paperTotal += 1;
      paperDone += ch.completed ? 1 : 0;
    }
  }

  const scored = s.components.map(componentScore).filter((v): v is number => v !== null);
  const procurement = scored.length ? Math.round((scored.reduce((a, b) => a + b, 0) / scored.length) * 100) : 0;
  const componentsNeeded = s.components.filter((c) => (componentScore(c) ?? 1) < 1).length;

  const swDone = s.software_tasks.filter((x) => x.completed).length;
  const msDone = s.milestones.filter((x) => x.completed).length;
  const testsRun = s.test_cases.filter((x) => x.status !== 'Not Tested').length;

  const expenseTotal = round2(s.expenses.reduce((a, e) => a + Number(e.total), 0));
  const expensePaid = round2(s.expenses.filter((e) => e.paid).reduce((a, e) => a + Number(e.total), 0));

  const areas = [
    { key: 'paper', label: 'Research paper', done: paperDone, total: paperTotal },
    { key: 'hardware', label: 'Hardware procurement', done: procurement, total: scored.length ? 100 : 0 },
    { key: 'software', label: 'Software development', done: swDone, total: s.software_tasks.length },
    { key: 'tasks', label: 'Tasks', done: tasksDone, total: s.tasks.length },
    { key: 'testing', label: 'Testing', done: testsRun, total: s.test_cases.length },
    { key: 'milestones', label: 'Milestones', done: msDone, total: s.milestones.length },
  ].map((a) => ({ ...a, pct: pct(a.done, a.total) }));
  const counted = areas.filter((a) => a.total > 0);
  const overall = counted.length ? Math.round(counted.reduce((a, b) => a + b.pct, 0) / counted.length) : 0;

  return {
    overall,
    areas,
    tasks: { total: s.tasks.length, done: tasksDone, pending: s.tasks.length - tasksDone, overdue: tasksOverdue },
    paper: { done: paperDone, total: paperTotal, pct: pct(paperDone, paperTotal) },
    procurement: { pct: procurement, needed: componentsNeeded, tracked: scored.length },
    software: { done: swDone, total: s.software_tasks.length },
    milestones: { done: msDone, total: s.milestones.length },
    tests: {
      total: s.test_cases.length,
      run: testsRun,
      pass: s.test_cases.filter((x) => x.status === 'Pass').length,
      fail: s.test_cases.filter((x) => x.status === 'Fail').length,
      review: s.test_cases.filter((x) => x.status === 'Review').length,
    },
    expenses: { total: expenseTotal, paid: expensePaid, unpaid: round2(expenseTotal - expensePaid) },
  };
}
export type Stats = ReturnType<typeof computeStats>;

export function memberSummaries(s: AppState) {
  return s.members.map((m) => {
    const mine = s.expenses.filter((e) => e.member_id === m.id);
    const total = round2(mine.reduce((a, e) => a + Number(e.total), 0));
    const paid = round2(mine.filter((e) => e.paid).reduce((a, e) => a + Number(e.total), 0));
    return { member: m, count: mine.length, total, paid, balance: round2(total - paid) };
  });
}

// ------------------------------------------------------------------ agenda (tasks + reminders + milestones)
export interface AgendaItem {
  key: string;
  kind: 'task' | 'reminder' | 'milestone';
  id: number;
  title: string;
  description: string | null;
  date: string;
  time?: string | null;
  priority?: string;
  completed: boolean;
}
export function agendaItems(s: AppState): AgendaItem[] {
  const items: AgendaItem[] = [];
  for (const t of s.tasks) {
    if (t.due_date) items.push({ key: `task-${t.id}`, kind: 'task', id: t.id, title: t.title, description: t.description, date: t.due_date, priority: t.priority, completed: t.completed });
  }
  for (const r of s.reminders) {
    items.push({ key: `reminder-${r.id}`, kind: 'reminder', id: r.id, title: r.title, description: r.description, date: r.remind_date, time: r.remind_time, priority: r.priority, completed: r.completed });
  }
  for (const m of s.milestones) {
    if (m.target_date) items.push({ key: `milestone-${m.id}`, kind: 'milestone', id: m.id, title: m.title, description: m.description, date: m.target_date, completed: m.completed });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || (PRIORITY_RANK[a.priority ?? 'Low'] - PRIORITY_RANK[b.priority ?? 'Low']));
}

// ------------------------------------------------------------------ CSV
export function downloadCSV(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) {
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '﻿' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  downloadBlob(filename, new Blob([csv], { type: 'text/csv;charset=utf-8' }));
}
export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
