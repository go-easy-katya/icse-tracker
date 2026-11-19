import { daysBetween } from '@/lib/date';
import type {
  Chapter,
  ChapterProgress,
  ConfidenceCheckin,
  Subject,
} from '@/types/database';

// Easy-to-adjust thresholds for focus flags
export const CLOSE_EXAM_DAYS = 30;
export const LOW_CONFIDENCE_MAX = 2;
export const LOW_COVERAGE_PCT = 50;

export interface FocusFlag {
  subject: Subject;
  daysToExam: number;
  reasons: string[];
}

/**
 * Computes focus flags for subjects whose exam is close (0..CLOSE_EXAM_DAYS)
 * AND (latest confidence <= LOW_CONFIDENCE_MAX OR chapter coverage < LOW_COVERAGE_PCT).
 * Sorted by nearest exam first.
 */
export function computeFocusFlags(params: {
  today: string;
  subjects: Subject[];
  chapters: Chapter[];
  chapterProgress: ChapterProgress[];
  checkins: ConfidenceCheckin[];
}): FocusFlag[] {
  const { today, subjects, chapters, chapterProgress, checkins } = params;

  const coveredSet = new Set(chapterProgress.map((p) => p.chapter_id));

  // Find latest check-in rating per subject (by week_start, then created_at)
  const latestCheckinBySubject = new Map<string, ConfidenceCheckin>();
  for (const row of checkins) {
    const existing = latestCheckinBySubject.get(row.subject_id);
    if (!existing) {
      latestCheckinBySubject.set(row.subject_id, row);
    } else if (
      row.week_start > existing.week_start ||
      (row.week_start === existing.week_start &&
        row.created_at > existing.created_at)
    ) {
      latestCheckinBySubject.set(row.subject_id, row);
    }
  }

  const flags: FocusFlag[] = [];

  for (const subject of subjects) {
    if (!subject.exam_date) continue;

    const daysToExam = daysBetween(today, subject.exam_date);
    // Must be today or within CLOSE_EXAM_DAYS, and not yet passed
    if (daysToExam < 0 || daysToExam > CLOSE_EXAM_DAYS) continue;

    const reasons: string[] = [];

    // 1. Check latest confidence rating (if any check-in exists)
    const latestCheckin = latestCheckinBySubject.get(subject.id);
    if (latestCheckin && latestCheckin.rating <= LOW_CONFIDENCE_MAX) {
      reasons.push(`confidence ${latestCheckin.rating}/5`);
    }

    // 2. Check chapter coverage (ignore subjects with 0 chapters)
    const subjChapters = chapters.filter((c) => c.subject_id === subject.id);
    if (subjChapters.length > 0) {
      const coveredCount = subjChapters.filter((c) =>
        coveredSet.has(c.id)
      ).length;
      const coveragePct = Math.round(
        (coveredCount / subjChapters.length) * 100
      );
      if (coveragePct < LOW_COVERAGE_PCT) {
        reasons.push(`coverage ${coveragePct}%`);
      }
    }

    if (reasons.length > 0) {
      flags.push({
        subject,
        daysToExam,
        reasons,
      });
    }
  }

  // Sort by nearest exam first, then subject sort_order
  return flags.sort((a, b) => {
    if (a.daysToExam !== b.daysToExam) return a.daysToExam - b.daysToExam;
    return a.subject.sort_order - b.subject.sort_order;
  });
}