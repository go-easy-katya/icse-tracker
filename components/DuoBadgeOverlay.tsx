'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatShortDate } from '@/lib/date';
import type { DuoBadge } from '@/types/database';

interface DuoBadgeOverlayProps {
  badges: DuoBadge[];
  onBadgeMarkedSeen: (days: number) => void;
}

export default function DuoBadgeOverlay({
  badges,
  onBadgeMarkedSeen,
}: DuoBadgeOverlayProps) {
  const supabase = createClient();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Show the earliest unseen badge first
  const unseenBadges = [...badges]
    .filter((b) => !b.seen)
    .sort((a, b) => a.days - b.days);

  const currentBadge = unseenBadges[0];
  if (!currentBadge) return null;

  async function handleContinue() {
    if (!currentBadge) return;
    setSubmitting(true);
    setError(null);

    const { error: rpcError } = await supabase.rpc('mark_duo_badge_seen', {
      p_days: currentBadge.days,
    });

    if (rpcError) {
      setError(rpcError.message);
      setSubmitting(false);
      return;
    }

    onBadgeMarkedSeen(currentBadge.days);
    setSubmitting(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="duo-badge-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-3xl border border-indigo-200 bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-indigo-100 text-4xl">
          🏅
        </div>

        <div className="mt-4 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
          {currentBadge.days}-Day Milestone
        </div>

        <h2
          id="duo-badge-title"
          className="mt-2 text-2xl font-extrabold text-slate-900"
        >
          Duo streak: {currentBadge.days} days!
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          Both of you showed up together for {currentBadge.days} days! Earned on{' '}
          {formatShortDate(currentBadge.earned_on)}. Badges are permanent and
          never lost.
        </p>

        {unseenBadges.length > 1 && (
          <p className="mt-2 text-xs font-medium text-indigo-600">
            1 of {unseenBadges.length} new badges
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleContinue}
          disabled={submitting}
          className="mt-5 h-12 w-full rounded-xl bg-indigo-600 px-4 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-50"
        >
          {submitting ? 'Saving...' : 'Continue'}
        </button>
      </div>
    </div>
  );
}