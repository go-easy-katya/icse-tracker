<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Safety & Boundaries (Strict)

- **Never read or modify `.env.local`.** Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` exist; never use a service role key.
- **Do not install new npm packages** (`npm install`, `npm i`, `yarn add`, `pnpm add`) without asking and getting explicit approval first.
- **Do not touch Supabase infrastructure** (no `supabase` CLI commands, migrations, SQL execution, or schema changes).
- **Minimal changes only:** Reuse existing code style, types (`types/database.ts`), and helpers (`lib/date.ts`). Do not rename or restructure working files from earlier parts.

## Architecture & Next.js 16.4.6 Rules

- **Stack:** Next.js 16.4.6 (`cacheComponents` enabled), App Router, TypeScript, Tailwind CSS, no `src/` folder. Session middleware is `proxy.ts`.
- **Server Pages:** Never use `export const dynamic`. Follow the exact pattern in `app/page.tsx` and `app/rewards/page.tsx` (`export const instant = false;` and `await connection()`).
- **Date & Time Maths:** Never decide "today" with `new Date()` or `Date.now()`. Always use `summary.today` from `student_summary()` or `proctor_summary()` (India time), and perform all day/week calculations on `'YYYY-MM-DD'` strings via UTC-safe helpers in `lib/date.ts`.
- **Database & Roles:** Use ONLY existing tables and columns defined in `types/database.ts` and the specification. Roles (`student` | `proctor`) come from `profiles`. Show database error messages in plain text.