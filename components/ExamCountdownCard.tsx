'use client';

import { useState } from 'react';
import { daysBetween, formatShortDate } from '@/lib/date';
import type { Subject } from '@/types/database';

interface ExamCountdownCardProps {
  subjects: Subject[];
  today: string;
}

function formatDuration(minutes: number | null): string {
  if (!minutes || minutes <= 0) return '';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs > 0 && mins > 0) return `${hrs} hr ${mins}m`;
  if (hrs > 0) return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'}`;
  return `${mins} min`;
}

export default function ExamCountdownCard({
  subjects,
  today,
}: ExamCountdownCardProps) {
  const [showAll, setShowAll] = useState(false);

  const upcoming = subjects
    .filter((s) => Boolean(s.exam_date))
    .map((s) => ({
      subject: s,
      daysLeft: daysBetween(today, s.exam_date!),
    }))
    .filter((item) => item.daysLeft >= 0)
    .sort((a, b) => {
      if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
      return a.subject.sort_order - b.subject.sort_order;
    });

  if (upcoming.length === 0) {
    return null;
  }

  const nextExam = upcoming[0];
  const restExams = upcoming.slice(1);
  const displayedRest = showAll ? restExams : restExams.slice(0, 2);

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-400">
          Exam Countdown
        </span>
        {restExams.length > 2 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            {showAll ? 'Show less' : `All ${upcoming.length} exams`}
          </button>
        )}
      </div>

      {/* Hero Next Exam */}
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-gradient-to-r from-blue-950/60 to-[#080d1a] p-4 shadow-[0_0_20px_rgba(2,132,199,0.12)]">
        <div className="min-w-0">
          <div className="truncate text-base font-extrabold text-slate-50">
            {nextExam.subject.name}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{formatShortDate(nextExam.subject.exam_date!)}</span>
            {nextExam.subject.exam_time && (
              <span>· {nextExam.subject.exam_time}</span>
            )}
            {nextExam.subject.duration_minutes && (
              <span>· {formatDuration(nextExam.subject.duration_minutes)}</span>
            )}
          </div>
        </div>

        <div className="shrink-0 text-right">
          <div className="text-3xl font-black leading-none text-sky-400 drop-shadow-[0_0_10px_rgba(56,189,248,0.45)]">
            {nextExam.daysLeft}
          </div>
          <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            {nextExam.daysLeft === 1 ? 'Day' : 'Days'}
          </div>
        </div>
      </div>

      {/* Upcoming queue */}
      {displayedRest.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-800/80">
          {displayedRest.map(({ subject, daysLeft }) => (
            <li
              key={subject.id}
              className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-1 last:pb-0"
            >
              <span className="truncate font-semibold text-slate-200">
                {subject.name}
              </span>
              <span className="shrink-0 font-bold text-sky-400">
                {daysLeft === 0
                  ? 'Today'
                  : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}