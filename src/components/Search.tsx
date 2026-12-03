import { useEffect, useMemo, useRef, useState } from 'react';
import { Search as SearchIcon, X } from 'lucide-react';
import { useData } from '../lib/store';
import { navigate, type Page } from '../lib/router';
import { cx } from '../lib/utils';

interface Hit { key: string; page: Page; focus: string; title: string; kind: string; sub?: string }

export function GlobalSearch({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const s = useData();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  const hits = useMemo<Hit[]>(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    const m = (...v: (string | null | undefined)[]) => v.some((x) => x?.toLowerCase().includes(term));
    const out: Hit[] = [];
    const chapterName = (id: number) => {
      const c = s.chapters.find((x) => x.id === id);
      return c ? `Chapter ${c.number} – ${c.title}` : '';
    };
    s.tasks.forEach((t) => m(t.title, t.description, t.notes, t.category) && out.push({ key: `t${t.id}`, page: 'tasks', focus: `tasks-${t.id}`, title: t.title, kind: 'Task', sub: t.category }));
    s.reminders.forEach((r) => m(r.title, r.description) && out.push({ key: `r${r.id}`, page: 'upcoming', focus: `reminder-${r.id}`, title: r.title, kind: 'Reminder' }));
    s.chapters.forEach((c) => m(c.title, c.number, c.notes) && out.push({ key: `c${c.id}`, page: 'paper', focus: `chapter-${c.id}`, title: `Chapter ${c.number} – ${c.title}`, kind: 'Chapter' }));
    s.chapter_sections.forEach((p) => m(p.title, p.notes) && out.push({ key: `p${p.id}`, page: 'paper', focus: `section-${p.id}`, title: p.title, kind: 'Paper part', sub: chapterName(p.chapter_id) }));
    s.components.forEach((c) => m(c.name, c.description, c.supplier, c.notes) && out.push({ key: `h${c.id}`, page: 'hardware', focus: `components-${c.id}`, title: c.name, kind: 'Component', sub: c.status }));
    s.expenses.forEach((e) => m(e.item, e.remarks) && out.push({ key: `e${e.id}`, page: 'expenses', focus: `expenses-${e.id}`, title: e.item, kind: 'Expense', sub: s.members.find((x) => x.id === e.member_id)?.name }));
    s.members.forEach((x) => m(x.name, x.role) && out.push({ key: `m${x.id}`, page: 'expenses', focus: `members-${x.id}`, title: x.name, kind: 'Member' }));
    s.software_tasks.forEach((x) => m(x.name, x.description, x.notes) && out.push({ key: `s${x.id}`, page: 'software', focus: `software_tasks-${x.id}`, title: x.name, kind: 'Software', sub: x.status }));
    s.test_cases.forEach((x) => m(x.test_code, x.description, x.pcb_type, x.notes, x.actual_result) && out.push({ key: `x${x.id}`, page: 'testing', focus: `test_cases-${x.id}`, title: `${x.test_code}: ${x.description}`, kind: 'Test case', sub: x.status }));
    s.milestones.forEach((x) => m(x.title, x.description) && out.push({ key: `ms${x.id}`, page: 'milestones', focus: `milestones-${x.id}`, title: x.title, kind: 'Milestone' }));
    return out.slice(0, 30);
  }, [q, s]);

  const go = (h: Hit) => {
    navigate(h.page, h.focus);
    setQ('');
    setOpen(false);
    onDone?.();
  };

  return (
    <div ref={box} className="relative w-full">
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        ref={input}
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && hits[active]) go(hits[active]);
          if (e.key === 'Escape') { setOpen(false); input.current?.blur(); }
        }}
        placeholder="Search tasks, parts, components…"
        aria-label="Search the whole tracker"
        className="input min-h-[40px] pl-9 pr-9"
      />
      {q && (
        <button className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700" onClick={() => setQ('')} aria-label="Clear search">
          <X className="h-4 w-4" />
        </button>
      )}
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[60vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lift dark:border-navy-600 dark:bg-navy-800">
          {hits.length === 0 ? (
            <p className="px-3 py-4 text-sm text-slate-500">No matches for “{q.trim()}”.</p>
          ) : (
            hits.map((h, i) => (
              <button
                key={h.key}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(h)}
                className={cx('flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left', i === active && 'bg-slate-100 dark:bg-navy-700')}
              >
                <span className="mt-0.5 w-20 shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">{h.kind}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{h.title}</span>
                  {h.sub && <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{h.sub}</span>}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
