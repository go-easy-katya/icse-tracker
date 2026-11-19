import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import RewardsList from '@/components/RewardsList';
import type {
  NotificationItem,
  Profile,
  Reward,
  StudentSummary,
} from '@/types/database';

export const instant = false;

export default async function RewardsPage() {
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

  const [studentRes, rewardsRes, notifRes] = await Promise.all([
    supabase.rpc('student_summary'),
    supabase.from('rewards').select('*').order('slot', { ascending: true }),
    supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false }),
  ]);

  const loadError = studentRes.error || rewardsRes.error || notifRes.error;
  if (loadError || !studentRes.data) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError?.message ?? 'Could not load rewards.'}
        </div>
      </main>
    );
  }

  const studentSummary = studentRes.data as StudentSummary;
  const rewards = (rewardsRes.data ?? []) as Reward[];
  const notifications = (notifRes.data ?? []) as NotificationItem[];

  return (
    <div className="min-h-screen bg-[#060913]">
      <TopBar profile={profile} initialNotifications={notifications} />
      <RewardsList
        role={profile.role}
        today={studentSummary.today}
        initialRewards={rewards}
        finalPrize="A PS5!"
        finalPrizeCondition="Best of 5, greater than or equal to 90 percent, average of all subjects"
      />
    </div>
  );
}