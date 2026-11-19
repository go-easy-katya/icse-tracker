'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { daysBetween, formatShortDate, formatExamTime } from '@/lib/date';
import type {
  Chapter,
  ChapterProgress,
  Role,
  Subject,
} from '@/types/database';

interface SubjectsAccordionProps {
  role: Role;
  today: string;
  subjects: Subject[];
  initialChapters: Chapter[];
  initialProgress: ChapterProgress[];
}

export default function SubjectsAccordion({
  role,
  today,
  subjects,
  initialChapters,
  initialProgress,
}: SubjectsAccordionProps) {
  const supabase = createClient();

  const [chapters, setChapters] = useState<Chapter[]>(initialChapters);
  const [coveredIds, setCoveredIds] = useState<Set<string>>(
    () => new Set(initialProgress.map((p) => p.chapter_id))
  );
  const [expandedId, setExpandedId] = useState<string | null>(
    subjects[0]?.id ?? null
  );

  // Per-row saving state for student ticks
  const [savingChapterIds, setSavingChapterIds] = useState<Set<string>>(
    () => new Set()
  );
  const [pageError, setPageError] = useState<string | null>(null);

  // Proctor chapter management state
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newChapterBySubject, setNewChapterBySubject] = useState<
    Record<string, string>
  >({});
  const [managingId, setManagingId] = useState<string | null>(null);

  function toggleAccordion(subjectId: string) {
    setExpandedId((prev) => (prev === subjectId ? null : subjectId));
    setPageError(null);
  }

  function getExamCountdownBadge(examDate: string | null): string {
    if (!examDate) return 'Exam date TBD';
    const diff = daysBetween(today, examDate);
    if (diff < 0) return 'Done';
    if (diff === 0) return 'Exam Today';
    if (diff === 1) return '1 day to go';
    return `${diff} days to go`;
  }

  function getExamDetails(examDate: string | null, examTime: string | null, durationMinutes: number | null): string {
    if (!examDate) return '';
    const timeLabel = formatExamTime(examTime);
    const durationLabel = durationMinutes ? ` · ${durationMinutes} min` : '';
    return `${timeLabel}${durationLabel}`;
  }

  // Student: toggle chapter completion in chapter_progress
  async function handleStudentToggleChapter(chapterId: string) {
    if (role !== 'student') return;
    if (savingChapterIds.has(chapterId)) return;

    setPageError(null);
    setSavingChapterIds((prev) => new Set(prev).add(chapterId));

    const currentlyCovered = coveredIds.has(chapterId);

    if (currentlyCovered) {
      const { error } = await supabase
        .from('chapter_progress')
        .delete()
        .eq('chapter_id', chapterId);

      if (error) {
        setPageError(error.message);
      } else {
        setCoveredIds((prev) => {
          const next = new Set(prev);
          next.delete(chapterId);
          return next;
        });
      }
    } else {
      // Student INSERT {chapter_id} only (covered_at is set by DB)
      const { error } = await supabase
        .from('chapter_progress')
        .insert({ chapter_id: chapterId });

      if (error) {
        setPageError(error.message);
      } else {
        setCoveredIds((prev) => new Set(prev).add(chapterId));
      }
    }

    setSavingChapterIds((prev) => {
      const next = new Set(prev);
      next.delete(chapterId);
      return next;
    });
  }

  // Proctor: add a new chapter (sort_order = highest existing + 1)
  async function handleAddChapter(e: React.FormEvent, subjectId: string) {
    e.preventDefault();
    setPageError(null);

    const trimmed = (newChapterBySubject[subjectId] ?? '').trim();
    if (!trimmed) {
      setPageError('Enter a chapter name.');
      return;
    }

    const subjChapters = chapters.filter((c) => c.subject_id === subjectId);
    const highestOrder = subjChapters.reduce(
      (max, c) => (c.sort_order > max ? c.sort_order : max),
      0
    );

    setManagingId(`add-${subjectId}`);
    const { data, error } = await supabase
      .from('chapters')
      .insert({
        subject_id: subjectId,
        name: trimmed,
        sort_order: highestOrder + 1,
        verified: false,
      })
      .select('*')
      .single();

    if (error) {
      setPageError(error.message);
      setManagingId(null);
      return;
    }

    if (data) {
      setChapters((prev) => [...prev, data as Chapter]);
    }
    setNewChapterBySubject((prev) => ({ ...prev, [subjectId]: '' }));
    setManagingId(null);
  }

  // Proctor: save renamed chapter
  async function handleSaveRename(chapterId: string) {
    setPageError(null);
    const trimmed = editName.trim();
    if (!trimmed) {
      setPageError('Chapter name cannot be empty.');
      return;
    }

    setManagingId(chapterId);
    const { error } = await supabase
      .from('chapters')
      .update({ name: trimmed })
      .eq('id', chapterId);

    if (error) {
      setPageError(error.message);
      setManagingId(null);
      return;
    }

    setChapters((prev) =>
      prev.map((c) => (c.id === chapterId ? { ...c, name: trimmed } : c))
    );
    setEditingChapterId(null);
    setEditName('');
    setManagingId(null);
  }

  // Proctor: toggle verified status
  async function handleToggleVerified(chapter: Chapter) {
    setPageError(null);
    setManagingId(chapter.id);

    const nextVerified = !chapter.verified;
    const { error } = await supabase
      .from('chapters')
      .update({ verified: nextVerified })
      .eq('id', chapter.id);

    if (error) {
      setPageError(error.message);
      setManagingId(null);
      return;
    }

    setChapters((prev) =>
      prev.map((c) =>
        c.id === chapter.id ? { ...c, verified: nextVerified } : c
      )
    );
    setManagingId(null);
  }

  // Proctor: delete a chapter after confirmation
  async function handleDeleteChapter(chapterId: string) {
    setPageError(null);
    setManagingId(chapterId);

    const { error } = await supabase
      .from('chapters')
      .delete()
      .eq('id', chapterId);

    if (error) {
      setPageError(error.message);
      setManagingId(null);
      return;
    }

    setChapters((prev) => prev.filter((c) => c.id !== chapterId));
    setCoveredIds((prev) => {
      const next = new Set(prev);
      next.delete(chapterId);
      return next;
    });
    setConfirmDeleteId(null);
    setManagingId(null);
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-lg font-bold text-slate-900">
          📚 Subjects & Syllabus
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          {role === 'student'
            ? 'Tap a subject to open its chapters and tick off what you have covered.'
            : 'Review chapter progress, verify draft syllabus chapters, or add and edit chapters.'}
        </p>
      </div>

      {pageError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {pageError}
        </div>
      )}

      <div className="space-y-3">
        {subjects.map((subject) => {
          const isOpen = expandedId === subject.id;
          const subjChapters = chapters
            .filter((c) => c.subject_id === subject.id)
            .sort((a, b) => a.sort_order - b.sort_order);

          const total = subjChapters.length;
          const covered = subjChapters.filter((c) =>
            coveredIds.has(c.id)
          ).length;
          const pct = total > 0 ? Math.round((covered / total) * 100) : null;
          const countdownLabel = getExamCountdownBadge(subject.exam_date);

          return (
            <section
              key={subject.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              {/* Accordion Header */}
              <button
                type="button"
                onClick={() => toggleAccordion(subject.id)}
                aria-expanded={isOpen}
                className="flex min-h-[64px] w-full flex-col gap-2 p-4 text-left transition hover:bg-slate-50/70"
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-base font-bold text-slate-900">
                        {subject.name}
                      </span>
                      {subject.paper && (
                        <span className="text-xs text-slate-500">
                          ({subject.paper})
                        </span>
                      )}
                    </div>
                    {subject.exam_date && (
                      <div className="mt-0.5 text-xs text-slate-500">
                        Exam: {formatShortDate(subject.exam_date)} · {getExamDetails(subject.exam_date, subject.exam_time, subject.duration_minutes)}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {countdownLabel}
                    </span>
                    <span className="text-sm font-bold text-slate-400">
                      {isOpen ? '▲' : '▼'}
                    </span>
                  </div>
                </div>

                {/* Coverage % Bar */}
                {pct === null ? (
                  <div className="text-xs text-slate-400">no chapters yet</div>
                ) : (
                  <div className="w-full">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        {covered} of {total} chapters
                      </span>
                      <span className="font-bold text-indigo-600">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
              </button>

              {/* Accordion Body */}
              {isOpen && (
                <div className="border-t border-slate-100 bg-slate-50/50 p-4">
                  {subjChapters.length === 0 ? (
                    <p className="text-sm text-slate-500">no chapters yet</p>
                  ) : (
                    <ul className="space-y-2">
                      {subjChapters.map((chapter) => {
                        const isCovered = coveredIds.has(chapter.id);
                        const isSavingRow = savingChapterIds.has(chapter.id);
                        const isEditing = editingChapterId === chapter.id;
                        const isConfirmingDelete =
                          confirmDeleteId === chapter.id;
                        const isRowBusy = managingId === chapter.id;

                        if (role === 'student') {
                          return (
                            <li key={chapter.id}>
                              <button
                                type="button"
                                disabled={isSavingRow}
                                onClick={() =>
                                  handleStudentToggleChapter(chapter.id)
                                }
                                className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
                                  isCovered
                                    ? 'border-emerald-200 bg-emerald-50/70'
                                    : 'border-slate-200 bg-white hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span
                                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                                      isCovered
                                        ? 'border-emerald-600 bg-emerald-600 text-white'
                                        : 'border-slate-300 bg-white text-transparent'
                                    }`}
                                  >
                                    ✓
                                  </span>
                                  <span
                                    className={`text-sm font-medium ${
                                      isCovered
                                        ? 'text-slate-600 line-through'
                                        : 'text-slate-900'
                                    }`}
                                  >
                                    {chapter.name}
                                  </span>
                                </div>
                                {isSavingRow && (
                                  <span className="shrink-0 text-xs font-semibold text-indigo-600">
                                    Saving...
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        }

                        // PROCTOR VIEW: read-only tick + draft badge + rename/verify/delete
                        return (
                          <li
                            key={chapter.id}
                            className="rounded-xl border border-slate-200 bg-white p-3"
                          >
                            {isEditing ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  aria-label="Chapter name"
                                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={isRowBusy}
                                    onClick={() => handleSaveRename(chapter.id)}
                                    className="h-10 flex-1 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                                  >
                                    {isRowBusy ? 'Saving...' : 'Save name'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isRowBusy}
                                    onClick={() => {
                                      setEditingChapterId(null);
                                      setEditName('');
                                    }}
                                    className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex min-w-0 items-start gap-2.5">
                                    <span
                                      aria-label={
                                        isCovered ? 'Covered' : 'Not covered'
                                      }
                                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold ${
                                        isCovered
                                          ? 'border-emerald-600 bg-emerald-600 text-white'
                                          : 'border-slate-300 bg-slate-50 text-transparent'
                                      }`}
                                    >
                                      ✓
                                    </span>
                                    <div className="min-w-0">
                                      <span className="text-sm font-medium text-slate-900">
                                        {chapter.name}
                                      </span>
                                      {!chapter.verified && (
                                        <span className="ml-2 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                                          draft
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {isConfirmingDelete ? (
                                  <div className="mt-2.5 rounded-xl border border-red-200 bg-red-50 p-2.5">
                                    <p className="text-xs font-semibold text-red-800">
                                      Delete this chapter? This also removes its
                                      progress tick.
                                    </p>
                                    <div className="mt-2 flex gap-2">
                                      <button
                                        type="button"
                                        disabled={isRowBusy}
                                        onClick={() =>
                                          handleDeleteChapter(chapter.id)
                                        }
                                        className="h-10 flex-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                      >
                                        {isRowBusy
                                          ? 'Deleting...'
                                          : 'Confirm delete'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isRowBusy}
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isRowBusy}
                                      onClick={() => {
                                        setEditingChapterId(chapter.id);
                                        setEditName(chapter.name);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                                    >
                                      Rename
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isRowBusy}
                                      onClick={() =>
                                        handleToggleVerified(chapter)
                                      }
                                      className={`h-10 rounded-xl border px-3 text-xs font-semibold disabled:opacity-50 ${
                                        chapter.verified
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                          : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                                      }`}
                                    >
                                      {chapter.verified
                                        ? 'Verified ✓'
                                        : 'Mark verified'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isRowBusy}
                                      onClick={() => {
                                        setConfirmDeleteId(chapter.id);
                                        setEditingChapterId(null);
                                      }}
                                      className="h-10 rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {/* Proctor: Add chapter form */}
                  {role === 'proctor' && (
                    <form
                      onSubmit={(e) => handleAddChapter(e, subject.id)}
                      className="mt-3 flex gap-2 border-t border-slate-200 pt-3"
                    >
                      <input
                        type="text"
                        value={newChapterBySubject[subject.id] ?? ''}
                        onChange={(e) =>
                          setNewChapterBySubject((prev) => ({
                            ...prev,
                            [subject.id]: e.target.value,
                          }))
                        }
                        placeholder="New chapter name"
                        aria-label={`Add chapter to ${subject.name}`}
                        className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                      <button
                        type="submit"
                        disabled={managingId === `add-${subject.id}`}
                        className="h-11 shrink-0 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {managingId === `add-${subject.id}`
                          ? 'Adding...'
                          : '+ Add'}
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