'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { daysBetween, formatShortDate } from '@/lib/date';
import type {
  Chapter,
  ChapterProgress,
  Role,
  Subject,
} from '@/types/database';

type ChapterRow = Chapter & { name?: string; title?: string };

function getChapterLabel(c: ChapterRow): string {
  return (c.name ?? c.title ?? '').trim();
}

interface SubjectsAccordionProps {
  role: Role;
  userId: string;
  today: string;
  subjects: Subject[];
  initialChapters: ChapterRow[];
  initialProgress: ChapterProgress[];
}

export default function SubjectsAccordion({
  role,
  userId,
  today,
  subjects,
  initialChapters,
  initialProgress,
}: SubjectsAccordionProps) {
  const supabase = createClient();

  const [chapters, setChapters] = useState<ChapterRow[]>(initialChapters);
  const [progress, setProgress] = useState<ChapterProgress[]>(initialProgress);
  const [openSubjectIds, setOpenSubjectIds] = useState<Record<string, boolean>>(
    () => (subjects[0] ? { [subjects[0].id]: true } : {})
  );
  const [busyChapterId, setBusyChapterId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Proctor add-chapter state per subject
  const [newTitles, setNewTitles] = useState<Record<string, string>>({});
  const [addingForSubject, setAddingForSubject] = useState<string | null>(null);

  // Proctor inline edit state
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const progressMap = new Map<string, ChapterProgress>(
    progress.map((p) => [p.chapter_id, p] as const)
  );

  const totalChapters = chapters.length;
  const totalCovered = chapters.filter((c) => progressMap.has(c.id)).length;
  const overallPercent =
    totalChapters > 0 ? Math.round((totalCovered / totalChapters) * 100) : 0;

  function toggleAccordion(subjectId: string) {
    setOpenSubjectIds((prev) => ({
      ...prev,
      [subjectId]: !prev[subjectId],
    }));
  }

  async function handleToggleCovered(chapterId: string) {
    if (role !== 'student' || busyChapterId) return;
    setBusyChapterId(chapterId);
    setError(null);

    const existing = progressMap.get(chapterId);

    if (existing) {
      const { error: delError } = await supabase
        .from('chapter_progress')
        .delete()
        .eq('chapter_id', chapterId);

      if (delError) {
        setError(delError.message);
        setBusyChapterId(null);
        return;
      }

      setProgress((prev) => prev.filter((p) => p.chapter_id !== chapterId));
    } else {
      const { data, error: insError } = await supabase
        .from('chapter_progress')
        .insert({
          chapter_id: chapterId,
          covered_by: userId,
        })
        .select('*')
        .single();

      if (insError) {
        setError(insError.message);
        setBusyChapterId(null);
        return;
      }

      if (data) {
        setProgress((prev) => [...prev, data as ChapterProgress]);
      }
    }

    setBusyChapterId(null);
  }

  async function handleAddChapter(e: React.FormEvent, subjectId: string) {
    e.preventDefault();
    if (role !== 'proctor' || addingForSubject) return;

    const rawName = (newTitles[subjectId] ?? '').trim();
    if (!rawName) {
      setError('Enter a chapter name.');
      return;
    }

    setAddingForSubject(subjectId);
    setError(null);

    const subjectChapters = chapters.filter((c) => c.subject_id === subjectId);
    const nextSortOrder =
      subjectChapters.reduce((max, c) => Math.max(max, c.sort_order), 0) + 1;

    const { data, error: insError } = await supabase
      .from('chapters')
      .insert({
        subject_id: subjectId,
        name: rawName,
        sort_order: nextSortOrder,
      })
      .select('*')
      .single();

    if (insError) {
      setError(insError.message);
      setAddingForSubject(null);
      return;
    }

    if (data) {
      setChapters((prev) => [...prev, data as ChapterRow]);
      setNewTitles((prev) => ({ ...prev, [subjectId]: '' }));
    }

    setAddingForSubject(null);
  }

  function startEditing(chapter: ChapterRow) {
    setEditingChapterId(chapter.id);
    setEditingTitle(getChapterLabel(chapter));
    setConfirmDeleteId(null);
    setError(null);
  }

  async function handleSaveRename(chapterId: string) {
    const trimmed = (editingTitle ?? '').trim();
    if (!trimmed) {
      setError('Chapter name cannot be empty.');
      return;
    }

    setBusyChapterId(chapterId);
    setError(null);

    const { error: updError } = await supabase
      .from('chapters')
      .update({ name: trimmed })
      .eq('id', chapterId);

    if (updError) {
      setError(updError.message);
      setBusyChapterId(null);
      return;
    }

    setChapters((prev) =>
      prev.map((c) =>
        c.id === chapterId ? { ...c, name: trimmed, title: trimmed } : c
      )
    );
    setEditingChapterId(null);
    setBusyChapterId(null);
  }

  async function handleMoveChapter(
    subjectId: string,
    chapterId: string,
    direction: 'up' | 'down'
  ) {
    if (busyChapterId) return;
    const list = chapters
      .filter((c) => c.subject_id === subjectId)
      .sort((a, b) => a.sort_order - b.sort_order);

    const idx = list.findIndex((c) => c.id === chapterId);
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return;

    const current = list[idx];
    const neighbor = list[targetIdx];

    setBusyChapterId(chapterId);
    setError(null);

    const [resA, resB] = await Promise.all([
      supabase
        .from('chapters')
        .update({ sort_order: neighbor.sort_order })
        .eq('id', current.id),
      supabase
        .from('chapters')
        .update({ sort_order: current.sort_order })
        .eq('id', neighbor.id),
    ]);

    if (resA.error || resB.error) {
      setError(resA.error?.message ?? resB.error?.message ?? 'Reorder failed.');
      setBusyChapterId(null);
      return;
    }

    setChapters((prev) =>
      prev.map((c) => {
        if (c.id === current.id) return { ...c, sort_order: neighbor.sort_order };
        if (c.id === neighbor.id) return { ...c, sort_order: current.sort_order };
        return c;
      })
    );
    setBusyChapterId(null);
  }

  async function handleDeleteChapter(chapterId: string) {
    if (busyChapterId) return;
    setBusyChapterId(chapterId);
    setError(null);

    const { error: delError } = await supabase
      .from('chapters')
      .delete()
      .eq('id', chapterId);

    if (delError) {
      setError(delError.message);
      setBusyChapterId(null);
      return;
    }

    setChapters((prev) => prev.filter((c) => c.id !== chapterId));
    setProgress((prev) => prev.filter((p) => p.chapter_id !== chapterId));
    setConfirmDeleteId(null);
    setBusyChapterId(null);
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
      {/* Overall syllabus coverage header */}
      <section className="rounded-2xl border border-sky-500/35 bg-gradient-to-b from-blue-950/40 to-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-400">
              Domain Mastery
            </div>
            <h1 className="mt-0.5 text-lg font-black text-white">
              📚 Syllabus Coverage
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              {role === 'student'
                ? 'Tap a chapter to mark it covered or uncovered.'
                : 'Add, rename, reorder, or remove chapters per subject.'}
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-black text-sky-400 drop-shadow-[0_0_10px_rgba(56,189,248,0.45)]">
              {totalChapters > 0 ? `${overallPercent}%` : '—'}
            </div>
            <div className="text-xs text-slate-400">
              {totalCovered} / {totalChapters} chapters
            </div>
          </div>
        </div>

        {totalChapters > 0 && (
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.5)] transition-all"
              style={{ width: `${overallPercent}%` }}
            />
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-3 text-sm text-red-200"
        >
          {error}
        </div>
      )}

      {/* Subject accordions */}
      <div className="space-y-3">
        {subjects.map((subject) => {
          const subjectChapters = chapters
            .filter((c) => c.subject_id === subject.id)
            .sort((a, b) => a.sort_order - b.sort_order);

          const total = subjectChapters.length;
          const covered = subjectChapters.filter((c) =>
            progressMap.has(c.id)
          ).length;
          const pct = total > 0 ? Math.round((covered / total) * 100) : null;
          const isOpen = Boolean(openSubjectIds[subject.id]);

          const daysLeft = subject.exam_date
            ? daysBetween(today, subject.exam_date)
            : null;

          return (
            <section
              key={subject.id}
              className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0c1222] shadow-lg"
            >
              <button
                type="button"
                onClick={() => toggleAccordion(subject.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-slate-800/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold text-slate-100">
                      {subject.name}
                    </span>
                    {subject.exam_date && (
                      <span className="rounded-full border border-sky-500/30 bg-sky-950/60 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                        {formatShortDate(subject.exam_date)}
                        {daysLeft !== null && daysLeft >= 0
                          ? ` · ${daysLeft}d`
                          : ''}
                      </span>
                    )}
                  </div>

                  {pct === null ? (
                    <p className="mt-1 text-xs text-slate-500">
                      No chapters yet
                    </p>
                  ) : (
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-sky-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-xs font-bold text-sky-300">
                        {covered} of {total} ({pct}%)
                      </span>
                    </div>
                  )}
                </div>

                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-[#080d1a] text-sm font-bold text-sky-400"
                >
                  {isOpen ? '▲' : '▼'}
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-slate-800 bg-[#080d1a]/80 p-4">
                  {subjectChapters.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      No chapters added for {subject.name} yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {subjectChapters.map((chapter, index) => {
                        const label = getChapterLabel(chapter);
                        const prog = progressMap.get(chapter.id);
                        const isCovered = Boolean(prog);
                        const isBusy = busyChapterId === chapter.id;
                        const isEditing = editingChapterId === chapter.id;
                        const isConfirmingDel = confirmDeleteId === chapter.id;

                        if (role === 'student') {
                          return (
                            <li key={chapter.id}>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleCovered(chapter.id)}
                                className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] disabled:opacity-50 ${
                                  isCovered
                                    ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-100'
                                    : 'border-slate-800 bg-[#0c1222] text-slate-200 hover:border-sky-500/40'
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span
                                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-black ${
                                      isCovered
                                        ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                                        : 'border-slate-600 bg-[#080d1a] text-transparent'
                                    }`}
                                  >
                                    ✓
                                  </span>
                                  <span
                                    className={`text-sm font-semibold ${
                                      isCovered
                                        ? 'text-emerald-200 line-through decoration-emerald-400/60'
                                        : 'text-slate-100'
                                    }`}
                                  >
                                    {label}
                                  </span>
                                </div>

                                {isCovered && prog && (
                                  <span className="shrink-0 text-[11px] font-semibold text-emerald-300">
                                    {formatShortDate(
                                      prog.covered_at.slice(0, 10)
                                    )}
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        }

                        // Proctor view
                        return (
                          <li
                            key={chapter.id}
                            className="rounded-xl border border-slate-800 bg-[#0c1222] p-3"
                          >
                            {isEditing ? (
                              <div className="flex flex-col gap-2 sm:flex-row">
                                <input
                                  type="text"
                                  value={editingTitle}
                                  onChange={(e) =>
                                    setEditingTitle(e.target.value)
                                  }
                                  className="h-11 flex-1 rounded-xl border border-sky-400 bg-[#080d1a] px-3 text-sm text-slate-100 focus:outline-none"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSaveRename(chapter.id)}
                                    className="h-11 flex-1 rounded-xl bg-sky-500 px-3 text-xs font-black uppercase text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingChapterId(null)}
                                    className="h-11 rounded-xl border border-slate-700 bg-[#080d1a] px-3 text-xs font-semibold text-slate-300"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : isConfirmingDel ? (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-red-300">
                                  Delete &ldquo;{label}&rdquo;?
                                </span>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleDeleteChapter(chapter.id)
                                    }
                                    className="h-10 rounded-xl bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="h-10 rounded-xl border border-slate-700 bg-[#080d1a] px-3 text-xs font-semibold text-slate-300"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-semibold text-slate-100">
                                      {label}
                                    </span>
                                    {isCovered && (
                                      <span className="rounded-full border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                                        Covered
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isBusy || index === 0}
                                    onClick={() =>
                                      handleMoveChapter(
                                        subject.id,
                                        chapter.id,
                                        'up'
                                      )
                                    }
                                    aria-label="Move chapter up"
                                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-[#080d1a] text-xs font-bold text-slate-300 hover:border-sky-400/50 disabled:opacity-30"
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      isBusy ||
                                      index === subjectChapters.length - 1
                                    }
                                    onClick={() =>
                                      handleMoveChapter(
                                        subject.id,
                                        chapter.id,
                                        'down'
                                      )
                                    }
                                    aria-label="Move chapter down"
                                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-[#080d1a] text-xs font-bold text-slate-300 hover:border-sky-400/50 disabled:opacity-30"
                                  >
                                    ↓
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => startEditing(chapter)}
                                    className="h-10 rounded-xl border border-slate-700 bg-[#080d1a] px-2.5 text-xs font-semibold text-sky-400 hover:border-sky-400/50"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      setConfirmDeleteId(chapter.id)
                                    }
                                    className="h-10 rounded-xl border border-red-500/40 bg-red-950/40 px-2.5 text-xs font-semibold text-red-300 hover:bg-red-900/50"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {/* Proctor Add Chapter Form */}
                  {role === 'proctor' && (
                    <form
                      onSubmit={(e) => handleAddChapter(e, subject.id)}
                      className="mt-3 flex gap-2 border-t border-slate-800 pt-3"
                    >
                      <input
                        type="text"
                        value={newTitles[subject.id] ?? ''}
                        onChange={(e) =>
                          setNewTitles((prev) => ({
                            ...prev,
                            [subject.id]: e.target.value,
                          }))
                        }
                        placeholder={`Add chapter to ${subject.name}...`}
                        className="h-11 min-w-0 flex-1 rounded-xl border border-slate-800 bg-[#0c1222] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                      />
                      <button
                        type="submit"
                        disabled={addingForSubject === subject.id}
                        className="h-11 shrink-0 rounded-xl bg-sky-500 px-4 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                      >
                        {addingForSubject === subject.id ? 'Adding...' : 'Add'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}