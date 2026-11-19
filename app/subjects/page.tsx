import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import SubjectsAccordion from '@/components/SubjectsAccordion';
import type {
  Chapter,
  ChapterProgress,
  NotificationItem,
  Profile,
  StudentSummary,
  Subject,
} from '@/types/database';

export const instant = false;

export default async function SubjectsPage() {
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

  const [studentRes, subjectsRes, chaptersRes, progressRes, notifRes] =
    await Promise.all([
      supabase.rpc('student_summary'),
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
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

  const loadError =
    studentRes.error ||
    subjectsRes.error ||
    chaptersRes.error ||
    progressRes.error ||
    notifRes.error;

  if (loadError || !studentRes.data) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError?.message ?? 'Could not load subjects.'}
        </div>
      </main>
    );
  }

  const studentSummary = studentRes.data as StudentSummary;
  const subjects = (subjectsRes.data ?? []) as Subject[];
  const chapters = (chaptersRes.data ?? []) as Chapter[];
  const chapterProgress = (progressRes.data ?? []) as ChapterProgress[];
  const notifications = (notifRes.data ?? []) as NotificationItem[];

  return (
    <div className="min-h-screen bg-[#060913]">
      <TopBar profile={profile} initialNotifications={notifications} />
      <SubjectsAccordion
        role={profile.role}
         userId={user.id}
        today={studentSummary.today}
        subjects={subjects}
        initialChapters={chapters}
        initialProgress={chapterProgress}
      />
    </div>
  );
}