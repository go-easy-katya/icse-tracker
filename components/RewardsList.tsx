'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { formatShortDate } from '@/lib/date';
import type { Reward, Role } from '@/types/database';

interface RewardsListProps {
  role: Role;
  today: string;
  initialRewards: Reward[];
}

export default function RewardsList({
  role,
  today,
  initialRewards,
}: RewardsListProps) {
  const supabase = createClient();

  const [rewards, setRewards] = useState<Reward[]>(initialRewards);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function reloadRewards() {
    const { data, error } = await supabase
      .from('rewards')
      .select('*')
      .order('slot', { ascending: true });

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    if (data) {
      setRewards(data as Reward[]);
    }
  }

  function startEdit(reward: Reward) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(reward.id);
    setEditTitle(reward.title);
    setEditDescription(reward.description ?? '');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle('');
    setEditDescription('');
  }

  async function handleSaveEdit(e: React.FormEvent, rewardId: string) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setErrorMsg('Reward title cannot be empty.');
      return;
    }

    setBusyId(rewardId);
    // Proctor updates ONLY title and description
    const { error } = await supabase
      .from('rewards')
      .update({
        title: trimmedTitle,
        description: editDescription.trim() ? editDescription.trim() : null,
      })
      .eq('id', rewardId);

    if (error) {
      setErrorMsg(error.message);
      setBusyId(null);
      return;
    }

    setEditingId(null);
    setSuccessMsg('Reward updated.');
    await reloadRewards();
    setBusyId(null);
  }

  async function handleMarkDelivered(reward: Reward) {
    if (reward.status !== 'earned') return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(reward.id);

    const { error } = await supabase
      .from('rewards')
      .update({
        status: 'delivered',
        delivered_on: today,
      })
      .eq('id', reward.id)
      .eq('status', 'earned');

    if (error) {
      setErrorMsg(error.message);
      setBusyId(null);
      return;
    }

    setSuccessMsg(`Marked "${reward.title}" as delivered!`);
    await reloadRewards();
    setBusyId(null);
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Rewards</h1>
          <p className="text-xs text-slate-500">
            {role === 'proctor'
              ? 'Edit reward titles/descriptions and mark earned rewards delivered.'
              : 'Keep building your streak to unlock each milestone reward.'}
          </p>
        </div>
        <Link
          href="/"
          className="flex h-11 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          ← Back
        </Link>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800"
        >
          {successMsg}
        </div>
      )}

      {rewards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
          No reward slots configured yet.
        </div>
      ) : (
        <div className="space-y-3">
          {rewards.map((reward) => {
            const isEarned = reward.status === 'earned';
            const isDelivered = reward.status === 'delivered';
            const isEditing = editingId === reward.id;
            const isBusy = busyId === reward.id;

            return (
              <section
                key={reward.id}
                className={`rounded-2xl border p-5 shadow-sm transition ${
                  isEarned
                    ? 'border-emerald-300 bg-emerald-50/70'
                    : isDelivered
                      ? 'border-indigo-200 bg-white'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                      Slot {reward.slot}
                    </span>
                    {reward.streak_day !== null && (
                      <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                        {reward.streak_day}-day milestone
                      </span>
                    )}
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${
                      isEarned
                        ? 'bg-emerald-600 text-white'
                        : isDelivered
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {reward.status === 'planned' ? 'upcoming' : reward.status}
                  </span>
                </div>

                {isEditing && role === 'proctor' ? (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, reward.id)}
                    className="mt-3 space-y-3"
                  >
                    <div>
                      <label
                        htmlFor={`reward-title-${reward.id}`}
                        className="mb-1 block text-xs font-medium text-slate-600"
                      >
                        Title
                      </label>
                      <input
                        id={`reward-title-${reward.id}`}
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`reward-desc-${reward.id}`}
                        className="mb-1 block text-xs font-medium text-slate-600"
                      >
                        Description (optional)
                      </label>
                      <input
                        id={`reward-desc-${reward.id}`}
                        type="text"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="h-11 flex-1 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {isBusy ? 'Saving...' : 'Save changes'}
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        disabled={isBusy}
                        className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h2 className="mt-2.5 text-lg font-bold text-slate-900">
                      {reward.title}
                    </h2>
                    {reward.description && (
                      <p className="mt-1 text-sm text-slate-600">
                        {reward.description}
                      </p>
                    )}

                    {(reward.earned_on || reward.delivered_on) && (
                      <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-200/70 pt-2.5 text-xs text-slate-600">
                        {reward.earned_on && (
                          <span>
                            Earned on{' '}
                            <strong className="font-semibold text-slate-900">
                              {formatShortDate(reward.earned_on)}
                            </strong>
                          </span>
                        )}
                        {reward.delivered_on && (
                          <span>
                            Delivered on{' '}
                            <strong className="font-semibold text-slate-900">
                              {formatShortDate(reward.delivered_on)}
                            </strong>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Proctor-only controls */}
                    {role === 'proctor' && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(reward)}
                          disabled={isBusy}
                          className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Edit title / description
                        </button>

                        {isEarned && (
                          <button
                            type="button"
                            onClick={() => handleMarkDelivered(reward)}
                            disabled={isBusy}
                            className="h-11 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {isBusy ? 'Updating...' : 'Mark delivered'}
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}