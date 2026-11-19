'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatShortDate } from '@/lib/date';
import type { Reward, Role } from '@/types/database';

interface RewardsListProps {
  role: Role;
  today: string;
  initialRewards: Reward[];
  finalPrize: string;
  finalPrizeCondition: string;
}

export default function RewardsList({
  role,
  today,
  initialRewards,
  finalPrize,
  finalPrizeCondition,
}: RewardsListProps) {
  const supabase = createClient();
  const [rewards, setRewards] = useState<Reward[]>(initialRewards);
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleMarkDelivered(slot: number) {
    if (role !== 'proctor' || busySlot !== null) return;
    setBusySlot(slot);
    setError(null);
    setSuccess(null);

    const { error: updError } = await supabase
      .from('rewards')
      .update({
        status: 'delivered',
        delivered_on: today,
      })
      .eq('slot', slot);

    if (updError) {
      setError(updError.message);
      setBusySlot(null);
      return;
    }

    setRewards((prev) =>
      prev.map((r) =>
        r.slot === slot
          ? { ...r, status: 'delivered', delivered_on: today }
          : r
      )
    );
    setSuccess('Reward marked as delivered!');
    setBusySlot(null);
  }

  function startEditTitle(reward: Reward) {
    setEditingSlot(reward.slot);
    setEditTitle(reward.title);
    setError(null);
    setSuccess(null);
  }

  async function handleSaveTitle(slot: number) {
    if (role !== 'proctor' || busySlot !== null) return;
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setError('Reward title cannot be empty.');
      return;
    }

    setBusySlot(slot);
    setError(null);

    const { error: updError } = await supabase
      .from('rewards')
      .update({ title: trimmed })
      .eq('slot', slot);

    if (updError) {
      setError(updError.message);
      setBusySlot(null);
      return;
    }

    setRewards((prev) =>
      prev.map((r) => (r.slot === slot ? { ...r, title: trimmed } : r))
    );
    setEditingSlot(null);
    setSuccess('Reward updated.');
    setBusySlot(null);
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
      {/* The Final Prize — Hollow Purple Domain Card */}
      <section className="rounded-2xl border border-purple-500/45 bg-gradient-to-br from-purple-950/60 via-[#0c1222] to-[#080d1a] p-5 shadow-[0_0_30px_rgba(168,85,247,0.2)]">
        <div className="text-[11px] font-black uppercase tracking-[0.22em] text-purple-300">
          🏆 The Final Prize
        </div>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-white">
          {finalPrize || 'Final Reward'}
        </h1>
        {finalPrizeCondition && (
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            {finalPrizeCondition}
          </p>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-3 text-sm text-red-200"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-4 py-3 text-sm font-medium text-emerald-200"
        >
          {success}
        </div>
      )}

      {/* 8 Milestone Rewards */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
          🎁 Milestone Rewards (Every 7 Streak Days)
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {role === 'student'
            ? 'Every 7-day streak milestone unlocks the next reward in order.'
            : 'Edit upcoming titles or mark earned rewards delivered.'}
        </p>

        {rewards.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">
            No milestone rewards configured yet.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {rewards.map((reward) => {
              const targetDays = reward.slot * 7;
              const isDelivered = reward.status === 'delivered';
              const isEarned = reward.status === 'earned';
              const isPlanned = reward.status === 'planned';
              const isEditing = editingSlot === reward.slot;
              const isBusy = busySlot === reward.slot;

              return (
                <li
                  key={reward.slot}
                  className={`rounded-xl border p-4 transition ${
                    isDelivered
                      ? 'border-emerald-500/40 bg-emerald-950/30'
                      : isEarned
                      ? 'border-amber-400/50 bg-amber-950/30 shadow-[0_0_15px_rgba(251,191,36,0.12)]'
                      : 'border-slate-800 bg-[#080d1a]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-sky-500/30 bg-sky-950/60 px-2 py-0.5 text-[11px] font-extrabold text-sky-300">
                          #{reward.slot} · {targetDays}d streak
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                            isDelivered
                              ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                              : isEarned
                              ? 'border border-amber-400/40 bg-amber-500/20 text-amber-300'
                              : 'border border-slate-700 bg-slate-800 text-slate-300'
                          }`}
                        >
                          {reward.status}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="h-11 flex-1 rounded-xl border border-sky-400 bg-[#0c1222] px-3 text-sm text-slate-100 focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSaveTitle(reward.slot)}
                              className="h-11 flex-1 rounded-xl bg-sky-500 px-3 text-xs font-black uppercase text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSlot(null)}
                              className="h-11 rounded-xl border border-slate-700 bg-[#0c1222] px-3 text-xs font-semibold text-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1.5 text-base font-extrabold text-slate-100">
                          {reward.title}
                        </div>
                      )}

                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-400">
                        {reward.earned_on && (
                          <span>
                            Earned: {formatShortDate(reward.earned_on)}
                          </span>
                        )}
                        {reward.delivered_on && (
                          <span className="font-semibold text-emerald-300">
                            Delivered: {formatShortDate(reward.delivered_on)}
                          </span>
                        )}
                      </div>
                    </div>

                    {role === 'proctor' && !isEditing && (
                      <div className="flex shrink-0 flex-col gap-1.5">
                        {isEarned && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleMarkDelivered(reward.slot)}
                            className="h-11 rounded-xl bg-emerald-500 px-3 text-xs font-black uppercase tracking-wider text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:bg-emerald-400 disabled:opacity-50"
                          >
                            {isBusy ? 'Saving...' : 'Mark delivered'}
                          </button>
                        )}
                        {isPlanned && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEditTitle(reward)}
                            className="h-10 rounded-xl border border-slate-700 bg-[#0c1222] px-3 text-xs font-semibold text-sky-400 hover:border-sky-400/50"
                          >
                            Edit title
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}