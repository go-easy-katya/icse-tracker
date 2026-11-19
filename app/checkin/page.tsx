import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import WeeklyCheckinView from '@/components/WeeklyCheckinView';
import type {
  ConfidenceCheckin,
  NotificationItem,
  Profile,
  StudentSummary,
  Subject,
} from '@/types/database';

export const instant = false;

export default async function CheckinPage() {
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

  const [studentRes, subjectsRes, checkinsRes, notifRes] = await Promise.all([
    supabase.rpc('student_summary'),
    supabase
      .from('subjects')
      .select('*')
      .order('sort_order', { ascending: true }),
    supabase
      .from('confidence_checkins')
      .select('*')
      .order('week_start', { ascending: false }),
    supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false }),
  ]);

  const loadError =
    studentRes.error ||
    subjectsRes.error ||
    checkinsRes.error ||
    notifRes.error;

  if (loadError || !studentRes.data) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError?.message ?? 'Could not load check-ins.'}
        </div>
      </main>
    );
  }

  const studentSummary = studentRes.data as StudentSummary;
  const subjects = (subjectsRes.data ?? []) as Subject[];
  const checkins = (checkinsRes.data ?? []) as ConfidenceCheckin[];
  const notifications = (notifRes.data ?? []) as NotificationItem[];

  return (
    <div className="min-h-screen bg-[#060913]">
      <TopBar profile={profile} initialNotifications={notifications} />
      <WeeklyCheckinView
        role={profile.role}
        userId={user.id}
        currentWeekMonday={studentSummary.today}
        subjects={subjects}
        initialCheckins={checkins}
      />
    </div>
  );
}