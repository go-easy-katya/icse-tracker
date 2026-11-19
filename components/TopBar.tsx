'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { formatIndiaTime } from '@/lib/date';
import SorcererAvatar, { ROLE_AVATARS } from '@/components/SorcererAvatar';
import type { NotificationItem, Profile } from '@/types/database';

interface TopBarProps {
  profile: Profile;
  initialNotifications: NotificationItem[];
}

export default function TopBar({
  profile,
  initialNotifications,
}: TopBarProps) {
  const pathname = usePathname();
  const supabase = createClient();

  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/subjects', label: 'Subjects' },
    { href: '/checkin', label: 'Check-in' },
    { href: '/progress', label: 'Progress' },
    { href: '/rewards', label: 'Rewards' },
  ];

  async function handleToggleBell() {
    const nextOpen = !open;
    setOpen(nextOpen);
    setNotifError(null);

    if (nextOpen && unreadCount > 0) {
      const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);

      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('recipient_id', profile.id)
        .in('id', unreadIds);

      if (error) {
        setNotifError(error.message);
        setNotifications(initialNotifications);
      }
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);

    try {
      await supabase.auth.signOut();
    } finally {
      window.location.href = '/login';
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#060913]/95 backdrop-blur-md">
      <div className="mx-auto max-w-lg px-4 pt-2.5 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          {/* Dedicated Portrait (Guts for Student, Chopper for Proctor) + Identity */}
          <div className="flex min-w-0 items-center gap-2.5">
            <SorcererAvatar avatarId={ROLE_AVATARS[profile.role]} size="md" />

            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
                Welcome back
              </div>
              <Link
                href="/"
                className="block truncate text-sm font-extrabold tracking-wide text-slate-50 hover:text-sky-300"
              >
                {profile.display_name}
              </Link>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span
                  className={
                    profile.role === 'proctor'
                      ? 'text-pink-400'
                      : 'text-red-400'
                  }
                >
                  {profile.role}
                </span>
                <span>·</span>
                <span>ICSE 2027</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={handleToggleBell}
                aria-label="Notifications"
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-[#0c1222] text-slate-300 transition hover:border-sky-500/50 hover:text-sky-300 active:scale-95"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="h-5 w-5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0"
                  />
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-sky-500 px-1 text-[11px] font-bold text-slate-950 shadow-[0_0_10px_rgba(56,189,248,0.6)]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {open && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setOpen(false)}
                  />
                  <div className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-700 bg-[#0c1222] p-3 shadow-2xl">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                        Cursed Transmissions
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                      >
                        Close
                      </button>
                    </div>

                    {notifError && (
                      <div className="mb-2 rounded-lg border border-red-500/40 bg-red-950/50 p-2 text-xs text-red-200">
                        {notifError}
                      </div>
                    )}

                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-400">
                        No transmissions yet.
                      </p>
                    ) : (
                      <ul className="max-h-72 space-y-2 overflow-y-auto">
                        {notifications.map((item) => (
                          <li
                            key={item.id}
                            className="rounded-xl border border-slate-800 bg-[#070b16] p-2.5 text-xs"
                          >
                            <p className="font-medium text-slate-200">
                              {item.message}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {formatIndiaTime(item.created_at)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Sign out */}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="h-11 shrink-0 whitespace-nowrap rounded-xl border border-slate-800 bg-[#0c1222] px-3 text-xs font-semibold text-slate-300 transition hover:border-red-500/50 hover:text-red-300 active:scale-95 disabled:opacity-50"
            >
              {signingOut ? 'Exiting...' : 'Sign out'}
            </button>
          </div>
        </div>

        {/* Navigation bar */}
        <nav aria-label="Main navigation" className="mt-2.5 grid grid-cols-5 gap-1">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex h-10 items-center justify-center rounded-xl border px-1 text-[11px] font-bold tracking-wide transition active:scale-95 ${
                  isActive
                    ? 'border-sky-400/70 bg-gradient-to-r from-blue-600 to-sky-500 text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                    : 'border-slate-800 bg-[#0c1222] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}