'use client';

import type { Role } from '@/types/database';

export type AvatarId = 'guts' | 'chopper';

export const ROLE_AVATARS: Record<Role, AvatarId> = {
  student: 'guts',
  proctor: 'chopper',
};

interface SorcererAvatarProps {
  avatarId: AvatarId;
  size?: 'sm' | 'md' | 'lg';
}

export default function SorcererAvatar({
  avatarId,
  size = 'md',
}: SorcererAvatarProps) {
  const dims =
    size === 'sm'
      ? 'h-9 w-9'
      : size === 'lg'
      ? 'h-14 w-14'
      : 'h-11 w-11';

  const ringClass =
    avatarId === 'chopper'
      ? 'border-pink-400/80 shadow-[0_0_15px_rgba(244,114,182,0.45)]'
      : 'border-red-500/80 shadow-[0_0_15px_rgba(239,68,68,0.45)]';

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full border-2 bg-[#070b16] ${dims} ${ringClass}`}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
        aria-hidden="true"
      >
        {avatarId === 'guts' && (
          <>
            <defs>
              <radialGradient id="berserk-guts-bg" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#991b1b" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#060913" />
              </radialGradient>
            </defs>
            <rect width="64" height="64" fill="url(#berserk-guts-bg)" />

            {/* Spiky black hair with signature white stress-streak */}
            <path
              d="M16 31L13 18L21 21L24 11L31 19L37 10L41 19L49 16L47 31Z"
              fill="#0f172a"
            />
            <path d="M22 20L24 12L28 19Z" fill="#e2e8f0" />

            {/* Strong jawline & face */}
            <path
              d="M20 26H44V39C44 46 39 51 32 51C25 51 20 46 20 39V26Z"
              fill="#eab996"
            />

            {/* Pointed ears */}
            <path d="M18 31L20 29V37L18 35Z" fill="#d99b72" />
            <path d="M46 31L44 29V37L46 35Z" fill="#d99b72" />

            {/* Fierce brows & single open left eye + scarred closed right eye */}
            <path
              d="M22 30L29 32"
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M42 30L35 32"
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Left eye (screen right) */}
            <ellipse cx="38" cy="34" rx="2.6" ry="1.8" fill="#ffffff" />
            <circle cx="38" cy="34" r="1.3" fill="#0f172a" />
            {/* Right eye closed from battle */}
            <path
              d="M23 34.5L28.5 34.5"
              stroke="#451a03"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* Signature diagonal scar across bridge of nose */}
            <path
              d="M27 36.5L36 39.5"
              stroke="#b45309"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Determined smirk */}
            <path
              d="M28 45.5Q32 44.5 36.5 46"
              stroke="#451a03"
              strokeWidth="1.7"
              strokeLinecap="round"
            />

            {/* Black Swordsman / Berserker high jagged armor collar */}
            <path
              d="M12 52L20 46L32 52L44 46L52 52V64H12V52Z"
              fill="#111827"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <path
              d="M22 48L32 56L42 48"
              stroke="#ef4444"
              strokeWidth="1.5"
            />
          </>
        )}

        {avatarId === 'chopper' && (
          <>
            <defs>
              <radialGradient id="op-chopper-bg" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#db2777" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#060913" />
              </radialGradient>
            </defs>
            <rect width="64" height="64" fill="url(#op-chopper-bg)" />
            {/* Antlers */}
            <path
              d="M17 26L11 19M14 23L11 26M15 21L16 17"
              stroke="#78350f"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M47 26L53 19M50 23L53 26M49 21L48 17"
              stroke="#78350f"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Iconic Pink Plush Hat */}
            <path
              d="M19 25C19 15 24 10 32 10C40 10 45 15 45 25H19Z"
              fill="#f472b6"
            />
            {/* Hat Brim */}
            <ellipse cx="32" cy="26" rx="18" ry="4.5" fill="#ec4899" />
            {/* White Cross on Hat */}
            <rect x="30.2" y="13.5" width="3.6" height="9" rx="1" fill="#ffffff" />
            <rect x="27.5" y="16.2" width="9" height="3.6" rx="1" fill="#ffffff" />
            {/* Reindeer Head & Snout */}
            <ellipse cx="32" cy="39" rx="12.5" ry="11" fill="#d99b66" />
            <ellipse cx="32" cy="43" rx="6.5" ry="4.8" fill="#f3d2b3" />
            {/* Big Expressive Eyes */}
            <circle cx="26.5" cy="37" r="2.7" fill="#0f172a" />
            <circle cx="25.7" cy="36.2" r="0.9" fill="#ffffff" />
            <circle cx="37.5" cy="37" r="2.7" fill="#0f172a" />
            <circle cx="36.7" cy="36.2" r="0.9" fill="#ffffff" />
            {/* Blue Nose & Smile */}
            <ellipse cx="32" cy="40.5" rx="2.6" ry="1.8" fill="#2563eb" />
            <path
              d="M29.5 44.2Q32 46.5 34.5 44.2"
              stroke="#451a03"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Blue Backpack Straps / Collar */}
            <path
              d="M21 50C24 48 40 48 43 50L46 64H18L21 50Z"
              fill="#38bdf8"
            />
          </>
        )}
      </svg>
    </div>
  );
}