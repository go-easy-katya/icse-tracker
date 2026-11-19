import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import FocusFlagsCard from '@/components/FocusFlagsCard';
import ProgressCharts from '@/components/ProgressCharts';
import type {
  Chapter,
  ChapterProgress,
  ConfidenceCheckin,
  DuoTimelineRow,
  NotificationItem,
  ProctorTimelineRow,
  Profile,
  StudentSummary,
  StudentTimelineRow,
  Subject,
} from '@/types/database';

export const instant = false;

export default async function ProgressPage() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, display_name')
    .eq('id', user.id)
    .single();

  if (profileError || !profileData) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {profileError?.message ?? 'Could not load user profile.'}
        </div>
      </main>
    );
  }

  const profile = profileData as Profile;

  // IMPORTANT LOADING ORDER:
  // Call student_summary() FIRST and wait for it so the database refreshes state
  // (creates missed days, expires old pending ones) BEFORE calling the three timelines.
  const studentRes = await supabase.rpc('student_summary');

  if (studentRes.error || !studentRes.data) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {studentRes.error?.message ?? 'Could not load student summary.'}
        </div>
      </main>
    );
  }

  const studentSummary = studentRes.data as StudentSummary;

  // Now call the three timelines and reference tables after student_summary() has completed
  const [
    studentTimelineRes,
    proctorTimelineRes,
    duoTimelineRes,
    subjectsRes,
    chaptersRes,
    progressRes,
    checkinsRes,
    notifRes,
  ] = await Promise.all([
    supabase.rpc('student_timeline'),
    supabase.rpc('proctor_timeline'),
    supabase.rpc('duo_timeline'),
    supabase
      .from('subjects')
      .select('*')
      .order('sort_order', { ascending: true }),
    supabase
      .from('chapters')
      .select('*')
      .order('sort_order', { ascending: true }),
    supabase.from('chapter_progress').select('*'),
    supabase
      .from('confidence_checkins')
      .select('*')
      .order('week_start', { ascending: true }),
    supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false }),
  ]);

  const notifications = (notifRes.data ?? []) as NotificationItem[];
  const subjects = (subjectsRes.data ?? []) as Subject[];
  const chapters = (chaptersRes.data ?? []) as Chapter[];
  const chapterProgress = (progressRes.data ?? []) as ChapterProgress[];
  const checkins = (checkinsRes.data ?? []) as ConfidenceCheckin[];

  // Report specific timeline errors clearly by role
  const timelineErrors: string[] = [];
  if (studentTimelineRes.error) {
    timelineErrors.push(
      `Student timeline failed: ${studentTimelineRes.error.message}`
    );
  }
  if (proctorTimelineRes.error) {
    timelineErrors.push(
      `Proctor timeline failed: ${proctorTimelineRes.error.message}`
    );
  }
  if (duoTimelineRes.error) {
    timelineErrors.push(`Duo timeline failed: ${duoTimelineRes.error.message}`);
  }

  const tableError =
    subjectsRes.error ||
    chaptersRes.error ||
    progressRes.error ||
    checkinsRes.error;

  const studentTimeline = (studentTimelineRes.data ??
    []) as StudentTimelineRow[];
  const proctorTimeline = (proctorTimelineRes.data ??
    []) as ProctorTimelineRow[];
  const duoTimeline = (duoTimelineRes.data ?? []) as DuoTimelineRow[];

  return (
    <div className="min-h-screen bg-[#060913]">
      <TopBar profile={profile} initialNotifications={notifications} />

      <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
        {timelineErrors.map((errText) => (
          <div
            key={errText}
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {errText}
          </div>
        ))}

        {tableError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {tableError.message}
          </div>
        )}

        {/* Focus areas card at the top of /progress */}
        <FocusFlagsCard
          role={profile.role}
          today={studentSummary.today}
          subjects={subjects}
          chapters={chapters}
          chapterProgress={chapterProgress}
          checkins={checkins}
        />

        {/* Charts & range selector */}
        <ProgressCharts
          today={studentSummary.today}
          studentTimeline={studentTimeline}
          proctorTimeline={proctorTimeline}
          duoTimeline={duoTimeline}
          subjects={subjects}
          chapters={chapters}
          chapterProgress={chapterProgress}
          checkins={checkins}
        />
      </div>
    </div>
  );
}