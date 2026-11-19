'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatShortDate, mondayOf } from '@/lib/date';
import type { ConfidenceCheckin, Role, Subject } from '@/types/database';

interface WeeklyCheckinViewProps {
  role: Role;
  today: string;
  subjects: Subject[];
  initialCheckins: ConfidenceCheckin[];
}

const RATING_LABELS: Record<number, string> = {
  1: '1 · Shaky',
  2: '2 · Needs work',
  3: '3 · Okay',
  4: '4 · Good',
  5: '5 · Confident',
};

export default function WeeklyCheckinView({
  role,
  today,
  subjects,
  initialCheckins,
}: WeeklyCheckinViewProps) {
  const supabase = createClient();

  const [checkins, setCheckins] =
    useState<ConfidenceCheckin[]>(initialCheckins);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const currentWeekStart = mondayOf(today);

  // Distinct sorted weeks descending
  const distinctWeeks = Array.from(
    new Set(checkins.map((c) => c.week_start))
  ).sort((a, b) => b.localeCompare(a));

  // Rows belonging to current week
  const thisWeekRows = checkins.filter(
    (c) => c.week_start === currentWeekStart
  );
  const isDoneThisWeek = thisWeekRows.length > 0;

  // Previous week relative to current week (most recent week strictly before currentWeekStart)
  const previousWeekStart =
    distinctWeeks.find((w) => w < currentWeekStart) ?? null;
  const previousWeekMap = new Map<string, number>(
    checkins
      .filter((c) => c.week_start === previousWeekStart)
      .map((c) => [c.subject_id, c.rating] as const)
  );

  const thisWeekMap = new Map<string, number>(
    thisWeekRows.map((c) => [c.subject_id, c.rating] as const)
  );

  function selectRating(subjectId: string, rating: number) {
    setErrorMsg(null);
    setRatings((prev) => ({ ...prev, [subjectId]: rating }));
  }

  const allRated =
    subjects.length > 0 && subjects.every((s) => typeof ratings[s.id] === 'number');

  async function handleSaveCheckin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!allRated) {
      setErrorMsg('Please rate all subjects before saving.');
      return;
    }

    // Insert all rows in ONE insert call. Never send week_start.
    const payload = subjects.map((subject) => ({
      subject_id: subject.id,
      rating: ratings[subject.id],
    }));

    setSaving(true);
    const { error } = await supabase
      .from('confidence_checkins')
      .insert(payload);

    if (error) {
      setErrorMsg(error.message);
      setSaving(false);
      return;
    }

    // Reload check-ins from database
    const { data: freshData, error: reloadError } = await supabase
      .from('confidence_checkins')
      .select('*')
      .order('week_start', { ascending: false });

    if (reloadError) {
      setErrorMsg(reloadError.message);
      setSaving(false);
      return;
    }

    if (freshData) {
      setCheckins(freshData as ConfidenceCheckin[]);
    }

    setSuccessMsg('Check-in saved for this week!');
    setSaving(false);
  }

  // PROCTOR VIEW: read-only latest check-in per subject + week it belongs to + previous week for comparison
  if (role === 'proctor') {
    const latestWeekStart = distinctWeeks[0] ?? null;
    const priorWeekStart = distinctWeeks[1] ?? null;

    const latestBySubject = new Map<string, ConfidenceCheckin>();
    const priorBySubject = new Map<string, ConfidenceCheckin>();

    for (const row of checkins) {
      if (row.week_start === latestWeekStart) {
        latestBySubject.set(row.subject_id, row);
      } else if (row.week_start === priorWeekStart) {
        priorBySubject.set(row.subject_id, row);
      }
    }

    return (
      <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-lg font-bold text-slate-900">
              🧭 Weekly Confidence Check-in
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isDoneThisWeek
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {isDoneThisWeek ? 'Done this week' : 'Not submitted yet'}
            </span>
          </div>

          {latestWeekStart ? (
            <p className="mt-1 text-xs text-slate-500">
              Latest check-in: week of{' '}
              <strong className="text-slate-700">
                {formatShortDate(latestWeekStart)}
              </strong>
              {priorWeekStart && (
                <>
                  {' '}
                  · Comparing with week of{' '}
                  <strong className="text-slate-700">
                    {formatShortDate(priorWeekStart)}
                  </strong>
                </>
              )}
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              No weekly check-ins recorded yet.
            </p>
          )}
        </section>

        {latestWeekStart && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
              <span>Subject</span>
              <span>
                {priorWeekStart ? 'Previous → Latest' : 'Latest Rating'}
              </span>
            </div>

            <ul className="divide-y divide-slate-100">
              {subjects.map((subject) => {
                const latest = latestBySubject.get(subject.id);
                const prior = priorBySubject.get(subject.id);

                return (
                  <li
                    key={subject.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {subject.name}
                      </div>
                      {latest && (
                        <div className="text-xs text-slate-500">
                          {RATING_LABELS[latest.rating] ?? `${latest.rating}/5`}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {priorWeekStart && (
                        <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                          {prior ? `${prior.rating}/5` : '—'}
                        </span>
                      )}
                      {priorWeekStart && (
                        <span className="text-xs text-slate-400">→</span>
                      )}
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-800">
                        {latest ? `${latest.rating}/5` : '—'}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    );
  }

  // STUDENT VIEW
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-slate-900">
            🧭 Weekly Confidence Check-in
          </h1>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            Week of {formatShortDate(currentWeekStart)}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          1 = shaky · 5 = confident. Ratings lock in once saved for the week.
        </p>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {successMsg}
        </div>
      )}

      {isDoneThisWeek ? (
        <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="mb-4 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-bold text-emerald-800">
            ✓ Check-in done for this week
          </div>

          <ul className="divide-y divide-slate-100">
            {subjects.map((subject) => {
              const rating = thisWeekMap.get(subject.id);
              const prevRating = previousWeekMap.get(subject.id);

              return (
                <li
                  key={subject.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">
                      {subject.name}
                    </div>
                    {prevRating !== undefined && (
                      <div className="text-xs text-slate-400">
                        Last week: {prevRating}/5
                      </div>
                    )}
                  </div>

                  <span className="shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
                    {rating !== undefined
                      ? RATING_LABELS[rating] ?? `${rating}/5`
                      : '—'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <form onSubmit={handleSaveCheckin} className="space-y-3">
          {subjects.map((subject) => {
            const selected = ratings[subject.id];
            const prevRating = previousWeekMap.get(subject.id);

            return (
              <section
                key={subject.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {subject.name}
                  </h2>
                  {prevRating !== undefined && (
                    <span className="text-xs font-medium text-slate-500">
                      Last week: {prevRating}/5
                    </span>
                  )}
                </div>

                <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((num) => {
                    const isSelected = selected === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => selectRating(subject.id, num)}
                        className={`flex h-12 flex-col items-center justify-center rounded-xl border text-sm font-bold transition active:scale-95 ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{num}</span>
                        {num === 1 && (
                          <span
                            className={`text-[9px] font-normal ${
                              isSelected ? 'text-indigo-100' : 'text-slate-400'
                            }`}
                          >
                            shaky
                          </span>
                        )}
                        {num === 5 && (
                          <span
                            className={`text-[9px] font-normal ${
                              isSelected ? 'text-indigo-100' : 'text-slate-400'
                            }`}
                          >
                            confident
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <button
            type="submit"
            disabled={saving || !allRated}
            className="h-12 w-full rounded-xl bg-indigo-600 px-4 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? 'Saving check-in...'
              : allRated
              ? 'Save check-in'
              : `Rate all ${subjects.length} subjects to save`}
          </button>
        </form>
      )}
    </div>
  );
}