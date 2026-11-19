'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { formatIndiaTime } from '@/lib/date';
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

      // Optimistically mark read in UI while persisting to DB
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
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-lg px-4 pt-2.5 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <Link
              href="/"
              className="block truncate text-sm font-bold text-slate-900 hover:text-indigo-600"
            >
              ICSE 2027 Study Streak
            </Link>
            <div className="truncate text-xs text-slate-500">
              {profile.display_name} ·{' '}
              <span className="capitalize">{profile.role}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={handleToggleBell}
                aria-label="Notifications"
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 active:scale-95"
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
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-indigo-600 px-1 text-[11px] font-bold text-white">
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
                  <div className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-sm font-semibold text-slate-900">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
                      >
                        Close
                      </button>
                    </div>

                    {notifError && (
                      <div className="mb-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">
                        {notifError}
                      </div>
                    )}

                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-500">
                        No notifications yet.
                      </p>
                    ) : (
                      <ul className="max-h-72 space-y-2 overflow-y-auto">
                        {notifications.map((item) => (
                          <li
                            key={item.id}
                            className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs"
                          >
                            <p className="font-medium text-slate-800">
                              {item.message}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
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
              className="h-11 shrink-0 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-95 disabled:opacity-50"
            >
              {signingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>

        {/* Navigation bar */}
        <nav aria-label="Main navigation" className="mt-2 grid grid-cols-5 gap-1">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex h-11 items-center justify-center rounded-xl border px-1 text-[11px] font-semibold transition active:scale-95 ${
                  isActive
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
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