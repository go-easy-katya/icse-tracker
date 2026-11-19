'use client';

import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { chartColors } from '@/lib/chartColors';
import { formatShortDate, subtractDays } from '@/lib/date';
import type {
  Chapter,
  ChapterProgress,
  ConfidenceCheckin,
  StudentLog,
  Subject,
} from '@/types/database';

interface StreakDayPoint {
  date: string;
  student_streak: number;
  duo_streak: number;
  status: 'studied' | 'frozen' | 'pending' | 'broken' | 'none';
}

interface ProgressChartsProps {
  today: string;
  subjects: Subject[];
  logs90d?: StudentLog[];
  studentLogs?: StudentLog[];
  logs?: StudentLog[];
  chapters?: Chapter[];
  chapterProgress?: ChapterProgress[];
  checkins?: ConfidenceCheckin[];
  streakHistory?: StreakDayPoint[];
  studentTimeline?: any[];
  proctorTimeline?: any[];
  duoTimeline?: any[];
}

export default function ProgressCharts({
  today,
  subjects = [],
  logs90d,
  studentLogs,
  logs,
  chapters = [],
  chapterProgress = [],
  checkins = [],
  streakHistory = [],
}: ProgressChartsProps) {
  const safeLogs = logs90d ?? studentLogs ?? logs ?? [];

  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id ?? ''
  );

  // Build continuous date array for the selected window ending at DB `today`
  const dateWindow: string[] = [];
  for (let i = rangeDays - 1; i >= 0; i--) {
    dateWindow.push(subtractDays(today, i));
  }

  // Group student logs by date
  const logsByDate = safeLogs.reduce<Record<string, StudentLog[]>>(
    (acc, log) => {
      if (!acc[log.log_date]) acc[log.log_date] = [];
      acc[log.log_date].push(log);
      return acc;
    },
    {}
  );

  // 1. Minutes per day & 2. Subjects per day
  const dailyStudyData = dateWindow.map((dateStr) => {
    const dayLogs = logsByDate[dateStr] ?? [];
    const minutes = dayLogs.reduce((sum, l) => sum + l.minutes, 0);
    const uniqueSubjects = new Set(dayLogs.map((l) => l.subject_id)).size;
    return {
      date: dateStr,
      label: formatShortDate(dateStr),
      minutes,
      subjects: uniqueSubjects,
    };
  });

  // 3. Streak history filtered to rangeDays
  const cutoffDate = subtractDays(today, rangeDays - 1);
  const streakData = streakHistory
    .filter((pt) => pt.date >= cutoffDate && pt.date <= today)
    .map((pt) => ({
      ...pt,
      label: formatShortDate(pt.date),
    }));

  // 4. Syllabus coverage per subject (horizontal bars)
  const coveredSet = new Set(chapterProgress.map((p) => p.chapter_id));
  const coverageData = subjects.map((subj) => {
    const subjChapters = chapters.filter((c) => c.subject_id === subj.id);
    const total = subjChapters.length;
    const covered = subjChapters.filter((c) => coveredSet.has(c.id)).length;
    const pct = total > 0 ? Math.round((covered / total) * 100) : 0;
    return {
      id: subj.id,
      name: subj.name,
      covered,
      total,
      pct,
    };
  });

  // 5. Weekly confidence trend for selected subject
  const confidenceData = checkins
    .filter((c) => c.subject_id === selectedSubjectId)
    .sort((a, b) => a.week_start.localeCompare(b.week_start))
    .map((c) => ({
      week: formatShortDate(c.week_start),
      rating: c.rating,
    }));

  const hasAnyLogs = safeLogs.length > 0;

  // Custom dot renderer for Streak History
  function renderStreakDot(props: {
    cx?: number;
    cy?: number;
    payload?: StreakDayPoint;
  }) {
    const { cx, cy, payload } = props;
    if (cx === undefined || cy === undefined || !payload) return null;

    if (payload.status === 'frozen') {
      return (
        <circle
          key={payload.date}
          cx={cx}
          cy={cy}
          r={4.5}
          fill={chartColors.frozenDotFill}
          stroke={chartColors.frozenDotStroke}
          strokeWidth={1.5}
        />
      );
    }
    if (payload.status === 'pending') {
      return (
        <circle
          key={payload.date}
          cx={cx}
          cy={cy}
          r={4.5}
          fill={chartColors.pendingDotFill}
          stroke={chartColors.pendingDotStroke}
          strokeWidth={1.5}
        />
      );
    }
    if (payload.status === 'broken') {
      return (
        <circle
          key={payload.date}
          cx={cx}
          cy={cy}
          r={4.5}
          fill={chartColors.brokenDotFill}
          stroke={chartColors.brokenDotStroke}
          strokeWidth={1.5}
        />
      );
    }
    return null;
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-12">
      {/* Header + 7d / 30d / 90d Toggle */}
      <section className="rounded-2xl border border-sky-500/35 bg-gradient-to-b from-blue-950/40 to-[#0c1222] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-400">
              Cursed Energy Analytics
            </div>
            <h1 className="mt-0.5 text-lg font-black text-white">
              📊 Study Progress
            </h1>
            <p className="text-xs text-slate-400">
              Visual breakdown of study rhythm & syllabus mastery
            </p>
          </div>

          <div
            role="group"
            aria-label="Date range"
            className="inline-flex rounded-xl border border-slate-800 bg-[#080d1a] p-1"
          >
            {([7, 30, 90] as const).map((days) => {
              const active = rangeDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRangeDays(days)}
                  className={`h-9 rounded-lg px-3 text-xs font-extrabold transition ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.4)]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {days}d
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 1. Minutes Studied per Day */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
          Minutes Studied per Day
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Last {rangeDays} days · zero-minute days included
        </p>

        {!hasAnyLogs ? (
          <p className="py-10 text-center text-sm text-slate-400">
            No study sessions logged yet.
          </p>
        ) : (
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyStudyData}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartColors.gridLine}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartColors.axisText, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.gridLine }}
                  minTickGap={18}
                />
                <YAxis
                  tick={{ fill: chartColors.axisText, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: 12,
                    color: chartColors.tooltipText,
                    fontSize: 12,
                  }}
                  formatter={(value) => [`${value} min`, 'Studied']}
                />
                <Bar
                  dataKey="minutes"
                  fill={chartColors.minutesBar}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 2. Subjects per Day */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
          Subjects Studied per Day
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          3 subjects = streak secured · 4 subjects = Black Flash treat
        </p>

        {!hasAnyLogs ? (
          <p className="py-10 text-center text-sm text-slate-400">
            No study sessions logged yet.
          </p>
        ) : (
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyStudyData}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartColors.gridLine}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartColors.axisText, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.gridLine }}
                  minTickGap={18}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, 5]}
                  tick={{ fill: chartColors.axisText, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: 12,
                    color: chartColors.tooltipText,
                    fontSize: 12,
                  }}
                  formatter={(value) => [`${value} subjects`, 'Count']}
                />
                <ReferenceLine
                  y={3}
                  stroke={chartColors.streakRefLine}
                  strokeDasharray="4 4"
                />
                <ReferenceLine
                  y={4}
                  stroke={chartColors.treatRefLine}
                  strokeDasharray="4 4"
                />
                <Bar
                  dataKey="subjects"
                  fill={chartColors.subjectsBar}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 3. Streak History (Student & Binding Vow Duo) */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-purple-400">
              Streak & Binding Vow History
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Student streak & duo streak progression
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: chartColors.frozenDotFill }}
              />
              Frozen
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: chartColors.pendingDotFill }}
              />
              Curtain
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: chartColors.brokenDotFill }}
              />
              Reset
            </span>
          </div>
        </div>

        {streakData.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            Streak history will appear as days are logged.
          </p>
        ) : (
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={streakData}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartColors.gridLine}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartColors.axisText, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.gridLine }}
                  minTickGap={18}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: chartColors.axisText, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: 12,
                    color: chartColors.tooltipText,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="student_streak"
                  name="Student streak"
                  stroke={chartColors.studentStreakLine}
                  strokeWidth={2.5}
                  dot={renderStreakDot}
                />
                <Line
                  type="monotone"
                  dataKey="duo_streak"
                  name="Binding Vow"
                  stroke={chartColors.duoStreakLine}
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 4. Syllabus Coverage by Subject */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sky-400">
          Syllabus Coverage by Subject
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Percentage of chapters covered per subject
        </p>

        {chapters.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No syllabus chapters added yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {coverageData.map((item) => (
              <div key={item.id}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">{item.name}</span>
                  <span className="font-bold text-sky-400">
                    {item.total > 0
                      ? `${item.covered}/${item.total} (${item.pct}%)`
                      : 'No chapters'}
                  </span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: chartColors.coverageTrack }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${item.pct}%`,
                      backgroundColor: chartColors.coverageBar,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Weekly Confidence Trend */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1222] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-purple-400">
              Weekly Confidence Trend
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Self-rated confidence (1–5) over time
            </p>
          </div>

          <select
            aria-label="Select subject for confidence trend"
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="h-10 rounded-xl border border-slate-700 bg-[#080d1a] px-3 text-xs font-bold text-slate-200 focus:border-purple-400 focus:outline-none"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {confidenceData.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            No weekly check-ins recorded for this subject yet.
          </p>
        ) : (
          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={confidenceData}
                margin={{ top: 8, right: 12, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartColors.gridLine}
                  vertical={false}
                />
                <XAxis
                  dataKey="week"
                  tick={{ fill: chartColors.axisText, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.gridLine }}
                />
                <YAxis
                  domain={[1, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tick={{ fill: chartColors.axisText, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: 12,
                    color: chartColors.tooltipText,
                    fontSize: 12,
                  }}
                  formatter={(value) => [`${value} / 5`, 'Confidence']}
                />
                <Line
                  type="monotone"
                  dataKey="rating"
                  stroke={chartColors.confidenceLine}
                  strokeWidth={2.5}
                  dot={{
                    r: 4,
                    fill: chartColors.confidenceLine,
                    stroke: '#0c1222',
                    strokeWidth: 1.5,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}