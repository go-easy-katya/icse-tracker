import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { mondayOf, subtractDays } from '@/lib/date';
import TopBar from '@/components/TopBar';
import StudentHome from '@/components/StudentHome';
import ProctorHome from '@/components/ProctorHome';
import type {
  Chapter,
  ChapterProgress,
  ConfidenceCheckin,
  DuoSummary,
  NotificationItem,
  ProctorFreeze,
  ProctorLog,
  ProctorPauseDay,
  ProctorSummary,
  Profile,
  Reward,
  StudentLog,
  StudentSummary,
  Subject,
  Treat,
} from '@/types/database';

export const instant = false;

export default async function HomePage() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Load user's profile and role
  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, display_name')
    .eq('id', user.id)
    .single();

  if (profileError || !profileData) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl border border-red-500/40 bg-red-950/50 p-4 text-sm text-red-200">
          {profileError?.message ?? 'Could not load user profile.'}
        </div>
      </main>
    );
  }

  const profile = profileData as Profile;

  // Call RPC functions for authoritative dates, streaks, and statuses
  const [studentRes, proctorRes, duoRes, subjectsRes, notifRes] =
    await Promise.all([
      supabase.rpc('student_summary'),
      supabase.rpc('proctor_summary'),
      supabase.rpc('duo_summary'),
      supabase
        .from('subjects')
        .select('*')
        .order('sort_order', { ascending: true }),
      supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

  const rpcError =
    studentRes.error ||
    proctorRes.error ||
    duoRes.error ||
    subjectsRes.error ||
    notifRes.error;

  if (rpcError) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl border border-red-500/40 bg-red-950/50 p-4 text-sm text-red-200">
          {rpcError.message}
        </div>
      </main>
    );
  }

  if (!studentRes.data || !proctorRes.data || !duoRes.data) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl border border-red-500/40 bg-red-950/50 p-4 text-sm text-red-200">
          Could not load summaries.
        </div>
      </main>
    );
  }

  const studentSummary = studentRes.data as StudentSummary;
  const proctorSummary = proctorRes.data as ProctorSummary;
  const duoSummary = duoRes.data as DuoSummary;
  const subjects = (subjectsRes.data ?? []) as Subject[];
  const notifications = (notifRes.data ?? []) as NotificationItem[];

  // Compute 7-day window and current week Monday strictly from database's `today`
  const sevenDaysAgo = subtractDays(studentSummary.today, 6);
  const currentWeekMonday = mondayOf(studentSummary.today);

  // Load syllabus coverage and confidence check-ins (shared across both home views)
  const [chaptersRes, progressRes, checkinsRes] = await Promise.all([
    supabase
      .from('chapters')
      .select('*')
      .order('sort_order', { ascending: true }),
    supabase.from('chapter_progress').select('*'),
    supabase
      .from('confidence_checkins')
      .select('*')
      .order('week_start', { ascending: false }),
  ]);

  const chapters = (chaptersRes.data ?? []) as Chapter[];
  const chapterProgress = (progressRes.data ?? []) as ChapterProgress[];
  const checkins = (checkinsRes.data ?? []) as ConfidenceCheckin[];
  const checkinDoneThisWeek = checkins.some(
    (c) => c.week_start === currentWeekMonday
  );

  if (profile.role === 'student') {
    const [
      todayLogsRes,
      proctorLogs7dRes,
      settingsRes,
      rewardsRes,
      todayTreatRes,
      pauseDaysRes,
    ] = await Promise.all([
      supabase
        .from('student_logs')
        .select('*')
        .eq('log_date', studentSummary.today)
        .order('created_at', { ascending: false }),
      supabase
        .from('proctor_logs')
        .select('*')
        .gte('log_date', sevenDaysAgo)
        .order('log_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('settings')
        .select('key, value')
        .in('key', ['final_prize', 'final_prize_condition']),
      supabase.from('rewards').select('*').order('slot', { ascending: true }),
      supabase
        .from('treats')
        .select('*')
        .eq('treat_date', studentSummary.today)
        .maybeSingle(),
      supabase
        .from('proctor_pause_days')
        .select('*')
        .gte('pause_date', studentSummary.today)
        .order('pause_date', { ascending: true }),
    ]);

    const settingsMap = new Map(
      (settingsRes.data ?? []).map((row) => [row.key, row.value])
    );

    return (
      <div className="min-h-screen bg-[#060913] text-slate-100">
        <TopBar profile={profile} initialNotifications={notifications} />
        <StudentHome
          initialStudentSummary={studentSummary}
          initialProctorSummary={proctorSummary}
          initialDuoSummary={duoSummary}
          subjects={subjects}
          chapters={chapters}
          chapterProgress={chapterProgress}
          checkins={checkins}
          checkinDoneThisWeek={checkinDoneThisWeek}
          initialTodayLogs={(todayLogsRes.data ?? []) as StudentLog[]}
          initialProctorLogs7d={(proctorLogs7dRes.data ?? []) as ProctorLog[]}
          initialRewards={(rewardsRes.data ?? []) as Reward[]}
          initialTodayTreat={(todayTreatRes.data as Treat | null) ?? null}
          initialUpcomingPauseDays={
            (pauseDaysRes.data ?? []) as ProctorPauseDay[]
          }
          finalPrize={settingsMap.get('final_prize') ?? ''}
          finalPrizeCondition={settingsMap.get('final_prize_condition') ?? ''}
        />
      </div>
    );
  }

  // Proctor role: month boundaries come strictly from database `today` ('YYYY-MM-DD')
  const monthPrefix = proctorSummary.today.slice(0, 7);
  const monthStart = `${monthPrefix}-01`;

  const [
    proctorLogs7dRes,
    studentLogs7dRes,
    treatsRes,
    freezesRes,
    pauseDaysRes,
  ] = await Promise.all([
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
      .lte('freeze_date', proctorSummary.today)
      .order('freeze_date', { ascending: false }),
    supabase
      .from('proctor_pause_days')
      .select('*')
      .gte('pause_date', proctorSummary.today)
      .order('pause_date', { ascending: true }),
  ]);

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      <TopBar profile={profile} initialNotifications={notifications} />
      <ProctorHome
        initialProctorSummary={proctorSummary}
        initialStudentSummary={studentSummary}
        initialDuoSummary={duoSummary}
        subjects={subjects}
        chapters={chapters}
        chapterProgress={chapterProgress}
        checkins={checkins}
        checkinDoneThisWeek={checkinDoneThisWeek}
        initialProctorLogs7d={(proctorLogs7dRes.data ?? []) as ProctorLog[]}
        initialStudentLogs7d={(studentLogs7dRes.data ?? []) as StudentLog[]}
        initialTreats={(treatsRes.data ?? []) as Treat[]}
        initialMonthFreezes={(freezesRes.data ?? []) as ProctorFreeze[]}
        initialUpcomingPauseDays={
          (pauseDaysRes.data ?? []) as ProctorPauseDay[]
        }
      />
    </div>
  );
}