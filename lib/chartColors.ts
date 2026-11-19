/**
 * Centralized chart colour palette.
 * Swap these values when applying the dark anime theme later.
 */
export const chartColors = {
  // Axes, grid lines, and tooltip chrome
  axisText: '#64748b', // slate-500
  gridLine: '#e2e8f0', // slate-200
  tooltipBg: '#ffffff',
  tooltipBorder: '#cbd5e1', // slate-300
  tooltipText: '#0f172a', // slate-900

  // Bar charts
  minutesBar: '#4f46e5', // indigo-600
  subjectsBar: '#0d9488', // teal-600
  coverageBar: '#4f46e5', // indigo-600
  coverageTrack: '#f1f5f9', // slate-100

  // Reference lines (Subjects per day)
  streakRefLine: '#16a34a', // green-600 (2 subjects = counts for streak)
  treatRefLine: '#d97706', // amber-600 (3 subjects = treat)

  // Line charts
  studentStreakLine: '#4f46e5', // indigo-600
  duoStreakLine: '#ec4899', // pink-500
  confidenceLine: '#7c3aed', // violet-600

  // Special status dots on streak history
  frozenDotFill: '#38bdf8', // sky-400
  frozenDotStroke: '#0369a1', // sky-700
  pendingDotFill: '#fbbf24', // amber-400
  pendingDotStroke: '#b45309', // amber-700
  brokenDotFill: '#f87171', // red-400
  brokenDotStroke: '#b91c1c', // red-700
} as const;