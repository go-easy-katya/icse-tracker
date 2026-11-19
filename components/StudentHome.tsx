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
import { getSorcererRank } from '@/lib/sorcererRank';
import SorcererAvatar, { ROLE_AVATARS } from '@/components/SorcererAvatar';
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

  // Sorcerer Grade Rank
  const rank = getSorcererRank(studentSummary.current_streak);

  // Today's unique subjects & Cursed Energy state
  const todaySubjectIds = Array.from(
    new Set(todayLogs.map((log) => log.subject_id))
  );
  const todaySubjectNames = todaySubjectIds
    .map((id) => subjectMap.get(id)?.name)
    .filter((name): name is string => Boolean(name));

  const isBlackFlash =
    studentSummary.treat_unlocked_today ||
    Boolean(todayTreat) ||
    studentSummary.today_subjects >= 4;
  const isStreakSecured = studentSummary.today_subjects >= 3;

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
      `Cursed energy channeled — ${rowsToInsert.length} ${
        rowsToInsert.length === 1 ? 'session' : 'sessions'
      } saved!`
    );

    await reloadDashboardData();
    setSaving(false);
  }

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

      {/* (a) Hero Streak + Live Sorcerer Grade Rank */}
      <section
        className={`relative overflow-hidden rounded-2xl border p-6 text-center shadow-xl transition ${
          rank.isSpecialGrade
            ? 'border-purple-500/50 bg-gradient-to-b from-purple-950/60 via-[#0c1222] to-[#080d1a] shadow-[0_0_35px_rgba(168,85,247,0.22)]'
            : 'border-sky-500/40 bg-gradient-to-b from-blue-950/50 via-[#0c1222] to-[#080d1a] shadow-[0_0_35px_rgba(2,132,199,0.18)]'
        }`}
      >
        <div
          className={`text-[11px] font-bold uppercase tracking-[0.25em] ${
            rank.isSpecialGrade ? 'text-purple-300' : 'text-sky-400'
          }`}
        >
          Day Streak
        </div>

        <div
          className={`mt-1 text-6xl font-black tracking-tight ${
            rank.isSpecialGrade
              ? 'text-white drop-shadow-[0_0_18px_rgba(168,85,247,0.65)]'
              : 'text-white drop-shadow-[0_0_18px_rgba(56,189,248,0.6)]'
          }`}
        >
          {studentSummary.current_streak}
        </div>

        {/* Sorcerer Grade Badge */}
        <div className="mt-2.5 flex items-center justify-center">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-black uppercase tracking-[0.18em] ${
              rank.isSpecialGrade
                ? 'border-purple-400/60 bg-purple-500/20 text-purple-200 shadow-[0_0_15px_rgba(168,85,247,0.35)]'
                : 'border-sky-400/50 bg-sky-500/15 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.25)]'
            }`}
          >
            <span>⚡</span>
            <span>{rank.grade}</span>
          </span>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
          <span>
            Next reward in{' '}
            <strong
              className={
                rank.isSpecialGrade ? 'text-purple-300' : 'text-sky-400'
              }
            >
              {studentSummary.days_to_next_reward}{' '}
              {studentSummary.days_to_next_reward === 1 ? 'day' : 'days'}
            </strong>
          </span>
          <span className="text-slate-600">·</span>
          <span>
            Best <strong className="text-slate-100">{studentSummary.best_streak}</strong>
          </span>
          {rank.nextGradeLabel && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">{rank.nextGradeLabel}</span>
            </>
          )}
        </div>
      </section>

      {/* (b) Curtain / Barrier Active — At Risk Amber-Gold Banner */}
      {studentSummary.at_risk && (
        <section
          role="status"
          className="rounded-2xl border-2 border-amber-400/70 bg-gradient-to-r from-amber-950/70 to-[#140e06] p-4 text-amber-100 shadow-[0_0_25px_rgba(251,191,36,0.2)]"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-lg leading-none">⛩️</span>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">
                Curtain Active · Streak At Risk
              </div>
              <h2 className="mt-0.5 text-sm font-bold text-amber-100">
                Waiting for your proctor&apos;s freeze decision
              </h2>
              {studentSummary.pending && studentSummary.pending.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-amber-200">
                  {studentSummary.pending.map((item) => (
                    <li
                      key={item.date}
                      className="rounded-lg border border-amber-400/30 bg-amber-900/30 px-2.5 py-1.5"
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

      {/* (c) Today — Cursed Energy Charge Gauge + Black Flash Treat */}
      <section
        className={`rounded-2xl border p-5 shadow-lg transition ${
          isBlackFlash
            ? 'border-red-500/70 bg-gradient-to-br from-red-950/50 via-[#0c1222] to-amber-950/30 shadow-[0_0_28px_rgba(239,68,68,0.25)]'
            : 'border-slate-800 bg-[#0c1222]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-400">
            Today · Cursed Energy
          </span>

          {isBlackFlash ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-red-400/60 bg-red-500/20 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-red-200 shadow-[0_0_12px_rgba(239,68,68,0.4)]">
                ⚡ Black Flash · Treat Unlocked!
              </span>
              {todayTreat && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                    todayTreat.status === 'delivered'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {todayTreat.status}
                </span>
              )}
            </div>
          ) : isStreakSecured ? (
            <span className="rounded-full border border-sky-400/50 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              Streak Secured
            </span>
          ) : (
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
              Charging
            </span>
          )}
        </div>

        {/* 3-Segment Cursed Energy Bar */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((step) => {
            const filled = studentSummary.today_subjects >= step;
            const isThird = step === 3;
            return (
              <div
                key={step}
                className={`h-2.5 rounded-full transition-all ${
                  filled
                    ? isThird || isBlackFlash
                      ? 'bg-gradient-to-r from-red-500 to-amber-400 shadow-[0_0_12px_rgba(239,68,68,0.7)]'
                      : 'bg-gradient-to-r from-blue-500 to-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.6)]'
                    : 'bg-slate-800'
                }`}
              />
            );
          })}
        </div>

        {/* Today's logged subjects list */}
        {todaySubjectNames.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {todaySubjectNames.map((name) => (
              <span
                key={name}
                className="rounded-lg border border-sky-500/30 bg-sky-950/50 px-2.5 py-1 text-xs font-bold text-sky-200"
              >
                {name}
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 flex items-baseline justify-between gap-2 text-sm">
          <div className="font-bold text-slate-100">
            {studentSummary.today_subjects} of 3 required (4 = Black Flash) ·{' '}
            <span className="text-sky-400">
              {studentSummary.today_minutes} min
            </span>
          </div>
          <div className="text-xs text-slate-400">
            ❄️ {studentSummary.freezes_left}/{studentSummary.freezes_total}{' '}
            freezes
          </div>
        </div>

        {!isBlackFlash && studentSummary.today_subjects === 3 && (
          <p className="mt-1.5 text-xs text-amber-300/90">
            Streak secured! One more subject today triggers Black Flash and unlocks a treat. You
            are close.
          </p>
        )}
      </section>

      {/* (d) Study log form */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
          Channel Cursed Energy · Log Study
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Tap one or more subjects you studied
        </p>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {subjects.map((subject) => {
              const isSelected = subject.id in selectedSubjects;
              return (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => toggleSubject(subject.id)}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-bold transition active:scale-95 ${
                    isSelected
                      ? 'border-sky-400 bg-gradient-to-r from-blue-600 to-sky-500 text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.4)]'
                      : 'border-slate-800 bg-[#080d1a] text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {subject.name}
                </button>
              );
            })}
          </div>

          {selectedIds.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#080d1a] p-3">
              {selectedIds.map((subjectId) => {
                const subj = subjectMap.get(subjectId);
                return (
                  <div
                    key={subjectId}
                    className="flex items-center justify-between gap-3"
                  >
                    <label
                      htmlFor={`mins-${subjectId}`}
                      className="text-sm font-semibold text-slate-200"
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
                        className="h-11 w-24 rounded-xl border border-slate-700 bg-[#0c1222] px-3 text-right text-base font-bold text-sky-300 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                      />
                      <span className="text-xs font-medium text-slate-400">
                        min
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <label
              htmlFor="student-note"
              className="mb-1 block text-xs font-medium text-slate-400"
            >
              Note (optional)
            </label>
            <input
              id="student-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Quadratic equations past paper"
              className="h-11 w-full rounded-xl border border-slate-800 bg-[#080d1a] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-[#080d1a] px-3.5 py-2">
            <div>
              <span className="text-sm font-medium text-slate-200">
                This is for yesterday
              </span>
              <span className="block text-xs text-slate-400">
                {formatShortDate(getYesterday(studentSummary.today))}
              </span>
            </div>
            <input
              type="checkbox"
              checked={isYesterday}
              onChange={(e) => setIsYesterday(e.target.checked)}
              className="h-5 w-5 rounded border-slate-700 bg-[#0c1222] text-sky-500 focus:ring-sky-400"
            />
          </label>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-950/60 px-3.5 py-2.5 text-sm text-red-200"
            >
              {formError}
            </div>
          )}

          {formSuccess && (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-sm font-medium text-emerald-200"
            >
              {formSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || selectedIds.length === 0}
            className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-4 text-sm font-black uppercase tracking-[0.2em] text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.4)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? 'Channeling...' : 'Log Study'}
          </button>
        </form>
      </section>

      {/* Exam Countdown card */}
      <ExamCountdownCard subjects={subjects} today={studentSummary.today} />

      {/* Weekly Check-in & Syllabus Coverage compact cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <section className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0c1222] p-4 shadow-lg">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                🧭 Weekly Check-in
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  checkinDoneThisWeek
                    ? 'border border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                    : 'border border-sky-500/40 bg-sky-950/60 text-sky-300'
                }`}
              >
                {checkinDoneThisWeek ? 'Done' : 'Ready'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              {checkinDoneThisWeek
                ? 'Your confidence ratings for this week are saved.'
                : 'Rate how confident you feel in each subject.'}
            </p>
          </div>
          <Link
            href="/checkin"
            className="mt-3 flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-[#080d1a] px-3 text-xs font-bold text-sky-400 transition hover:border-sky-400/50 hover:text-sky-300"
          >
            {checkinDoneThisWeek ? 'View check-in →' : 'Start check-in →'}
          </Link>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0c1222] p-4 shadow-lg">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                📚 Syllabus
              </h2>
              <span className="text-xs font-extrabold text-sky-400">
                {totalChapters > 0 ? `${coveragePercent}%` : '—'}
              </span>
            </div>
            {totalChapters > 0 ? (
              <>
                <p className="mt-1.5 text-xs text-slate-400">
                  {coveredChapters} of {totalChapters} chapters covered
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-sky-400 transition-all"
                    style={{ width: `${coveragePercent}%` }}
                  />
                </div>
              </>
            ) : (
              <p className="mt-1.5 text-xs text-slate-400">
                No chapters added yet.
              </p>
            )}
          </div>
          <Link
            href="/subjects"
            className="mt-3 flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-[#080d1a] px-3 text-xs font-bold text-sky-400 transition hover:border-sky-400/50 hover:text-sky-300"
          >
            Open subjects →
          </Link>
        </section>
      </div>

      {/* (h) The Final Prize — Hollow Purple Domain Card */}
      <section className="rounded-2xl border border-purple-500/40 bg-gradient-to-br from-purple-950/60 via-[#0c1222] to-[#080d1a] p-5 shadow-[0_0_28px_rgba(168,85,247,0.18)]">
        <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-purple-300">
          🏆 The Final Prize
        </div>
        <div className="mt-1 text-2xl font-black tracking-tight text-white">
          {finalPrize || 'Final Reward'}
        </div>
        {finalPrizeCondition && (
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            {finalPrizeCondition}
          </p>
        )}
      </section>

      {/* Rewards summary card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
            🎁 Milestone Rewards
          </h2>
          <Link
            href="/rewards"
            className="flex h-10 items-center rounded-xl border border-slate-700 bg-[#080d1a] px-3 text-xs font-bold text-sky-400 hover:border-sky-400/50"
          >
            View all →
          </Link>
        </div>

        {nextUpcomingReward ? (
          <div className="mt-3 rounded-xl border border-slate-800 bg-[#080d1a] p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Next milestone
            </div>
            <div className="mt-0.5 text-sm font-bold text-slate-100">
              {nextUpcomingReward.title}
            </div>
            <div className="mt-1 text-xs font-semibold text-sky-400">
              {studentSummary.days_to_next_reward}{' '}
              {studentSummary.days_to_next_reward === 1 ? 'day' : 'days'} to go
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-300">
            All milestone rewards unlocked! Check the rewards page for details.
          </p>
        )}
      </section>

      {/* (g) Binding Vow — Duo Streak + Cursed Seals */}
      <section className="rounded-2xl border border-purple-500/35 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-purple-400">
              Binding Vow · Duo Streak
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-black text-white">
                {duoSummary.current_streak}{' '}
                {duoSummary.current_streak === 1 ? 'DAY' : 'DAYS'}
              </span>
              <span className="text-xs text-slate-400">
                You and your proctor · best {duoSummary.best_streak}
              </span>
            </div>
          </div>

          {/* Linked Student (Guts) & Proctor (Chopper) Portraits */}
          <div className="flex items-center -space-x-2">
            <SorcererAvatar avatarId={ROLE_AVATARS.student} size="sm" />
            <SorcererAvatar avatarId={ROLE_AVATARS.proctor} size="sm" />
          </div>
        </div>

        {earnedBadges.length > 0 && (
          <div className="mt-4 border-t border-slate-800 pt-3">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Cursed Talismans & Seals
            </div>
            <div className="flex flex-wrap gap-2">
              {earnedBadges.map((badge) => (
                <span
                  key={badge.days}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/40 bg-purple-950/50 px-3 py-1 text-xs font-bold text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.2)]"
                >
                  <span>📜</span>
                  <span>
                    {badge.days}d · {formatShortDate(badge.earned_on)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* (e) Today's sessions read-only */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
          Today&apos;s Sessions
        </h2>
        {todayLogs.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">
            No sessions logged for today yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-800">
            {todayLogs.map((log) => {
              const subj = subjectMap.get(log.subject_id);
              return (
                <li
                  key={log.id}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-100">
                        {subj?.name ?? 'Subject'}
                      </span>
                      {log.is_backdated && (
                        <span className="rounded-md border border-amber-500/40 bg-amber-950/60 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300">
                          back-dated
                        </span>
                      )}
                    </div>
                    {log.note && (
                      <p className="mt-0.5 text-xs text-slate-400">{log.note}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-sky-400">
                    {log.minutes} min
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* (f) Your proctor today + upcoming pause days + last 7 days */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-purple-400">
            Your Proctor Today
          </h2>
          <span className="rounded-full border border-purple-500/40 bg-purple-950/60 px-2.5 py-0.5 text-xs font-bold text-purple-200">
            Streak: {proctorSummary.current_streak}d
          </span>
        </div>

        <p className="mt-2 text-sm text-slate-200">
          {proctorSummary.today_minutes > 0 ? (
            <>
              Studied{' '}
              <strong className="font-bold text-emerald-400">
                {proctorSummary.today_minutes} min
              </strong>{' '}
              today
            </>
          ) : (
            <span className="text-slate-400">Not yet today</span>
          )}
        </p>

        {upcomingPauseDays.length > 0 && (
          <div className="mt-3 rounded-xl border border-slate-700 bg-[#080d1a] px-3 py-2.5 text-xs text-slate-300">
            ⏸️ Your proctor is on a break on{' '}
            <strong className="font-semibold text-sky-300">
              {upcomingPauseDays
                .map((p) => formatShortDate(p.pause_date))
                .join(', ')}
            </strong>
          </div>
        )}

        {proctorDates.length > 0 && (
          <div className="mt-4 border-t border-slate-800 pt-3">
            <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
              Proctor&apos;s Last 7 Days
            </h3>
            <div className="space-y-3">
              {proctorDates.map((dateStr) => (
                <div key={dateStr}>
                  <div className="text-xs font-semibold text-slate-400">
                    {formatShortDate(dateStr)}
                  </div>
                  <ul className="mt-1 space-y-1">
                    {proctorLogsByDate[dateStr].map((pLog) => (
                      <li
                        key={pLog.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#080d1a] px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-200">
                            {pLog.subject_text}
                          </span>
                          {pLog.is_backdated && (
                            <span className="ml-1.5 rounded border border-amber-500/40 bg-amber-950/60 px-1 py-0.5 text-[10px] font-semibold text-amber-300">
                              back-dated
                            </span>
                          )}
                          {pLog.note && (
                            <span className="block text-slate-400">
                              {pLog.note}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 font-bold text-purple-300">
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
    </div>
  );
}