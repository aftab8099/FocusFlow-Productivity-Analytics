// CSV export builders — values always match the active filters because the
// caller passes the already-filtered analytics results.

const esc = (value) => {
  const str = String(value ?? '')
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

export const toCsv = (rows) => rows.map((row) => row.map(esc).join(',')).join('\n') + '\n'

const round2 = (n) => (n == null || !Number.isFinite(n) ? '' : Math.round(n * 100) / 100)

export function summaryCsv({ range, totals, score, consistency, filters }) {
  return toCsv([
    ['FocusFlow Analytics Summary'],
    ['Range', `${range.start} to ${range.end}`, range.label],
    ['Subject filter', filters.subjectLabel || 'All subjects'],
    ['Session type filter', filters.type || 'All types'],
    [],
    ['Metric', 'Current period', 'Previous period', 'Change %'],
    ['Total study minutes', round2(totals.totalMinutes), round2(totals.prevTotalMinutes), round2(totals.totalChangePct)],
    ['Average daily study minutes', round2(totals.avgDailyMinutes), round2(totals.prevAvgDailyMinutes), ''],
    ['Completed sessions', totals.completedSessions, totals.prevCompletedSessions, ''],
    ['Average session minutes', round2(totals.avgSessionMinutes), '', ''],
    ['Skipped sessions', totals.skippedSessions, '', ''],
    ['Goal completion rate %', round2(totals.goalCompletionRate), round2(totals.prevGoalCompletionRate), ''],
    ['Goals achieved / due', `${totals.goalsAchieved}/${totals.goalsDue}`, '', ''],
    ['Productivity score', score?.score == null ? 'Not enough data' : round2(score.score), round2(score?.previousScore), ''],
    ['Active study days', consistency.activeDays, '', ''],
    ['Current streak (days)', consistency.currentStreak, '', ''],
    ['Longest streak (days)', consistency.longestStreak, '', ''],
  ])
}

export function subjectCsv(subjectStats, range) {
  return toCsv([
    ['Subject', 'Study minutes', 'Study hours', 'Sessions', 'Avg session minutes',
      'Assigned goal minutes', 'Goals achieved', 'Goals due', 'Goal completion %', 'Share of study time %'],
    ...subjectStats.map((s) => [
      s.name, round2(s.minutes), round2(s.hours), s.sessions, round2(s.avgSessionMinutes),
      round2(s.assignedMinutes), s.goalsAchieved, s.goalsDue,
      round2(s.goalCompletionPct), round2(s.sharePct),
    ]),
    [],
    ['Range', `${range.start} to ${range.end}`],
  ])
}

export function dailyCsv(dailySeriesRows, range) {
  return toCsv([
    ['Date', 'Focused minutes', 'Focused hours', 'Completed sessions', 'Goal target minutes', 'Previous period minutes (aligned)'],
    ...dailySeriesRows.map((r) => [
      r.dateKey, round2(r.minutes), round2(r.hours), r.sessions, round2(r.targetMinutes), round2(r.prevMinutes),
    ]),
    [],
    ['Range', `${range.start} to ${range.end}`],
  ])
}

export function downloadCsv(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
