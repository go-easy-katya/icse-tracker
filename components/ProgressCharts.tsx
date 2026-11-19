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
  DuoTimelineRow,
  ProctorTimelineRow,
  StudentTimelineRow,
  Subject,
} from '@/types/database';

interface ProgressChartsProps {
  today: string;
  studentTimeline: StudentTimelineRow[];
  proctorTimeline: ProctorTimelineRow[];
  duoTimeline: DuoTimelineRow[];
  subjects: Subject[];
  chapters: Chapter[];
  chapterProgress: ChapterProgress[];
  checkins: ConfidenceCheckin[];
}

type RangeOption = '7d' | '30d' | 'all';

interface StreakChartPoint {
  t_day: string;
  label: string;
  student_streak: number;
  student_status: string;
  duo_streak: number | null;
  duo_status: string | null;
}

export default function ProgressCharts({
  today,
  studentTimeline,
  proctorTimeline,
  duoTimeline,
  subjects,
  chapters,
  chapterProgress,
  checkins,
}: ProgressChartsProps) {
  const [range, setRange] = useState<RangeOption>('30d');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('avg');

  // Compute start date cutoff from DB `today`
  const startCutoff =
    range === '7d'
      ? subtractDays(today, 6)
      : range === '30d'
      ? subtractDays(today, 29)
      : null;

  const filteredStudent = startCutoff
    ? studentTimeline.filter((row) => row.t_day >= startCutoff)
    : studentTimeline;

  const filteredDuo = startCutoff
    ? duoTimeline.filter((row) => row.t_day >= startCutoff)
    : duoTimeline;

  const filteredCheckins = startCutoff
    ? checkins.filter((row) => row.week_start >= startCutoff)
    : checkins;

  const hasAnyLoggedActivity =
    filteredStudent.some((r) => r.t_minutes > 0 || r.t_subjects > 0) ||
    proctorTimeline.some((r) => r.t_minutes > 0);

  // Format timeline data for charts (a) and (b)
  const dailyData = filteredStudent.map((row) => ({
    ...row,
    label: formatShortDate(row.t_day),
  }));

  // Merge student_timeline and duo_timeline by t_day for chart (c)
  const duoByDay = new Map<string, DuoTimelineRow>(
    filteredDuo.map((d) => [d.t_day, d] as const)
  );
  const streakData: StreakChartPoint[] = filteredStudent.map((sRow) => {
    const dRow = duoByDay.get(sRow.t_day);
    return {
      t_day: sRow.t_day,
      label: formatShortDate(sRow.t_day),
      student_streak: sRow.t_streak,
      student_status: sRow.t_status,
      duo_streak: dRow ? dRow.t_streak : null,
      duo_status: dRow ? dRow.t_status : null,
    };
  });

  // Build weekly confidence series for chart (d)
  const weekStarts = Array.from(
    new Set(filteredCheckins.map((c) => c.week_start))
  ).sort((a, b) => a.localeCompare(b));

  const confidenceData = weekStarts.map((weekStart) => {
    const rowsInWeek = filteredCheckins.filter(
      (c) => c.week_start === weekStart
    );
    let ratingValue: number | null = null;

    if (selectedSubjectId === 'avg') {
      if (rowsInWeek.length > 0) {
        const sum = rowsInWeek.reduce((acc, r) => acc + r.rating, 0);
        ratingValue = Number((sum / rowsInWeek.length).toFixed(2));
      }
    } else {
      const match = rowsInWeek.find((r) => r.subject_id === selectedSubjectId);
      ratingValue = match ? match.rating : null;
    }

    return {
      week_start: weekStart,
      label: formatShortDate(weekStart),
      rating: ratingValue,
    };
  });

  // Coverage per subject for chart (e)
  const coveredSet = new Set(chapterProgress.map((p) => p.chapter_id));
  const coverageRows = subjects.map((subject) => {
    const subjChapters = chapters.filter((c) => c.subject_id === subject.id);
    const total = subjChapters.length;
    const covered = subjChapters.filter((c) => coveredSet.has(c.id)).length;
    const pct = total > 0 ? Math.round((covered / total) * 100) : null;
    return {
      subject,
      total,
      covered,
      pct,
    };
  });

  // Custom dot renderer for student streak line to highlight frozen/pending/broken days
  function renderStudentStreakDot(props: {
    cx?: number;
    cy?: number;
    payload?: StreakChartPoint;
  }) {
    const { cx, cy, payload } = props;
    if (cx === undefined || cy === undefined || !payload) return null;

    if (payload.student_status === 'frozen') {
      return (
        <circle
          key={`dot-${payload.t_day}`}
          cx={cx}
          cy={cy}
          r={5}
          fill={chartColors.frozenDotFill}
          stroke={chartColors.frozenDotStroke}
          strokeWidth={2}
        />
      );
    }

    if (payload.student_status === 'pending') {
      return (
        <circle
          key={`dot-${payload.t_day}`}
          cx={cx}
          cy={cy}
          r={5}
          fill={chartColors.pendingDotFill}
          stroke={chartColors.pendingDotStroke}
          strokeWidth={2}
        />
      );
    }

    if (payload.student_status === 'broken') {
      return (
        <circle
          key={`dot-${payload.t_day}`}
          cx={cx}
          cy={cy}
          r={4.5}
          fill={chartColors.brokenDotFill}
          stroke={chartColors.brokenDotStroke}
          strokeWidth={2}
        />
      );
    }

    return (
      <circle
        key={`dot-${payload.t_day}`}
        cx={cx}
        cy={cy}
        r={2.5}
        fill={chartColors.studentStreakLine}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Range Switcher */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-slate-900">📊 Progress</span>
          <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { id: '7d', label: '7 days' },
                { id: '30d', label: '30 days' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* (a) Minutes studied per day */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Minutes studied per day
        </h2>

        {dailyData.length === 0 || !hasAnyLoggedActivity ? (
          <p className="mt-3 text-sm text-slate-500">
            Nothing logged yet. Your first day will appear here.
          </p>
        ) : (
          <div className="mt-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyData}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartColors.gridLine}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: chartColors.axisText }}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.gridLine }}
                  minTickGap={16}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: chartColors.axisText }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: chartColors.tooltipText,
                  }}
                />
                <Bar
                  dataKey="t_minutes"
                  name="Minutes"
                  fill={chartColors.minutesBar}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* (b) Subjects per day */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Subjects per day</h2>

        {dailyData.length === 0 || !hasAnyLoggedActivity ? (
          <p className="mt-3 text-sm text-slate-500">
            Nothing logged yet. Your first day will appear here.
          </p>
        ) : (
          <>
            <div className="mt-3 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailyData}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={chartColors.gridLine}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: chartColors.axisText }}
                    tickLine={false}
                    axisLine={{ stroke: chartColors.gridLine }}
                    minTickGap={16}
                  />
                  <YAxis
                    allowDecimals={false}
                    domain={[0, (max: number) => Math.max(4, max)]}
                    tick={{ fontSize: 11, fill: chartColors.axisText }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chartColors.tooltipBg,
                      borderColor: chartColors.tooltipBorder,
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: chartColors.tooltipText,
                    }}
                  />
                  <ReferenceLine
                    y={2}
                    stroke={chartColors.streakRefLine}
                    strokeDasharray="4 4"
                  />
                  <ReferenceLine
                    y={3}
                    stroke={chartColors.treatRefLine}
                    strokeDasharray="4 4"
                  />
                  <Bar
                    dataKey="t_subjects"
                    name="Subjects"
                    fill={chartColors.subjectsBar}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: chartColors.streakRefLine }}
                />
                2 subjects = streak day
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: chartColors.treatRefLine }}
                />
                3 subjects = treat unlocked
              </span>
            </div>
          </>
        )}
      </section>

      {/* (c) Streak history */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Streak history</h2>

        {streakData.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Nothing logged yet. Your first day will appear here.
          </p>
        ) : (
          <>
            <div className="mt-3 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={streakData}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={chartColors.gridLine}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: chartColors.axisText }}
                    tickLine={false}
                    axisLine={{ stroke: chartColors.gridLine }}
                    minTickGap={16}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: chartColors.axisText }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chartColors.tooltipBg,
                      borderColor: chartColors.tooltipBorder,
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: chartColors.tooltipText,
                    }}
                    formatter={(value, name, item) => {
                      if (name === 'Student streak') {
                        const status = (item?.payload as StreakChartPoint)
                          ?.student_status;
                        return [
                          `${value}d${status ? ` (${status})` : ''}`,
                          name,
                        ];
                      }
                      if (name === 'Duo streak') {
                        const status = (item?.payload as StreakChartPoint)
                          ?.duo_status;
                        return [
                          `${value}d${status ? ` (${status})` : ''}`,
                          name,
                        ];
                      }
                      return [String(value), String(name)];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="student_streak"
                    name="Student streak"
                    stroke={chartColors.studentStreakLine}
                    strokeWidth={2.5}
                    dot={renderStudentStreakDot}
                    activeDot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="duo_streak"
                    name="Duo streak"
                    stroke={chartColors.duoStreakLine}
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    dot={{ r: 2, fill: chartColors.duoStreakLine }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border"
                  style={{
                    backgroundColor: chartColors.frozenDotFill,
                    borderColor: chartColors.frozenDotStroke,
                  }}
                />
                Frozen day
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border"
                  style={{
                    backgroundColor: chartColors.pendingDotFill,
                    borderColor: chartColors.pendingDotStroke,
                  }}
                />
                Pending (at risk)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border"
                  style={{
                    backgroundColor: chartColors.brokenDotFill,
                    borderColor: chartColors.brokenDotStroke,
                  }}
                />
                Reset
              </span>
            </div>
          </>
        )}
      </section>

      {/* (d) Confidence over time */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Confidence over time
        </h2>

        {/* Tappable subject filter chips */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSubjectId('avg')}
            className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-semibold transition ${
              selectedSubjectId === 'avg'
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            All (Average)
          </button>
          {subjects.map((subject) => {
            const active = selectedSubjectId === subject.id;
            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => setSelectedSubjectId(subject.id)}
                className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {subject.name}
              </button>
            );
          })}
        </div>

        {confidenceData.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Nothing logged yet. Your first weekly check-in will appear here.
          </p>
        ) : (
          <div className="mt-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={confidenceData}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartColors.gridLine}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: chartColors.axisText }}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.gridLine }}
                  minTickGap={16}
                />
                <YAxis
                  domain={[1, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tick={{ fontSize: 11, fill: chartColors.axisText }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: chartColors.tooltipText,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="rating"
                  name={
                    selectedSubjectId === 'avg'
                      ? 'Average confidence'
                      : 'Confidence'
                  }
                  stroke={chartColors.confidenceLine}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: chartColors.confidenceLine }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* (e) Coverage per subject */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Coverage per subject
        </h2>

        {coverageRows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Nothing logged yet. Your subjects will appear here.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {coverageRows.map(({ subject, total, covered, pct }) => (
              <li key={subject.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800">
                    {subject.name}
                  </span>
                  {pct === null ? (
                    <span className="text-slate-400">no chapters yet</span>
                  ) : (
                    <span className="font-semibold text-slate-700">
                      {covered}/{total} ({pct}%)
                    </span>
                  )}
                </div>

                {pct !== null && (
                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: chartColors.coverageTrack }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: chartColors.coverageBar,
                      }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}