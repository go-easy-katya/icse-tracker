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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unseenBadges = [...badges]
    .filter((b) => !b.seen)
    .sort((a, b) => a.days - b.days);

  const currentBadge = unseenBadges[0] ?? null;

  if (!currentBadge) {
    return null;
  }

  async function handleDismiss() {
    if (!currentBadge || busy) return;
    setBusy(true);
    setError(null);

    const { error: rpcError } = await supabase.rpc('mark_duo_badge_seen', {
      p_days: currentBadge.days,
    });

    if (rpcError) {
      setError(rpcError.message);
      setBusy(false);
      return;
    }

    onBadgeMarkedSeen(currentBadge.days);
    setBusy(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="duo-badge-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-3xl border-2 border-purple-400/70 bg-gradient-to-b from-purple-950/90 via-[#0c1222] to-[#060913] p-6 text-center shadow-[0_0_50px_rgba(168,85,247,0.45)]">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-purple-400/50 bg-purple-500/20 text-3xl shadow-[0_0_20px_rgba(168,85,247,0.5)]">
          📜
        </div>
        <div className="mt-3 text-[11px] font-black uppercase tracking-[0.22em] text-purple-300">
          Binding Vow Milestone
        </div>
        <h2
          id="duo-badge-title"
          className="mt-1 text-2xl font-black text-white"
        >
          {currentBadge.days}-Day Cursed Seal Unlocked!
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          You and your partner both hit your study goals for{' '}
          <strong className="font-bold text-purple-300">
            {currentBadge.days} straight days
          </strong>
          .
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Sealed on {formatShortDate(currentBadge.earned_on)}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={handleDismiss}
          className="mt-5 h-12 w-full rounded-xl bg-gradient-to-r from-purple-600 to-sky-500 px-4 text-sm font-black uppercase tracking-[0.18em] text-white shadow-[0_0_20px_rgba(168,85,247,0.4)] hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
        >
          {busy ? 'Sealing...' : 'Accept Seal'}
        </button>
      </div>
    </div>
  );
}