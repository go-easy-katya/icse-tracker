import { computeFocusFlags } from '@/lib/focusFlags';
import type {
  Chapter,
  ChapterProgress,
  ConfidenceCheckin,
  Role,
  Subject,
} from '@/types/database';

interface FocusFlagsCardProps {
  role: Role;
  today: string;
  subjects: Subject[];
  chapters: Chapter[];
  chapterProgress: ChapterProgress[];
  checkins: ConfidenceCheckin[];
}

export default function FocusFlagsCard({
  role,
  today,
  subjects,
  chapters,
  chapterProgress,
  checkins,
}: FocusFlagsCardProps) {
  const flags = computeFocusFlags({
    today,
    subjects,
    chapters,
    chapterProgress,
    checkins,
  });

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
          🎯 Focus areas
        </h2>
        {flags.length > 0 && (
          <span className="rounded-full border border-sky-500/30 bg-sky-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
            {role === 'student'
              ? 'Good ones to focus on next'
              : `${flags.length} ${flags.length === 1 ? 'subject' : 'subjects'}`}
          </span>
        )}
      </div>

      {flags.length === 0 ? (
        <p className="mt-2.5 text-sm text-emerald-400">
          ✨ Everything upcoming is on track — no close exams with low
          confidence or low coverage right now.
        </p>
      ) : (
        <>
          {role === 'student' && (
            <p className="mt-1.5 text-xs text-slate-400">
              Good ones to focus on next — steady sessions here will build great
              momentum.
            </p>
          )}
          <ul className="mt-3 space-y-2">
            {flags.map(({ subject, daysToExam, reasons }) => {
              const examLabel =
                daysToExam === 0
                  ? 'Exam today'
                  : daysToExam === 1
                  ? '1 day to exam'
                  : `${daysToExam} days to exam`;

              return (
                <li
                  key={subject.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/25 bg-[#080d1a] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-100">
                      {subject.name}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {reasons.map((reason) => (
                        <span
                          key={reason}
                          className="rounded-md border border-purple-500/30 bg-purple-950/50 px-2 py-0.5 text-xs font-medium text-purple-200"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-slate-700 bg-[#0c1222] px-2.5 py-1 text-xs font-semibold text-sky-300">
                    {examLabel}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}