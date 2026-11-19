'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  formatIndiaTime,
  formatShortDate,
  getYesterday,
  subtractDays,
} from '@/lib/date';
import DuoBadgeOverlay from '@/components/DuoBadgeOverlay';
import ExamCountdownCard from '@/components/ExamCountdownCard';
import FocusFlagsCard from '@/components/FocusFlagsCard';
import type {
  Chapter,
  ChapterProgress,
  ConfidenceCheckin,
  DuoSummary,
  ProctorLog,
  ProctorPauseDay,
  ProctorSummary,
  Reward,
  StudentLog,
  StudentSummary,
  Subject,
  Treat,
} from '@/types/database';

interface StudentHomeProps {
  initialStudentSummary: StudentSummary;
  initialProctorSummary: ProctorSummary;
  initialDuoSummary: DuoSummary;
  subjects: Subject[];
  chapters: Chapter[];
  chapterProgress: ChapterProgress[];
  checkins: ConfidenceCheckin[];
  checkinDoneThisWeek: boolean;
  initialTodayLogs: StudentLog[];
  initialProctorLogs7d: ProctorLog[];
  initialRewards: Reward[];
  initialTodayTreat: Treat | null;
  initialUpcomingPauseDays: ProctorPauseDay[];
  finalPrize: string;
  finalPrizeCondition: string;
}

export default function StudentHome({
  initialStudentSummary,
  initialProctorSummary,
  initialDuoSummary,
  subjects,
  chapters,
  chapterProgress,
  checkins,
  checkinDoneThisWeek,
  initialTodayLogs,
  initialProctorLogs7d,
  initialRewards,
  initialTodayTreat,
  initialUpcomingPauseDays,
  finalPrize,
  finalPrizeCondition,
}: StudentHomeProps) {
  const supabase = createClient();

  const [studentSummary, setStudentSummary] = useState<StudentSummary>(
    initialStudentSummary
  );
  const [proctorSummary, setProctorSummary] = useState<ProctorSummary>(
    initialProctorSummary
  );
  const [duoSummary, setDuoSummary] = useState<DuoSummary>(initialDuoSummary);
  const [todayLogs, setTodayLogs] = useState<StudentLog[]>(initialTodayLogs);
  const [proctorLogs7d, setProctorLogs7d] =
    useState<ProctorLog[]>(initialProctorLogs7d);
  const [rewards, setRewards] = useState<Reward[]>(initialRewards);
  const [todayTreat, setTodayTreat] = useState<Treat | null>(initialTodayTreat);
  const [upcomingPauseDays, setUpcomingPauseDays] = useState<ProctorPauseDay[]>(
    initialUpcomingPauseDays
  );

  // Study log form state
  const [selectedSubjects, setSelectedSubjects] = useState<
    Record<string, string>
  >({});
  const [note, setNote] = useState('');
  const [isYesterday, setIsYesterday] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const subjectMap = new Map<string, Subject>(
    subjects.map((s) => [s.id, s] as const)
  );
  const selectedIds = Object.keys(selectedSubjects);

  // Overall chapter coverage stats
  const coveredSet = new Set(chapterProgress.map((p) => p.chapter_id));
  const totalChapters = chapters.length;
  const coveredChapters = chapters.filter((c) => coveredSet.has(c.id)).length;
  const coveragePercent =
    totalChapters > 0 ? Math.round((coveredChapters / totalChapters) * 100) : 0;

  function handleBadgeMarkedSeen(days: number) {
    setDuoSummary((prev) => ({
      ...prev,
      badges: (prev.badges ?? []).map((b) =>
        b.days === days ? { ...b, seen: true } : b
      ),
    }));
  }

  function toggleSubject(subjectId: string) {
    setFormError(null);
    setFormSuccess(null);
    setSelectedSubjects((prev) => {
      const next = { ...prev };
      if (subjectId in next) {
        delete next[subjectId];
      } else {
        next[subjectId] = '45';
      }
      return next;
    });
  }

  function updateSubjectMinutes(subjectId: string, value: string) {
    setSelectedSubjects((prev) => ({
      ...prev,
      [subjectId]: value,
    }));
  }

  async function reloadDashboardData() {
    const [sRes, pRes, dRes] = await Promise.all([
      supabase.rpc('student_summary'),
      supabase.rpc('proctor_summary'),
      supabase.rpc('duo_summary'),
    ]);

    if (sRes.error) {
      setFormError(sRes.error.message);
      return;
    }

    const freshStudent = sRes.data as StudentSummary;
    setStudentSummary(freshStudent);
    if (pRes.data) setProctorSummary(pRes.data as ProctorSummary);
    if (dRes.data) setDuoSummary(dRes.data as DuoSummary);

    const sevenDaysAgo = subtractDays(freshStudent.today, 6);

    const [logsRes, pLogsRes, rewardsRes, treatRes, pauseRes] =
      await Promise.all([
        supabase
          .from('student_logs')
          .select('*')
          .eq('log_date', freshStudent.today)
          .order('created_at', { ascending: false }),
        supabase
          .from('proctor_logs')
          .select('*')
          .gte('log_date', sevenDaysAgo)
          .order('log_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase.from('rewards').select('*').order('slot', { ascending: true }),
        supabase
          .from('treats')
          .select('*')
          .eq('treat_date', freshStudent.today)
          .maybeSingle(),
        supabase
          .from('proctor_pause_days')
          .select('*')
          .gte('pause_date', freshStudent.today)
          .order('pause_date', { ascending: true }),
      ]);

    if (logsRes.error) setFormError(logsRes.error.message);
    else if (logsRes.data) setTodayLogs(logsRes.data as StudentLog[]);

    if (pLogsRes.error) setFormError(pLogsRes.error.message);
    else if (pLogsRes.data) setProctorLogs7d(pLogsRes.data as ProctorLog[]);

    if (rewardsRes.data) setRewards(rewardsRes.data as Reward[]);
    if (!treatRes.error) setTodayTreat((treatRes.data as Treat | null) ?? null);
    if (pauseRes.data)
      setUpcomingPauseDays(pauseRes.data as ProctorPauseDay[]);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (selectedIds.length === 0) {
      setFormError('Tap at least one subject to log.');
      return;
    }

    const rowsToInsert: {
      subject_id: string;
      minutes: number;
      note: string | null;
      log_date?: string;
    }[] = [];

    const yesterdayDate = getYesterday(studentSummary.today);

    for (const subjectId of selectedIds) {
      const mins = Number(selectedSubjects[subjectId]);
      if (!Number.isFinite(mins) || mins <= 0) {
        const subjName = subjectMap.get(subjectId)?.name ?? 'Selected subject';
        setFormError(`Enter valid minutes for ${subjName}.`);
        return;
      }

      const row: {
        subject_id: string;
        minutes: number;
        note: string | null;
        log_date?: string;
      } = {
        subject_id: subjectId,
        minutes: Math.round(mins),
        note: note.trim() ? note.trim() : null,
      };

      // Omit log_date for today; send 'YYYY-MM-DD' for yesterday
      if (isYesterday) {
        row.log_date = yesterdayDate;
      }

      rowsToInsert.push(row);
    }

    setSaving(true);
    const { error } = await supabase.from('student_logs').insert(rowsToInsert);

    if (error) {
      setFormError(error.message);
      setSaving(false);
      return;
    }

    setSelectedSubjects({});
    setNote('');
    setIsYesterday(false);
    setFormSuccess(
      `Saved ${rowsToInsert.length} ${
        rowsToInsert.length === 1 ? 'session' : 'sessions'
      }!`
    );

    await reloadDashboardData();
    setSaving(false);
  }

  // Group proctor's last 7 days of logs by log_date
  const proctorLogsByDate = proctorLogs7d.reduce<Record<string, ProctorLog[]>>(
    (acc, log) => {
      if (!acc[log.log_date]) acc[log.log_date] = [];
      acc[log.log_date].push(log);
      return acc;
    },
    {}
  );
  const proctorDates = Object.keys(proctorLogsByDate).sort((a, b) =>
    b.localeCompare(a)
  );

  // Next upcoming reward slot (status === 'planned')
  const nextUpcomingReward =
    rewards.find((r) => r.status === 'planned') ?? null;

  const earnedBadges = [...(duoSummary.badges ?? [])].sort(
    (a, b) => a.days - b.days
  );

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
      {/* Duo Badge Celebration Overlay */}
      <DuoBadgeOverlay
        badges={duoSummary.badges ?? []}
        onBadgeMarkedSeen={handleBadgeMarkedSeen}
      />

      {/* (a) Big current streak, best streak, next reward */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
        <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Current Study Streak
        </div>
        <div className="mt-1 flex items-baseline justify-center gap-2">
          <span className="text-5xl font-extrabold tracking-tight text-slate-900">
            {studentSummary.current_streak}
          </span>
          <span className="text-lg font-semibold text-slate-500">
            {studentSummary.current_streak === 1 ? 'day' : 'days'}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-center gap-4 text-sm text-slate-600">
          <span>
            Best streak:{' '}
            <strong className="font-semibold text-slate-900">
              {studentSummary.best_streak}d
            </strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            Next reward in{' '}
            <strong className="font-semibold text-indigo-600">
              {studentSummary.days_to_next_reward}{' '}
              {studentSummary.days_to_next_reward === 1 ? 'day' : 'days'}
            </strong>
          </span>
        </div>
      </section>

      {/* (b) At risk amber banner */}
      {studentSummary.at_risk && (
        <section
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm"
        >
          <div className="flex items-start gap-2.5">
            <span className="text-lg leading-none">⚠️</span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-amber-900">
                Streak at risk. Waiting for your proctor&apos;s decision
              </h2>
              {studentSummary.pending && studentSummary.pending.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-amber-900">
                  {studentSummary.pending.map((item) => (
                    <li
                      key={item.date}
                      className="rounded-lg bg-amber-100/80 px-2.5 py-1.5"
                    >
                      <strong>{formatShortDate(item.date)}</strong> — decide by{' '}
                      {formatIndiaTime(item.decide_by)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Focus areas card */}
      <FocusFlagsCard
        role="student"
        today={studentSummary.today}
        subjects={subjects}
        chapters={chapters}
        chapterProgress={chapterProgress}
        checkins={checkins}
      />

      {/* (c) Today's progress + treat status */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Today&apos;s Progress
          </h2>
          {(studentSummary.treat_unlocked_today || todayTreat) && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                🎉 Treat unlocked!
              </span>
              {todayTreat && (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                    todayTreat.status === 'delivered'
                      ? 'bg-indigo-100 text-indigo-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {todayTreat.status}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Subjects done</div>
            <div className="mt-0.5 text-xl font-bold text-slate-900">
              {studentSummary.today_subjects}{' '}
              <span className="text-sm font-normal text-slate-500">
                out of 2
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Minutes today</div>
            <div className="mt-0.5 text-xl font-bold text-slate-900">
              {studentSummary.today_minutes}{' '}
              <span className="text-sm font-normal text-slate-500">min</span>
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-xl bg-indigo-50/70 px-3 py-2 text-xs font-medium text-indigo-900">
          ❄️ {studentSummary.freezes_left} of {studentSummary.freezes_total}{' '}
          freezes left this month
        </div>
      </section>

      {/* Weekly Check-in & Syllabus Coverage compact cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                🧭 Weekly Check-in
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  checkinDoneThisWeek
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-indigo-50 text-indigo-700'
                }`}
              >
                {checkinDoneThisWeek ? 'Done this week' : 'Ready'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {checkinDoneThisWeek
                ? 'Your confidence ratings for this week are saved.'
                : 'Rate how confident you feel in each subject.'}
            </p>
          </div>
          <Link
            href="/checkin"
            className="mt-3 flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-slate-100"
          >
            {checkinDoneThisWeek ? 'View check-in →' : 'Start check-in →'}
          </Link>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                📚 Syllabus Coverage
              </h2>
              <span className="text-xs font-bold text-indigo-600">
                {totalChapters > 0 ? `${coveragePercent}%` : '—'}
              </span>
            </div>
            {totalChapters > 0 ? (
              <>
                <p className="mt-1.5 text-xs text-slate-500">
                  {coveredChapters} of {totalChapters} chapters covered
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${coveragePercent}%` }}
                  />
                </div>
              </>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                No chapters added yet.
              </p>
            )}
          </div>
          <Link
            href="/subjects"
            className="mt-3 flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-slate-100"
          >
            Open subjects →
          </Link>
        </section>
      </div>

      {/* Exam Countdown card */}
      <ExamCountdownCard subjects={subjects} today={studentSummary.today} />

      {/* Rewards summary card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">🎁 Rewards</h2>
          <Link
            href="/rewards"
            className="flex h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-slate-100"
          >
            View all →
          </Link>
        </div>

        {nextUpcomingReward ? (
          <div className="mt-2.5 rounded-xl bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Next milestone</div>
            <div className="mt-0.5 text-sm font-bold text-slate-900">
              {nextUpcomingReward.title}
            </div>
            <div className="mt-1 text-xs font-medium text-indigo-600">
              {studentSummary.days_to_next_reward}{' '}
              {studentSummary.days_to_next_reward === 1 ? 'day' : 'days'} to go
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            All milestone rewards unlocked! Check the rewards page for details.
          </p>
        )}
      </section>

      {/* (d) Study log form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Log Study Session</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Tap one or more subjects you studied
        </p>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          {/* Multi-select subject chips */}
          <div className="flex flex-wrap gap-2">
            {subjects.map((subject) => {
              const isSelected = subject.id in selectedSubjects;
              return (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => toggleSubject(subject.id)}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {subject.name}
                </button>
              );
            })}
          </div>

          {/* Minutes field per selected subject */}
          {selectedIds.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {selectedIds.map((subjectId) => {
                const subj = subjectMap.get(subjectId);
                return (
                  <div
                    key={subjectId}
                    className="flex items-center justify-between gap-3"
                  >
                    <label
                      htmlFor={`mins-${subjectId}`}
                      className="text-sm font-medium text-slate-800"
                    >
                      {subj?.name ?? 'Subject'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id={`mins-${subjectId}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={600}
                        required
                        value={selectedSubjects[subjectId]}
                        onChange={(e) =>
                          updateSubjectMinutes(subjectId, e.target.value)
                        }
                        className="h-11 w-24 rounded-xl border border-slate-300 bg-white px-3 text-right text-base font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                      <span className="text-xs font-medium text-slate-500">
                        min
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Optional note */}
          <div>
            <label
              htmlFor="student-note"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Note (optional)
            </label>
            <input
              id="student-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Quadratic equations past paper"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Switch: This is for yesterday */}
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
            <div>
              <span className="text-sm font-medium text-slate-800">
                This is for yesterday
              </span>
              <span className="block text-xs text-slate-500">
                {formatShortDate(getYesterday(studentSummary.today))}
              </span>
            </div>
            <input
              type="checkbox"
              checked={isYesterday}
              onChange={(e) => setIsYesterday(e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {formError}
            </div>
          )}

          {formSuccess && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800"
            >
              {formSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || selectedIds.length === 0}
            className="h-12 w-full rounded-xl bg-indigo-600 px-4 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </form>
      </section>

      {/* (e) Today's sessions read-only */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Today&apos;s Sessions
        </h2>
        {todayLogs.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No sessions logged for today yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {todayLogs.map((log) => {
              const subj = subjectMap.get(log.subject_id);
              return (
                <li
                  key={log.id}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {subj?.name ?? 'Subject'}
                      </span>
                      {log.is_backdated && (
                        <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          back-dated
                        </span>
                      )}
                    </div>
                    {log.note && (
                      <p className="mt-0.5 text-xs text-slate-500">{log.note}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-sm font-bold text-slate-700">
                    {log.minutes} min
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* (f) Your proctor today + upcoming pause days + last 7 days */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Your Proctor Today
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            Streak: {proctorSummary.current_streak}d
          </span>
        </div>

        <p className="mt-2 text-sm text-slate-700">
          {proctorSummary.today_minutes > 0 ? (
            <>
              Studied{' '}
              <strong className="font-bold text-emerald-700">
                {proctorSummary.today_minutes} min
              </strong>{' '}
              today
            </>
          ) : (
            <span className="text-slate-500">Not yet today</span>
          )}
        </p>

        {/* Upcoming proctor pause days (read-only) */}
        {upcomingPauseDays.length > 0 && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
            ⏸️ Your proctor is on a break on{' '}
            <strong className="font-semibold text-slate-900">
              {upcomingPauseDays
                .map((p) => formatShortDate(p.pause_date))
                .join(', ')}
            </strong>
          </div>
        )}

        {proctorDates.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Proctor&apos;s Last 7 Days
            </h3>
            <div className="space-y-3">
              {proctorDates.map((dateStr) => (
                <div key={dateStr}>
                  <div className="text-xs font-semibold text-slate-600">
                    {formatShortDate(dateStr)}
                  </div>
                  <ul className="mt-1 space-y-1">
                    {proctorLogsByDate[dateStr].map((pLog) => (
                      <li
                        key={pLog.id}
                        className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-slate-800">
                            {pLog.subject_text}
                          </span>
                          {pLog.is_backdated && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-800">
                              back-dated
                            </span>
                          )}
                          {pLog.note && (
                            <span className="block text-slate-500">
                              {pLog.note}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 font-semibold text-slate-700">
                          {pLog.minutes}m
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* (g) Duo streak + earned badges */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">🤝 Duo Streak</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Current</div>
            <div className="mt-0.5 text-xl font-bold text-slate-900">
              {duoSummary.current_streak}{' '}
              <span className="text-sm font-normal text-slate-500">
                {duoSummary.current_streak === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Best</div>
            <div className="mt-0.5 text-xl font-bold text-slate-900">
              {duoSummary.best_streak}{' '}
              <span className="text-sm font-normal text-slate-500">
                {duoSummary.best_streak === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>
        </div>

        {earnedBadges.length > 0 && (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Earned Badges
            </div>
            <div className="flex flex-wrap gap-2">
              {earnedBadges.map((badge) => (
                <span
                  key={badge.days}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800"
                >
                  🏅 {badge.days}d · {formatShortDate(badge.earned_on)}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* (h) Goal card */}
      <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-sm">
        <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          🏆 Final Goal
        </div>
        <div className="mt-1 text-lg font-bold text-slate-900">
          {finalPrize || 'Final Reward'}
        </div>
        {finalPrizeCondition && (
          <p className="mt-1 text-sm text-slate-700">{finalPrizeCondition}</p>
        )}
      </section>
    </div>
  );
}