import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronsDownUp, ChevronsUpDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormModal } from '../components/FormModal';
import { Button, CheckBox, EmptyState, IconButton, PageHeader, Progress } from '../components/ui';
import { useStore } from '../lib/store';
import { useFeedback } from '../lib/feedback';
import { useFocusFlash } from '../lib/router';
import type { Chapter, Section } from '../lib/types';
import { computeStats, cx, pct, sectionsOf, sortChapters } from '../lib/utils';

const OPEN_KEY = 'paper-open-chapters';

function InlineEdit({ value, onSave, onCancel, placeholder }: { value: string; onSave: (v: string) => void; onCancel: () => void; placeholder?: string }) {
  const [v, setV] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  const commit = () => { const t = v.trim(); if (t && t !== value) onSave(t); else onCancel(); };
  return (
    <input
      ref={ref}
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') onCancel(); }}
      className="input min-h-[38px] py-1.5"
      aria-label="Part name"
    />
  );
}

export function Paper({ focus }: { focus: string | null }) {
  const { state, patch, remove, create, saveEdit, loading } = useStore();
  const { confirm } = useFeedback();
  const chapters = useMemo(() => sortChapters(state.chapters), [state.chapters]);
  const stats = useMemo(() => computeStats(state), [state]);

  const [open, setOpen] = useState<Set<number>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem(OPEN_KEY) ?? 'null') ?? []); } catch { return new Set(); }
  });
  const [initialised, setInitialised] = useState(() => { try { return localStorage.getItem(OPEN_KEY) !== null; } catch { return false; } });
  const [editingPart, setEditingPart] = useState<number | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const [chapterForm, setChapterForm] = useState<Chapter | 'new' | null>(null);

  // First visit: open the first chapter that still has unfinished parts
  useEffect(() => {
    if (initialised || !chapters.length) return;
    const firstOpen = chapters.find((c) => sectionsOf(state.chapter_sections, c.id).some((s) => !s.completed)) ?? chapters[0];
    setOpen(new Set([firstOpen.id]));
    setInitialised(true);
  }, [chapters, state.chapter_sections, initialised]);
  useEffect(() => { try { localStorage.setItem(OPEN_KEY, JSON.stringify([...open])); } catch { /* ignore */ } }, [open]);

  // Expand the chapter that a search result points to
  useEffect(() => {
    if (!focus) return;
    const [kind, idStr] = focus.split('-');
    const id = Number(idStr);
    const chId = kind === 'chapter' ? id : state.chapter_sections.find((s) => s.id === id)?.chapter_id;
    if (chId) setOpen((s) => new Set(s).add(chId));
  }, [focus, state.chapter_sections]);
  useFocusFlash(focus, !loading);

  const toggleOpen = (id: number) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const delChapter = async (c: Chapter) => {
    const n = sectionsOf(state.chapter_sections, c.id).length;
    if (await confirm({
      title: `Delete Chapter ${c.number}?`,
      message: <>“{c.title}”{n ? ` and its ${n} part${n === 1 ? '' : 's'}` : ''} will be removed for everyone. This cannot be undone.</>,
      confirmLabel: 'Delete chapter', danger: true,
    })) remove('chapters', c.id, 'Chapter deleted');
  };
  const delPart = async (s: Section) => {
    if (await confirm({ title: 'Delete this part?', message: `“${s.title}” will be removed from the chapter.`, confirmLabel: 'Delete part', danger: true })) {
      remove('chapter_sections', s.id, 'Part deleted');
    }
  };
  const addPart = async (chapterId: number, title: string) => {
    await create('chapter_sections', { chapter_id: chapterId, title });
  };

  return (
    <div>
      <PageHeader
        title="Research paper"
        description="Tick each part as it is written and approved. Chapters, numbers and parts are all editable."
        actions={<>
          <Button icon={open.size ? <ChevronsDownUp className="h-4 w-4" /> : <ChevronsUpDown className="h-4 w-4" />}
            onClick={() => setOpen(open.size ? new Set() : new Set(chapters.map((c) => c.id)))}>
            {open.size ? 'Collapse all' : 'Expand all'}
          </Button>
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setChapterForm('new')}>Add chapter</Button>
        </>}
      />

      <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-4xl font-semibold tnum">{stats.paper.pct}%</span>
          <span className="text-sm text-slate-500">of the paper</span>
        </div>
        <div className="flex-1">
          <Progress value={stats.paper.pct} size="lg" tone="ebl" />
          <p className="mt-1.5 text-sm text-slate-500">{stats.paper.done} of {stats.paper.total} parts complete across {chapters.length} chapters</p>
        </div>
      </div>

      {chapters.length === 0 ? (
        <EmptyState icon={<BookOpen className="h-8 w-8" />} title="No chapters yet" message="Add your first chapter to start tracking the paper."
          action={<Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setChapterForm('new')}>Add chapter</Button>} />
      ) : (
        <div className="space-y-3">
          {chapters.map((c) => {
            const parts = sectionsOf(state.chapter_sections, c.id);
            const done = parts.filter((p) => p.completed).length;
            const p = parts.length ? pct(done, parts.length) : c.completed ? 100 : 0;
            const isOpen = open.has(c.id);
            return (
              <section key={c.id} id={`rec-chapter-${c.id}`} className="card overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-3 sm:px-4">
                  <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => toggleOpen(c.id)} aria-expanded={isOpen}>
                    <span className={cx('flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg font-display leading-none',
                      p === 100 ? 'bg-pcb-500 text-white dark:text-navy-950' : 'bg-navy-900 text-white dark:bg-navy-700')}>
                      <span className="text-[10px] opacity-70">Ch.</span>
                      <span className="text-lg font-semibold">{c.number || '–'}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-display text-[17px] font-semibold leading-snug">{c.title}</span>
                      <span className="mt-1.5 flex items-center gap-3">
                        <Progress value={p} size="sm" tone={p === 100 ? 'pcb' : 'ebl'} className="max-w-[220px]" />
                        <span className="shrink-0 text-xs text-slate-500 tnum">{parts.length ? `${done}/${parts.length}` : p === 100 ? 'Done' : 'No parts'} · {p}%</span>
                      </span>
                    </span>
                    <ChevronDown className={cx('h-5 w-5 shrink-0 text-slate-400 transition-transform', isOpen && 'rotate-180')} />
                  </button>
                  <div className="flex shrink-0 border-l border-slate-100 pl-1 dark:border-navy-700">
                    <IconButton label="Edit chapter" onClick={() => setChapterForm(c)}><Pencil className="h-4 w-4" /></IconButton>
                    <IconButton label="Delete chapter" onClick={() => delChapter(c)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-slate-100 px-3 pb-3 pt-1 sm:px-4 dark:border-navy-700">
                    {parts.length === 0 && (
                      <div className="flex items-center gap-3 py-2.5 text-sm text-slate-600 dark:text-slate-300">
                        <CheckBox checked={c.completed} label="Mark whole chapter complete" onChange={(v) => patch('chapters', c.id, { completed: v })} />
                        This chapter has no parts yet. Tick the box to mark the whole chapter complete, or add parts below.
                      </div>
                    )}
                    <ul>
                      {parts.map((s) => (
                        <li key={s.id} id={`rec-section-${s.id}`} className="group flex min-h-[46px] items-center gap-3 border-b border-dashed border-slate-100 py-1.5 last:border-0 dark:border-navy-700">
                          <CheckBox checked={s.completed} label={s.completed ? `Mark “${s.title}” not done` : `Mark “${s.title}” done`}
                            onChange={(v) => patch('chapter_sections', s.id, { completed: v })} />
                          <div className="min-w-0 flex-1">
                            {editingPart === s.id ? (
                              <InlineEdit value={s.title}
                                onSave={(t) => { patch('chapter_sections', s.id, { title: t }); setEditingPart(null); }}
                                onCancel={() => setEditingPart(null)} />
                            ) : (
                              <button className={cx('w-full break-words text-left text-[15px]', s.completed && 'text-slate-400 line-through dark:text-slate-500')}
                                onDoubleClick={() => setEditingPart(s.id)} title="Double-click to rename">
                                {s.title}
                              </button>
                            )}
                          </div>
                          {editingPart !== s.id && (
                            <div className="flex shrink-0 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                              <IconButton label="Rename part" onClick={() => setEditingPart(s.id)}><Pencil className="h-4 w-4" /></IconButton>
                              <IconButton label="Delete part" onClick={() => delPart(s)} className="hover:text-fail-600"><Trash2 className="h-4 w-4" /></IconButton>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                    {adding === c.id ? (
                      <div className="mt-2 flex gap-2">
                        <AddPart onAdd={(t) => addPart(c.id, t)} onDone={() => setAdding(null)} />
                      </div>
                    ) : (
                      <Button size="sm" variant="ghost" className="mt-1 text-pcb-700 dark:text-pcb-400" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(c.id)}>
                        Add part
                      </Button>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {chapterForm && (
        <FormModal
          title={chapterForm === 'new' ? 'Add chapter' : `Edit Chapter ${chapterForm.number}`}
          fields={[
            { name: 'number', label: 'Chapter number', type: 'text', required: true, placeholder: 'e.g. 6 or A', help: 'Chapters are sorted by this number.' },
            { name: 'title', label: 'Chapter title', type: 'text', required: true },
            { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Adviser feedback, revision notes…' },
          ]}
          initial={chapterForm === 'new' ? { number: String(chapters.reduce((m, c) => Math.max(m, Number(c.number) || 0), 0) + 1) } : chapterForm}
          submitLabel={chapterForm === 'new' ? 'Add chapter' : 'Save changes'}
          onClose={() => setChapterForm(null)}
          onSubmit={async (v) => {
            if (chapterForm === 'new') {
              const row = await create<Chapter>('chapters', v, 'Chapter added');
              if (row) setOpen((s) => new Set(s).add(row.id));
              return Boolean(row);
            }
            return saveEdit('chapters', chapterForm, v, 'Chapter saved');
          }}
        />
      )}
    </div>
  );
}

function AddPart({ onAdd, onDone }: { onAdd: (t: string) => Promise<void>; onDone: () => void }) {
  const [v, setV] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const submit = async () => {
    const t = v.trim();
    if (!t) return onDone();
    setV('');
    await onAdd(t);
    ref.current?.focus();
  };
  return (
    <>
      <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} placeholder="Part name, then press Enter"
        onKeyDown={(e) => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') onDone(); }}
        className="input min-h-[40px] flex-1" aria-label="New part name" />
      <Button size="sm" variant="primary" onClick={submit}>Add</Button>
      <Button size="sm" onClick={onDone}>Done</Button>
    </>
  );
}
