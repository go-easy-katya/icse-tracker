'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatShortDate } from '@/lib/date';
import type { ConfidenceCheckin, Role, Subject } from '@/types/database';

interface WeeklyCheckinViewProps {
  role: Role;
  userId: string;
  currentWeekMonday?: string;
  weekStart?: string;
  subjects: Subject[];
  initialCheckins: ConfidenceCheckin[];
}

const RATING_OPTIONS: { value: number; emoji: string; label: string }[] = [
  { value: 1, emoji: '😰', label: '1 · Tough' },
  { value: 2, emoji: '😕', label: '2 · Shaky' },
  { value: 3, emoji: '😐', label: '3 · Okay' },
  { value: 4, emoji: '🙂', label: '4 · Good' },
  { value: 5, emoji: '😎', label: '5 · Ready' },
];

export default function WeeklyCheckinView({
  role,
  userId,
  currentWeekMonday,
  weekStart,
  subjects,
  initialCheckins,
}: WeeklyCheckinViewProps) {
  const activeWeekMonday = currentWeekMonday ?? weekStart ?? '';
  const supabase = createClient();
  const [checkins, setCheckins] = useState<ConfidenceCheckin[]>(initialCheckins);

  const thisWeekRows = checkins.filter(
    (c) => c.week_start === activeWeekMonday
  );
  const existingNote =
    thisWeekRows.find((c) => Boolean(c.note))?.note ?? '';

  const [ratings, setRatings] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const row of thisWeekRows) {
      map[row.subject_id] = row.rating;
    }
    return map;
  });
  const [note, setNote] = useState(existingNote);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const subjectMap = new Map<string, Subject>(
    subjects.map((s) => [s.id, s] as const)
  );

  function setSubjectRating(subjectId: string, value: number) {
    setError(null);
    setSuccess(null);
    setRatings((prev) => ({
      ...prev,
      [subjectId]: value,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (role !== 'student' || saving || !activeWeekMonday) return;

    const missing = subjects.filter((s) => !ratings[s.id]);
    if (missing.length > 0) {
      setError(`Pick a confidence rating for ${missing[0].name}.`);
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    const trimmedNote = note.trim() ? note.trim() : null;

    const payload = subjects.map((s) => ({
      week_start: activeWeekMonday,
      subject_id: s.id,
      rating: ratings[s.id],
      note: trimmedNote,
      created_by: userId,
    }));

    const { data, error: upsertError } = await supabase
      .from('confidence_checkins')
      .upsert(payload, { onConflict: 'week_start,subject_id' })
      .select('*');

    if (upsertError) {
      setError(upsertError.message);
      setSaving(false);
      return;
    }

    if (data) {
      const updated = data as ConfidenceCheckin[];
      setCheckins((prev) => {
        const filtered = prev.filter(
          (c) => c.week_start !== activeWeekMonday
        );
        return [...updated, ...filtered];
      });
    }

    setSuccess('Weekly confidence check-in saved!');
    setSaving(false);
  }

  // Group past check-ins by week_start descending
  const weeksMap = checkins.reduce<Record<string, ConfidenceCheckin[]>>(
    (acc, row) => {
      if (!acc[row.week_start]) acc[row.week_start] = [];
      acc[row.week_start].push(row);
      return acc;
    },
    {}
  );
  const allWeeks = Object.keys(weeksMap).sort((a, b) => b.localeCompare(a));

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
      {/* Header */}
      <section className="rounded-2xl border border-sky-500/35 bg-gradient-to-b from-blue-950/40 to-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-400">
              Sorcerer Readiness
            </div>
            <h1 className="mt-0.5 text-lg font-black text-white">
              🧭 Weekly Confidence Check-in
            </h1>
            {activeWeekMonday && (
              <p className="mt-0.5 text-xs text-slate-400">
                Week of {formatShortDate(activeWeekMonday)}
              </p>
            )}
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              thisWeekRows.length > 0
                ? 'border border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                : 'border border-sky-500/40 bg-sky-950/60 text-sky-300'
            }`}
          >
            {thisWeekRows.length > 0 ? 'Done this week' : 'Not yet submitted'}
          </span>
        </div>
      </section>

      {/* Student submission form */}
      {role === 'student' && (
        <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-3">
              {subjects.map((subject) => {
                const selected = ratings[subject.id];
                return (
                  <div
                    key={subject.id}
                    className="rounded-xl border border-slate-800 bg-[#080d1a] p-3.5"
                  >
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-100">
                        {subject.name}
                      </span>
                      {selected && (
                        <span className="text-xs font-bold text-sky-400">
                          {
                            RATING_OPTIONS.find((r) => r.value === selected)
                              ?.label
                          }
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {RATING_OPTIONS.map((opt) => {
                        const isPicked = selected === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setSubjectRating(subject.id, opt.value)
                            }
                            aria-label={`${subject.name}: ${opt.label}`}
                            className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-1 py-1.5 text-center transition active:scale-95 ${
                              isPicked
                                ? 'border-sky-400 bg-gradient-to-b from-blue-600 to-sky-500 text-slate-950 shadow-[0_0_14px_rgba(56,189,248,0.4)]'
                                : 'border-slate-800 bg-[#0c1222] text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <span className="text-lg leading-none">
                              {opt.emoji}
                            </span>
                            <span
                              className={`mt-1 text-[10px] font-black ${
                                isPicked ? 'text-slate-950' : 'text-slate-400'
                              }`}
                            >
                              {opt.value}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="checkin-note"
                className="mb-1 block text-xs font-medium text-slate-400"
              >
                Weekly reflection / note (optional)
              </label>
              <textarea
                id="checkin-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Anything feeling easier or needing extra revision this week?"
                className="w-full rounded-xl border border-slate-800 bg-[#080d1a] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-950/60 px-3.5 py-2.5 text-sm text-red-200"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-sm font-medium text-emerald-200"
              >
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-4 text-sm font-black uppercase tracking-[0.2em] text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.4)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : thisWeekRows.length > 0
                ? 'Update Check-in'
                : 'Save Weekly Check-in'}
            </button>
          </form>
        </section>
      )}

      {/* History (visible to both Student and Proctor) */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-purple-400">
          Past Check-ins
        </h2>

        {allWeeks.length === 0 ? (
          <p className="mt-2.5 text-sm text-slate-400">
            No confidence check-ins recorded yet.
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            {allWeeks.map((wkStart) => {
              const rows = weeksMap[wkStart].sort((a, b) => {
                const orderA = subjectMap.get(a.subject_id)?.sort_order ?? 99;
                const orderB = subjectMap.get(b.subject_id)?.sort_order ?? 99;
                return orderA - orderB;
              });
              const weekNote = rows.find((r) => Boolean(r.note))?.note;

              return (
                <div
                  key={wkStart}
                  className="rounded-xl border border-slate-800 bg-[#080d1a] p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-sky-400">
                      Week of {formatShortDate(wkStart)}
                    </span>
                    {wkStart === activeWeekMonday && (
                      <span className="rounded-full border border-purple-500/40 bg-purple-950/60 px-2 py-0.5 text-[10px] font-bold text-purple-300">
                        Current week
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {rows.map((r) => {
                      const subj = subjectMap.get(r.subject_id);
                      const opt = RATING_OPTIONS.find(
                        (o) => o.value === r.rating
                      );
                      return (
                        <div
                          key={r.subject_id}
                          className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0c1222] px-2.5 py-1.5 text-xs"
                        >
                          <span className="truncate font-semibold text-slate-200">
                            {subj?.name ?? 'Subject'}
                          </span>
                          <span className="ml-2 shrink-0 font-bold text-sky-300">
                            {opt?.emoji} {r.rating}/5
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {weekNote && (
                    <p className="mt-2.5 border-t border-slate-800 pt-2 text-xs text-slate-400">
                      &ldquo;{weekNote}&rdquo;
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}