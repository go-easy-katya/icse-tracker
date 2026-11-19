import { daysBetween, formatExamTime, formatShortDate } from '@/lib/date';
import type { Subject } from '@/types/database';

interface ExamCountdownCardProps {
  subjects: Subject[];
  today: string;
}

export default function ExamCountdownCard({
  subjects,
  today,
}: ExamCountdownCardProps) {
  // Sort by exam_date ascending (nulls last), then sort_order
  const sortedSubjects = [...subjects].sort((a, b) => {
    if (a.exam_date && b.exam_date) {
      const cmp = a.exam_date.localeCompare(b.exam_date);
      if (cmp !== 0) return cmp;
    } else if (a.exam_date) {
      return -1;
    } else if (b.exam_date) {
      return 1;
    }
    return a.sort_order - b.sort_order;
  });

  // Identify the next upcoming exam (first exam with diff >= 0)
  const nextUpcomingId =
    sortedSubjects.find(
      (s) => s.exam_date !== null && daysBetween(today, s.exam_date) >= 0
    )?.id ?? null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">
          📅 Exam Countdown
        </h2>
        <span className="text-xs font-medium text-slate-500">
          Steady progress
        </span>
      </div>

      {sortedSubjects.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">No exam dates listed yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {sortedSubjects.map((subject) => {
            const diff = subject.exam_date
              ? daysBetween(today, subject.exam_date)
              : null;
            const isNext = subject.id === nextUpcomingId;
            const isDone = diff !== null && diff < 0;

            let badgeLabel = 'Date TBD';
            if (diff !== null) {
              if (diff < 0) {
                badgeLabel = 'Done';
              } else if (diff === 0) {
                badgeLabel = 'Today';
              } else if (diff === 1) {
                badgeLabel = '1 day to go';
              } else {
                badgeLabel = `${diff} days to go`;
              }
            }

            const timeLabel = formatExamTime(subject.exam_time);
            const durationLabel = subject.duration_minutes
              ? `${subject.duration_minutes} min`
              : null;

            return (
              <li
                key={subject.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
                  isNext
                    ? 'border-indigo-300 bg-indigo-50/80'
                    : isDone
                    ? 'border-slate-100 bg-slate-50/70 opacity-75'
                    : 'border-slate-100 bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-sm font-semibold ${
                        isNext ? 'text-indigo-950' : 'text-slate-900'
                      }`}
                    >
                      {subject.name}
                    </span>
                    {subject.paper && (
                      <span className="text-xs text-slate-500">
                        ({subject.paper})
                      </span>
                    )}
                    {isNext && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        Next up
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {subject.exam_date
                      ? `${formatShortDate(subject.exam_date)} · ${timeLabel}`
                      : timeLabel}
                    {durationLabel ? ` · ${durationLabel}` : ''}
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    isDone
                      ? 'bg-emerald-100 text-emerald-800'
                      : diff === 0
                      ? 'bg-amber-100 text-amber-900'
                      : isNext
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {badgeLabel}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}