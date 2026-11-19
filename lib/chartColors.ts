/**
 * Centralized chart colour palette — Midnight Curse (JJK-inspired dark theme).
 */
export const chartColors = {
  // Axes, grid lines, and tooltip chrome
  axisText: '#94a3b8', // slate-400
  gridLine: '#1e293b', // slate-800
  tooltipBg: '#0c1222', // obsidian card
  tooltipBorder: '#334155', // slate-700
  tooltipText: '#f8fafc', // slate-50

  // Bar charts
  minutesBar: '#38bdf8', // Cursed Cyan (sky-400)
  subjectsBar: '#2563eb', // Electric Blue (blue-600)
  coverageBar: '#38bdf8', // Cursed Cyan
  coverageTrack: '#1e293b', // slate-800

  // Reference lines (Subjects per day)
  streakRefLine: '#34d399', // Reverse Cursed Technique Emerald (2 subjects = streak)
  treatRefLine: '#ef4444', // Sukuna Crimson / Black Flash (3 subjects = treat)

  // Line charts
  studentStreakLine: '#38bdf8', // Cursed Cyan
  duoStreakLine: '#a855f7', // Hollow Purple (Binding Vow)
  confidenceLine: '#a855f7', // Hollow Purple

  // Special status dots on streak history
  frozenDotFill: '#38bdf8', // sky-400
  frozenDotStroke: '#bae6fd', // sky-200
  pendingDotFill: '#fbbf24', // amber-400 (Curtain / Barrier)
  pendingDotStroke: '#fef08a', // yellow-200
  brokenDotFill: '#ef4444', // Sukuna Crimson
  brokenDotStroke: '#fecaca', // red-200
} as const;