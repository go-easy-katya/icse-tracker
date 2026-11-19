export type Role = 'student' | 'proctor';

export interface Profile {
  id: string;
  role: Role;
  display_name: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  paper: string | null;
  exam_date: string | null;
  exam_time: string | null;
  duration_minutes: number | null;
  sort_order: number;
}

export interface Chapter {
  id: string;
  subject_id: string;
  name: string;
  sort_order: number;
  verified: boolean;
}

export interface ChapterProgress {
  chapter_id: string;
  covered_at: string;
}

export interface ConfidenceCheckin {
  id: string;
  week_start: string;
  subject_id: string;
  rating: number;
  created_by: string;
  note: string | null;
  created_at: string;
}

export interface StudentTimelineRow {
  t_day: string;
  t_status: 'counted' | 'open' | 'frozen' | 'pending' | 'broken' | string;
  t_streak: number;
  t_subjects: number;
  t_minutes: number;
}

export interface ProctorTimelineRow {
  t_day: string;
  t_status: 'counted' | 'paused' | 'frozen' | 'open' | 'broken' | string;
  t_streak: number;
  t_minutes: number;
}

export interface DuoTimelineRow {
  t_day: string;
  t_status: 'counted' | 'paused' | 'open' | 'neutral' | 'broken' | string;
  t_streak: number;
}

export interface StudentLog {
  id: string;
  log_date: string;
  subject_id: string;
  minutes: number;
  note: string | null;
  is_backdated: boolean;
  created_at: string;
}

export interface ProctorLog {
  id: string;
  log_date: string;
  subject_text: string;
  minutes: number;
  note: string | null;
  is_backdated: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  kind: string;
  message: string;
  created_at: string;
  read: boolean;
}

export interface PendingFreezeDecision {
  date: string;
  decide_by: string;
}

export interface StudentSummary {
  today: string;
  current_streak: number;
  best_streak: number;
  at_risk: boolean;
  pending: PendingFreezeDecision[];
  freezes_left: number;
  freezes_total: number;
  days_to_next_reward: number;
  today_subjects: number;
  today_minutes: number;
  counted_today: boolean;
  treat_unlocked_today: boolean;
}

export interface ProctorSummary {
  today: string;
  current_streak: number;
  best_streak: number;
  freezes_left: number;
  pause_days_used: number;
  pause_days_left: number;
  today_minutes: number;
  daily_minimum: number;
  counted_today: boolean;
  pending_freeze_decisions: number;
}

export interface DuoBadge {
  days: number;
  earned_on: string;
  seen: boolean;
}

export interface DuoSummary {
  current_streak: number;
  best_streak: number;
  badges: DuoBadge[];
}

export type RewardStatus = 'planned' | 'earned' | 'delivered';

export interface Reward {
  id: string;
  slot: number;
  title: string;
  description: string | null;
  status: RewardStatus;
  streak_day: number | null;
  earned_on: string | null;
  delivered_on: string | null;
}

export type TreatStatus = 'unlocked' | 'delivered';

export interface Treat {
  treat_date: string;
  status: TreatStatus;
  created_at: string;
  delivered_at: string | null;
}

export interface ProctorFreeze {
  freeze_date: string;
  created_at: string;
}

export interface ProctorPauseDay {
  pause_date: string;
  created_at: string;
}