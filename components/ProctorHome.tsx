'use client';

import { useEffect, useState } from 'react';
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
  ProctorFreeze,
  ProctorLog,
  ProctorPauseDay,
  ProctorSummary,
  StudentLog,
  StudentSummary,
  Subject,
  Treat,
} from '@/types/database';

interface ProctorHomeProps {
  initialProctorSummary: ProctorSummary;
  initialStudentSummary: StudentSummary;
  initialDuoSummary: DuoSummary;
  subjects: Subject[];
  chapters: Chapter[];
  chapterProgress: ChapterProgress[];
  checkins: ConfidenceCheckin[];
  checkinDoneThisWeek: boolean;
  initialProctorLogs7d: ProctorLog[];
  initialStudentLogs7d: StudentLog[];
  initialTreats: Treat[];
  initialMonthFreezes: ProctorFreeze[];
  initialUpcomingPauseDays: ProctorPauseDay[];
}

const LAST_SUBJECT_KEY = 'proctor_last_subject_text';

export default function ProctorHome({
  initialProctorSummary,
  initialStudentSummary,
  initialDuoSummary,
  subjects,
  chapters,
  chapterProgress,
  checkins,
  checkinDoneThisWeek,
  initialProctorLogs7d,
  initialStudentLogs7d,
  initialTreats,
  initialMonthFreezes,
  initialUpcomingPauseDays,
}: ProctorHomeProps) {
  const supabase = createClient();

  const [proctorSummary, setProctorSummary] = useState<ProctorSummary>(
    initialProctorSummary
  );
  const [studentSummary, setStudentSummary] = useState<StudentSummary>(
    initialStudentSummary
  );
  const [duoSummary, setDuoSummary] = useState<DuoSummary>(initialDuoSummary);
  const [proctorLogs7d, setProctorLogs7d] =
    useState<ProctorLog[]>(initialProctorLogs7d);
  const [studentLogs7d, setStudentLogs7d] =
    useState<StudentLog[]>(initialStudentLogs7d);
  const [treats, setTreats] = useState<Treat[]>(initialTreats);
  const [monthFreezes, setMonthFreezes] =
    useState<ProctorFreeze[]>(initialMonthFreezes);
  const [upcomingPauseDays, setUpcomingPauseDays] = useState<ProctorPauseDay[]>(
    initialUpcomingPauseDays
  );

  // Quick log form (< 15 seconds)
  const [subjectText, setSubjectText] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [note, setNote] = useState('');
  const [isYesterday, setIsYesterday] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Freeze decision state
  const [decidingDate, setDecidingDate] = useState<string | null>(null);
  const [confirmDeclineDate, setConfirmDeclineDate] = useState<string | null>(
    null
  );
  const [decisionMessage, setDecisionMessage] = useState<string | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  // Treats state
  const [deliveringTreatDate, setDeliveringTreatDate] = useState<string | null>(
    null
  );
  const [treatError, setTreatError] = useState<string | null>(null);

  // My freezes state
  const [applyingFreeze, setApplyingFreeze] = useState<
    'today' | 'yesterday' | null
  >(null);
  const [freezeError, setFreezeError] = useState<string | null>(null);
  const [freezeSuccess, setFreezeSuccess] = useState<string | null>(null);

  // Pause days state
  const [newPauseDate, setNewPauseDate] = useState(initialProctorSummary.today);
  const [pauseBusy, setPauseBusy] = useState(false);
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [pauseSuccess, setPauseSuccess] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_SUBJECT_KEY);
      if (saved) setSubjectText(saved);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const subjectMap = new Map<string, Subject>(
    subjects.map((s) => [s.id, s] as const)
  );

  const proctorRank = getSorcererRank(proctorSummary.current_streak);
  const studentRank = getSorcererRank(studentSummary.current_streak);

  const coveredSet = new Set(chapterProgress.map((p) => p.chapter_id));
  const coverageBySubject = subjects.map((subj) => {
    const subjChapters = chapters.filter((c) => c.subject_id === subj.id);
    const total = subjChapters.length;
    const covered = subjChapters.filter((c) => coveredSet.has(c.id)).length;
    const pct = total > 0 ? Math.round((covered / total) * 100) : null;
    return { subject: subj, total, covered, pct };
  });

  function handleBadgeMarkedSeen(days: number) {
    setDuoSummary((prev) => ({
      ...prev,
      badges: (prev.badges ?? []).map((b) =>
        b.days === days ? { ...b, seen: true } : b
      ),
    }));
  }

  async function reloadDashboardData() {
    const [pRes, sRes, dRes] = await Promise.all([
      supabase.rpc('proctor_summary'),
      supabase.rpc('student_summary'),
      supabase.rpc('duo_summary'),
    ]);

    if (pRes.error) {
      setFormError(pRes.error.message);
      return;
    }

    const freshProctor = pRes.data as ProctorSummary;
    const freshStudent = (sRes.data as StudentSummary | null) ?? studentSummary;
    setProctorSummary(freshProctor);
    if (sRes.data) setStudentSummary(freshStudent);
    if (dRes.data) setDuoSummary(dRes.data as DuoSummary);

    const sevenDaysAgo = subtractDays(freshProctor.today, 6);
    const monthPrefix = freshProctor.today.slice(0, 7);
    const monthStart = `${monthPrefix}-01`;

    const [pLogsRes, sLogsRes, treatsRes, freezesRes, pauseRes] =
      await Promise.all([
        supabase
          .from('proctor_logs')
          .select('*')
          .gte('log_date', sevenDaysAgo)
          .order('log_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('student_logs')
          .select('*')
          .gte('log_date', sevenDaysAgo)
          .order('log_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('treats')
          .select('*')
          .order('treat_date', { ascending: false }),
        supabase
          .from('proctor_freezes')
          .select('*')
          .gte('freeze_date', monthStart)
          .lte('freeze_date', freshProctor.today)
          .order('freeze_date', { ascending: false }),
        supabase
          .from('proctor_pause_days')
          .select('*')
          .gte('pause_date', freshProctor.today)
          .order('pause_date', { ascending: true }),
      ]);

    if (pLogsRes.data) setProctorLogs7d(pLogsRes.data as ProctorLog[]);
    if (sLogsRes.data) setStudentLogs7d(sLogsRes.data as StudentLog[]);
    if (treatsRes.data) setTreats(treatsRes.data as Treat[]);
    if (freezesRes.data) setMonthFreezes(freezesRes.data as ProctorFreeze[]);
    if (pauseRes.data)
      setUpcomingPauseDays(pauseRes.data as ProctorPauseDay[]);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const trimmedSubject = subjectText.trim();
    if (!trimmedSubject) {
      setFormError('Enter a subject or topic.');
      return;
    }

    const mins = Number(minutes);
    if (!Number.isFinite(mins) || mins <= 0) {
      setFormError('Enter valid minutes.');
      return;
    }

    const payload: {
      subject_text: string;
      minutes: number;
      note: string | null;
      log_date?: string;
    } = {
      subject_text: trimmedSubject,
      minutes: Math.round(mins),
      note: note.trim() ? note.trim() : null,
    };

    if (isYesterday) {
      payload.log_date = getYesterday(proctorSummary.today);
    }

    setSaving(true);
    const { error } = await supabase.from('proctor_logs').insert(payload);

    if (error) {
      setFormError(error.message);
      setSaving(false);
      return;
    }

    try {
      window.localStorage.setItem(LAST_SUBJECT_KEY, trimmedSubject);
    } catch {
      // Ignore storage access errors
    }

    setNote('');
    setIsYesterday(false);
    setFormSuccess('Session logged!');

    await reloadDashboardData();
    setSaving(false);
  }

  async function handleFreezeDecision(dateStr: string, approve: boolean) {
    setDecidingDate(dateStr);
    setDecisionError(null);
    setDecisionMessage(null);
    setConfirmDeclineDate(null);

    const { data, error } = await supabase.rpc('decide_freeze', {
      p_date: dateStr,
      p_approve: approve,
    });

    if (error) {
      setDecisionError(error.message);
      setDecidingDate(null);
      return;
    }

    if (typeof data === 'string' && data.trim()) {
      setDecisionMessage(data);
    } else {
      setDecisionMessage(
        approve
          ? `Freeze approved for ${formatShortDate(dateStr)}.`
          : `Freeze declined for ${formatShortDate(dateStr)}.`
      );
    }

    await reloadDashboardData();
    setDecidingDate(null);
  }

  async function handleMarkTreatDelivered(treatDate: string) {
    setDeliveringTreatDate(treatDate);
    setTreatError(null);

    const { error } = await supabase
      .from('treats')
      .update({ status: 'delivered' })
      .eq('treat_date', treatDate);

    if (error) {
      setTreatError(error.message);
      setDeliveringTreatDate(null);
      return;
    }

    await reloadDashboardData();
    setDeliveringTreatDate(null);
  }

  async function handleUseProctorFreeze(which: 'today' | 'yesterday') {
    setApplyingFreeze(which);
    setFreezeError(null);
    setFreezeSuccess(null);

    const targetDate =
      which === 'today'
        ? proctorSummary.today
        : getYesterday(proctorSummary.today);

    const { error } = await supabase
      .from('proctor_freezes')
      .insert({ freeze_date: targetDate });

    if (error) {
      setFreezeError(error.message);
      setApplyingFreeze(null);
      return;
    }

    setFreezeSuccess(`Freeze applied for ${formatShortDate(targetDate)}.`);
    await reloadDashboardData();
    setApplyingFreeze(null);
  }

  async function handleAddPauseDay(e: React.FormEvent) {
    e.preventDefault();
    setPauseError(null);
    setPauseSuccess(null);

    if (!newPauseDate) {
      setPauseError('Select a pause date.');
      return;
    }

    setPauseBusy(true);
    const { error } = await supabase
      .from('proctor_pause_days')
      .insert({ pause_date: newPauseDate });

    if (error) {
      setPauseError(error.message);
      setPauseBusy(false);
      return;
    }

    setPauseSuccess(`Added pause day for ${formatShortDate(newPauseDate)}.`);
    await reloadDashboardData();
    setPauseBusy(false);
  }

  async function handleRemovePauseDay(pauseDate: string) {
    setPauseError(null);
    setPauseSuccess(null);
    setPauseBusy(true);

    const { error } = await supabase
      .from('proctor_pause_days')
      .delete()
      .eq('pause_date', pauseDate);

    if (error) {
      setPauseError(error.message);
      setPauseBusy(false);
      return;
    }

    setPauseSuccess(`Removed pause day ${formatShortDate(pauseDate)}.`);
    await reloadDashboardData();
    setPauseBusy(false);
  }

  const studentLogsByDate = studentLogs7d.reduce<Record<string, StudentLog[]>>(
    (acc, log) => {
      if (!acc[log.log_date]) acc[log.log_date] = [];
      acc[log.log_date].push(log);
      return acc;
    },
    {}
  );
  const studentDates = Object.keys(studentLogsByDate).sort((a, b) =>
    b.localeCompare(a)
  );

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

  const pendingDecisions = studentSummary.pending ?? [];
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

      {/* Curtain / Barrier Freeze Decisions Card */}
      <section
        className={`rounded-2xl border p-5 shadow-lg ${
          pendingDecisions.length > 0
            ? 'border-amber-400/70 bg-gradient-to-br from-amber-950/60 via-[#0c1222] to-[#080d1a] shadow-[0_0_25px_rgba(251,191,36,0.2)]'
            : 'border-slate-800 bg-[#0c1222]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
            ⛩️ Curtain · Freeze Decisions
          </h2>
          <span className="rounded-lg border border-sky-500/30 bg-sky-950/50 px-2.5 py-1 text-xs font-bold text-sky-300">
            Student freezes: {studentSummary.freezes_left} /{' '}
            {studentSummary.freezes_total}
          </span>
        </div>

        {decisionMessage && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-sm font-medium text-emerald-200"
          >
            {decisionMessage}
          </div>
        )}

        {decisionError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-500/40 bg-red-950/60 px-3.5 py-2.5 text-sm text-red-200"
          >
            {decisionError}
          </div>
        )}

        {pendingDecisions.length === 0 ? (
          <p className="mt-2.5 text-sm text-slate-400">
            No pending freeze decisions right now.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {pendingDecisions.map((item) => {
              const isBusy = decidingDate === item.date;
              const isConfirmingDecline = confirmDeclineDate === item.date;

              return (
                <li
                  key={item.date}
                  className="rounded-xl border border-amber-400/50 bg-amber-950/40 p-3.5"
                >
                  <div className="text-sm font-bold text-amber-100">
                    Missed day: {formatShortDate(item.date)}
                  </div>
                  <div className="mt-0.5 text-xs text-amber-300">
                    Decide by {formatIndiaTime(item.decide_by)} (IST)
                  </div>

                  {isConfirmingDecline ? (
                    <div className="mt-3 rounded-xl border border-red-500/50 bg-[#080d1a] p-3">
                      <p className="text-xs font-semibold text-red-300">
                        Declining resets the student&apos;s streak to 0. Are you
                        sure?
                      </p>
                      <div className="mt-2.5 flex gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleFreezeDecision(item.date, false)}
                          className="h-11 flex-1 rounded-xl bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
                        >
                          {isBusy ? 'Declining...' : 'Confirm decline'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeclineDate(null)}
                          className="h-11 rounded-xl border border-slate-700 bg-[#0c1222] px-3 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleFreezeDecision(item.date, true)}
                        className="h-11 flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-3 text-xs font-black uppercase tracking-wider text-slate-950 shadow-[0_0_15px_rgba(56,189,248,0.35)] hover:brightness-110 disabled:opacity-50"
                      >
                        {isBusy ? 'Saving...' : 'Approve freeze'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeclineDate(item.date)}
                        className="h-11 flex-1 rounded-xl border border-red-500/40 bg-red-950/40 px-3 text-xs font-bold text-red-300 hover:bg-red-900/50 disabled:opacity-50"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Focus areas card */}
      <FocusFlagsCard
        role="proctor"
        today={proctorSummary.today}
        subjects={subjects}
        chapters={chapters}
        chapterProgress={chapterProgress}
        checkins={checkins}
      />

      {/* (a) Quick log form under 15 seconds */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-purple-400">
          Quick Study Log
        </h2>
        <form onSubmit={handleSave} className="mt-3 space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label
                htmlFor="proctor-subject"
                className="mb-1 block text-xs font-medium text-slate-400"
              >
                Subject / Topic
              </label>
              <input
                id="proctor-subject"
                type="text"
                required
                value={subjectText}
                onChange={(e) => {
                  setSubjectText(e.target.value);
                  setFormSuccess(null);
                }}
                placeholder="e.g. Pathology"
                className="h-12 w-full rounded-xl border border-slate-800 bg-[#080d1a] px-3.5 text-base text-slate-100 placeholder:text-slate-500 focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-400/20"
              />
            </div>

            <div>
              <label
                htmlFor="proctor-minutes"
                className="mb-1 block text-xs font-medium text-slate-400"
              >
                Minutes
              </label>
              <input
                id="proctor-minutes"
                type="number"
                inputMode="numeric"
                min={1}
                max={600}
                required
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-800 bg-[#080d1a] px-3 text-base font-bold text-purple-300 focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-400/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="proctor-note"
              className="mb-1 block text-xs font-medium text-slate-400"
            >
              Note (optional)
            </label>
            <input
              id="proctor-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note"
              className="h-11 w-full rounded-xl border border-slate-800 bg-[#080d1a] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-400/20"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-[#080d1a] px-3.5 py-2">
            <div>
              <span className="text-sm font-medium text-slate-200">
                Yesterday
              </span>
              <span className="ml-2 text-xs text-slate-400">
                ({formatShortDate(getYesterday(proctorSummary.today))})
              </span>
            </div>
            <input
              type="checkbox"
              checked={isYesterday}
              onChange={(e) => setIsYesterday(e.target.checked)}
              className="h-5 w-5 rounded border-slate-700 bg-[#0c1222] text-purple-500 focus:ring-purple-400"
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
            disabled={saving}
            className="h-12 w-full rounded-xl bg-gradient-to-r from-purple-600 to-indigo-500 px-4 text-sm font-black uppercase tracking-[0.2em] text-white shadow-[0_0_20px_rgba(168,85,247,0.35)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Session'}
          </button>
        </form>
      </section>

      {/* (b) Your streak card + Sorcerer Grade */}
      <section className="rounded-2xl border border-purple-500/35 bg-gradient-to-b from-purple-950/40 to-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-purple-300">
            Your Sorcerer Streak
          </h2>
          <span className="rounded-full border border-purple-400/50 bg-purple-500/20 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-purple-200">
            ⚡ {proctorRank.grade}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-800 bg-[#080d1a] p-3">
            <div className="text-xs text-slate-400">Current streak</div>
            <div className="mt-0.5 text-2xl font-black text-white">
              {proctorSummary.current_streak}{' '}
              <span className="text-xs font-semibold text-slate-400">
                {proctorSummary.current_streak === 1 ? 'day' : 'days'} · best{' '}
                {proctorSummary.best_streak}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#080d1a] p-3">
            <div className="text-xs text-slate-400">Today vs minimum</div>
            <div className="mt-0.5 text-2xl font-black text-purple-300">
              {proctorSummary.today_minutes}
              <span className="text-sm font-normal text-slate-400">
                /{proctorSummary.daily_minimum}m
              </span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-lg border border-sky-500/30 bg-sky-950/50 px-2.5 py-1.5 text-sky-300">
            ❄️ {proctorSummary.freezes_left} freezes left
          </span>
          <span className="rounded-lg border border-slate-700 bg-[#080d1a] px-2.5 py-1.5 text-slate-300">
            ⏸️ {proctorSummary.pause_days_left} pause days left
          </span>
        </div>
      </section>

      {/* Exam Countdown card */}
      <ExamCountdownCard subjects={subjects} today={proctorSummary.today} />

      {/* Student Weekly Check-in status & Subject Coverage overview */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
            🧭 Student Check-in & Syllabus
          </h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              checkinDoneThisWeek
                ? 'border border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                : 'border border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            {checkinDoneThisWeek ? 'Done this week' : 'Pending'}
          </span>
        </div>

        <div className="mt-3 space-y-2">
          {coverageBySubject.map(({ subject, total, covered, pct }) => (
            <div
              key={subject.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#080d1a] px-3 py-2 text-xs"
            >
              <span className="truncate font-semibold text-slate-200">
                {subject.name}
              </span>
              {pct === null ? (
                <span className="shrink-0 text-slate-500">no chapters yet</span>
              ) : (
                <div className="flex shrink-0 items-center gap-2">
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-sky-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-bold text-sky-300">
                    {covered}/{total} ({pct}%)
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link
            href="/subjects"
            className="flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-[#080d1a] px-3 text-xs font-bold text-sky-400 transition hover:border-sky-400/50"
          >
            Manage chapters →
          </Link>
          <Link
            href="/checkin"
            className="flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-[#080d1a] px-3 text-xs font-bold text-sky-400 transition hover:border-sky-400/50"
          >
            View check-ins →
          </Link>
        </div>
      </section>

      {/* My Freezes Card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
            ❄️ My Freezes
          </h2>
          <span className="rounded-lg border border-sky-500/30 bg-sky-950/50 px-2.5 py-1 text-xs font-bold text-sky-300">
            {proctorSummary.freezes_left} left this month
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={applyingFreeze !== null}
            onClick={() => handleUseProctorFreeze('yesterday')}
            className="min-h-[44px] rounded-xl border border-slate-700 bg-[#080d1a] px-3 py-2 text-xs font-bold text-slate-200 hover:border-sky-400/50 disabled:opacity-50"
          >
            {applyingFreeze === 'yesterday'
              ? 'Applying...'
              : `Freeze yesterday (${formatShortDate(
                  getYesterday(proctorSummary.today)
                )})`}
          </button>
          <button
            type="button"
            disabled={applyingFreeze !== null}
            onClick={() => handleUseProctorFreeze('today')}
            className="min-h-[44px] rounded-xl border border-slate-700 bg-[#080d1a] px-3 py-2 text-xs font-bold text-slate-200 hover:border-sky-400/50 disabled:opacity-50"
          >
            {applyingFreeze === 'today'
              ? 'Applying...'
              : `Freeze today (${formatShortDate(proctorSummary.today)})`}
          </button>
        </div>

        {freezeError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-500/40 bg-red-950/60 px-3.5 py-2 text-xs text-red-200"
          >
            {freezeError}
          </div>
        )}

        {freezeSuccess && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2 text-xs font-medium text-emerald-200"
          >
            {freezeSuccess}
          </div>
        )}

        <div className="mt-3 border-t border-slate-800 pt-3">
          <div className="text-xs font-semibold text-slate-400">
            Used this month
          </div>
          {monthFreezes.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              No freezes used this month.
            </p>
          ) : (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {monthFreezes.map((f) => (
                <span
                  key={f.freeze_date}
                  className="rounded-lg border border-slate-700 bg-[#080d1a] px-2.5 py-1 text-xs font-semibold text-sky-300"
                >
                  {formatShortDate(f.freeze_date)}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Pause Days Card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-300">
            ⏸️ Pause Days
          </h2>
          <span className="rounded-lg border border-slate-700 bg-[#080d1a] px-2.5 py-1 text-xs font-semibold text-slate-300">
            {proctorSummary.pause_days_used} used /{' '}
            {proctorSummary.pause_days_left} left
          </span>
        </div>

        <form onSubmit={handleAddPauseDay} className="mt-3 flex gap-2">
          <input
            type="date"
            min={proctorSummary.today}
            value={newPauseDate}
            onChange={(e) => setNewPauseDate(e.target.value)}
            aria-label="Pause date"
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-800 bg-[#080d1a] px-3 text-sm text-slate-100 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
          />
          <button
            type="submit"
            disabled={pauseBusy}
            className="h-11 shrink-0 rounded-xl bg-sky-500 px-4 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-sky-400 disabled:opacity-50"
          >
            Add pause
          </button>
        </form>

        {pauseError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-500/40 bg-red-950/60 px-3.5 py-2 text-xs text-red-200"
          >
            {pauseError}
          </div>
        )}

        {pauseSuccess && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2 text-xs font-medium text-emerald-200"
          >
            {pauseSuccess}
          </div>
        )}

        <div className="mt-3 border-t border-slate-800 pt-3">
          <div className="text-xs font-semibold text-slate-400">
            Upcoming pause days
          </div>
          {upcomingPauseDays.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              No upcoming pause days scheduled.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {upcomingPauseDays.map((p) => (
                <li
                  key={p.pause_date}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#080d1a] px-3 py-2"
                >
                  <span className="text-sm font-semibold text-slate-200">
                    {formatShortDate(p.pause_date)}
                  </span>
                  <button
                    type="button"
                    disabled={pauseBusy}
                    onClick={() => handleRemovePauseDay(p.pause_date)}
                    className="h-9 rounded-lg border border-red-500/40 bg-red-950/40 px-3 text-xs font-bold text-red-300 hover:bg-red-900/50 disabled:opacity-50"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Treats Card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">
          ⚡ Black Flash Treats
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Unlocked when the student hits 3 subjects in a day. Order manually and
          mark delivered here.
        </p>

        {treatError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-500/40 bg-red-950/60 px-3.5 py-2 text-xs text-red-200"
          >
            {treatError}
          </div>
        )}

        {treats.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">No treats unlocked yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-800">
            {treats.map((treat) => {
              const isUnlocked = treat.status === 'unlocked';
              const isDelivering = deliveringTreatDate === treat.treat_date;

              return (
                <li
                  key={treat.treat_date}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-100">
                      {formatShortDate(treat.treat_date)}
                    </div>
                    <span
                      className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold capitalize ${
                        isUnlocked
                          ? 'border border-red-500/40 bg-red-950/60 text-red-300'
                          : 'border border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                      }`}
                    >
                      {treat.status}
                    </span>
                  </div>

                  {isUnlocked && (
                    <button
                      type="button"
                      disabled={isDelivering}
                      onClick={() => handleMarkTreatDelivered(treat.treat_date)}
                      className="h-11 rounded-xl bg-emerald-500 px-3.5 text-xs font-black uppercase tracking-wider text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:bg-emerald-400 disabled:opacity-50"
                    >
                      {isDelivering ? 'Updating...' : 'Mark delivered'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* (c) Student today + last 7 days */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
            Student Today
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {studentSummary.at_risk && (
              <span className="rounded-full border border-amber-400/50 bg-amber-950/60 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                At risk
              </span>
            )}
            <span className="rounded-full border border-sky-400/40 bg-sky-950/60 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              {studentRank.grade} · {studentSummary.current_streak}d
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-800 bg-[#080d1a] p-3">
            <div className="text-xs text-slate-400">Subjects today</div>
            <div className="mt-0.5 text-xl font-black text-white">
              {studentSummary.today_subjects}{' '}
              <span className="text-sm font-normal text-slate-400">/ 3</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080d1a] p-3">
            <div className="text-xs text-slate-400">Minutes today</div>
            <div className="mt-0.5 text-xl font-black text-sky-400">
              {studentSummary.today_minutes}{' '}
              <span className="text-sm font-normal text-slate-400">min</span>
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-slate-800 pt-3">
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
            Student&apos;s Last 7 Days
          </h3>
          {studentDates.length === 0 ? (
            <p className="text-sm text-slate-400">
              No student sessions in the last 7 days.
            </p>
          ) : (
            <div className="space-y-3">
              {studentDates.map((dateStr) => (
                <div key={dateStr}>
                  <div className="text-xs font-semibold text-slate-400">
                    {formatShortDate(dateStr)}
                  </div>
                  <ul className="mt-1 space-y-1">
                    {studentLogsByDate[dateStr].map((sLog) => {
                      const subj = subjectMap.get(sLog.subject_id);
                      return (
                        <li
                          key={sLog.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#080d1a] px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-slate-200">
                              {subj?.name ?? 'Subject'}
                            </span>
                            {sLog.is_backdated && (
                              <span className="ml-1.5 rounded border border-amber-500/40 bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                back-dated
                              </span>
                            )}
                            {sLog.note && (
                              <span className="block text-slate-400">
                                {sLog.note}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 font-bold text-sky-400">
                            {sLog.minutes}m
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* (d) Binding Vow — Duo Streak + Cursed Seals */}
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
                You and your student · best {duoSummary.best_streak}
              </span>
            </div>
          </div>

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

      {/* (f) Your recent sessions, last 7 days, read-only */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
          Your Recent Sessions (Last 7 Days)
        </h2>
        {proctorDates.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">
            No sessions logged in the last 7 days.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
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
                        <span className="font-bold text-slate-200">
                          {pLog.subject_text}
                        </span>
                        {pLog.is_backdated && (
                          <span className="ml-1.5 rounded border border-amber-500/40 bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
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
        )}
      </section>
    </div>
  );
}