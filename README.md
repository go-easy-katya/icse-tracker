#  ICSE 2027 ·  Study Tracker

A Jujutsu Kaisen–inspired accountability, daily study streak, and syllabus mastery web application built for **ICSE Class X 2027** board exam preparation. Designed around a **Student–Proctor Binding Vow** model, the app pairs daily habit tracking with streak freezes, milestone rewards, confidence check-ins, and visual analytics.

---
## Why it was built

I was bored and i needed a way to track my brother's progress. The traditional method of calling your sibling and enquiring about their boards progress is much, much simpler. Of course, i couldn't help myself, i just had to overcomplicate this thing and produce this vibe-coded monstrosity instead of studying for MY finals 

---
##  Key Features

### 1. Dual-Role System (Student & Proctor)
* **Student View:**
  * **Hero Streak & Sorcerer Grade Progression:** Automatically ranks up from **Grade 4** to **Special Grade (Hollow Purple Domain Expansion)** as consecutive study days build.
  * **Cursed Energy Daily Gauge:** Visual 3-segment daily progress bar tracking distinct subjects studied (`3 subjects/day` secures the streak; `4 subjects/day` triggers **Black Flash** and unlocks a treat).
  * **Quick Session Logging:** Multi-subject selector with per-subject minute tracking, optional notes, and 1-day backdating (`Kolkata` timezone).
  * **Curtain Active Banner:** Alerts the student when a missed day is awaiting a proctor freeze decision.
* **Proctor View:**
  * **Curtain · Freeze Decisions:** Approve or decline student streak freezes within a 48-hour decision window.
  * **15-Second Quick Study Log:** Personal study logging (`30 min/day` minimum) to maintain the shared **Binding Vow Duo Streak**.
  * **Proctor Controls:** Manage monthly self-freezes, schedule up to 10 total pause days, and mark unlocked **Black Flash Treats** or **Milestone Rewards** as delivered.

### 2. Syllabus, Confidence & Analytics
* **Syllabus Coverage (`/subjects`):** Subject-by-subject chapter tracker with exam countdown badges. Students toggle chapter completion; proctors can add, rename, reorder, and delete chapters.
* **Weekly Confidence Check-in (`/checkin`):** 1–5 confidence ratings across every subject with weekly reflection notes and historical logs.
* **Cursed Energy Analytics (`/progress`):** Interactive `7d / 30d / 90d` Recharts visualizations for daily study minutes, subjects per day, student & duo streak history, syllabus coverage, and confidence trends, plus automated **Focus Areas** flags for upcoming exams with low coverage or confidence.
* **Rewards & The Final Prize (`/rewards`):** Tracks recurring streak milestone rewards (every 10 streak days) alongside the long-term **Final Prize** (`PS5`) and its exact ICSE 2027 board exam conditions.

---

## Theme & Aesthetics ("Midnight Curse")
* **Palette:** Deep obsidian slate (`#060913` / `#0c1222`) accented with **Cursed Cyan (`#38bdf8`)**, **Hollow Purple (`#a855f7`)**, **Sukuna Crimson (`#ef4444`)**, and **Curtain Gold (`#fbbf24`)**.
* **Typography:** `Cinzel` for fantasy display headers and rank badges, paired with `Plus Jakarta Sans` for crisp mobile readability.
* **Custom SVG Portraits:** Dedicated character badges for Student (**Guts**) and Proctor (**Tony Tony Chopper**).

---

## Tech Stack
* **Framework:** Next.js 16 (App Router, Turbopack) + React + TypeScript
* **Styling:** Tailwind CSS
* **Backend & Auth:** Supabase (PostgreSQL, Row-Level Security, PL/pgSQL RPCs, Email/Password Auth)
* **Charts:** Recharts
* **Deployment:** Vercel

---

## Database Rules & Configuration (`public.settings`)
All core streak and reward mechanics are driven dynamically from the `settings` table in Supabase:

| Setting Key | Value | Description |
| :--- | :--- | :--- |
| `program_start` | `2026-11-23` | Official start date for streak calculations |
| `timezone` | `Kolkata` | Day boundary timezone (`IST`) |
| `student_min_subjects` | `3` | Distinct subjects required per day for a student streak day |
| `treat_min_subjects` | `4` | Distinct subjects required in a day to unlock a Black Flash treat |
| `proctor_min_minutes` | `30` | Daily minutes required from the proctor for the Binding Vow duo streak |
| `freezes_per_month` | `3` | Student streak freezes available per calendar month |
| `proctor_freezes_per_month` | `3` | Self-applied proctor freezes per calendar month |
| `freeze_decision_hours` | `48` | Hours after a missed day for the proctor to approve/decline a freeze |
| `proctor_pause_limit` | `10` | Total proctor pause days allowed |
| `backdate_days` | `1` | Maximum days back a log can be added (`1` = yesterday only) |
| `reward_every_days` | `10` | Streak interval for unlocking milestone rewards |

---

## Local Setup

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/go-easy-katya/icse-tracker.git](https://github.com/go-easy-katya/icse-tracker.git)
   cd icse-tracker
