// Report CSV exports (Phase 5) — every file respects the selected period
// because it is built from the already-computed report object.

import { toCsv, downloadCsv } from '../analytics/exportCsv.js'
import { reportFilename } from './reportUtils.js'

const round2 = (n) => (n == null || !Number.isFinite(n) ? '' : Math.round(n * 100) / 100)

export function reportSummaryCsv(report) {
  const { period, summary, consistency } = report
  return toCsv([
    ['FocusFlow Performance Report — Summary'],
    ['Period', period.label, `${period.start} to ${period.end}`],
    ['Generated', report.generatedAt],
    [],
    ['Metric', 'Value'],
    ['Total focused study minutes', round2(summary.totalMinutes)],
    ['Completed focus sessions', summary.completedSessions],
    ['Skipped sessions', summary.skippedSessions],
    ['Average daily study minutes', round2(summary.avgDailyMinutes)],
    ['Average session minutes', round2(summary.avgSessionMinutes)],
    ['Goals achieved', summary.goalsAchieved],
    ['Goals due', summary.goalsDue],
    ['Goal completion rate %', round2(summary.goalCompletionRate)],
    ['Goal target minutes', round2(summary.targetMinutes)],
    ['Active study days', summary.activeDays],
    ['Elapsed days in period', summary.elapsedDays],
    ['Consistency %', round2(consistency.consistencyPct)],
    ['Current streak (days)', consistency.currentStreak],
    ['Longest streak in period (days)', consistency.longestStreak],
    [],
    ['Comparison with previous period (same elapsed days)'],
    ['Metric', 'Current', 'Previous', 'Change %'],
    ...report.comparison.map((r) => [r.label, round2(r.current), round2(r.previous), round2(r.changePct)]),
  ])
}

export function reportDailyCsv(report) {
  return toCsv([
    ['Date', 'Focused minutes', 'Completed sessions', 'Goal target minutes',
      'Goals achieved', 'Goals due', 'Tasks completed', 'Daily goal completion %'],
    ...report.daily.map((d) => [
      d.dateKey, round2(d.minutes), d.sessions, round2(d.targetMinutes),
      d.goalsAchieved, d.goalsDue, d.tasksCompleted, round2(d.goalCompletionPct),
    ]),
    [],
    ['Period', report.period.label, `${report.period.start} to ${report.period.end}`],
  ])
}

export function reportSubjectCsv(report) {
  return toCsv([
    ['Subject', 'Focused minutes', 'Sessions', 'Avg session minutes',
      'Period target minutes', 'Goals achieved', 'Goals due', 'Goal completion %', 'Share of study time %'],
    ...report.subjectRows.map((s) => [
      s.name, round2(s.minutes), s.sessions, round2(s.avgSessionMinutes),
      round2(s.assignedMinutes), s.goalsAchieved, s.goalsDue,
      round2(s.goalCompletionPct), round2(s.sharePct),
    ]),
    [],
    ['Period', report.period.label, `${report.period.start} to ${report.period.end}`],
  ])
}

export function reportSessionsCsv(report) {
  return toCsv([
    ['Session ID', 'Subject', 'Type', 'Status', 'Date', 'Started at', 'Ended at', 'Duration minutes'],
    ...report.sessionRows.map((s) => [
      s.id, s.subjectName, s.type, s.status, s.dateKey, s.startedAt, s.endedAt, round2(s.minutes),
    ]),
    [],
    ['Period', report.period.label, `${report.period.start} to ${report.period.end}`],
  ])
}

export function reportGoalsCsv(report, subjects = []) {
  const name = (id) => subjects.find((s) => s.id === id)?.name || 'Other'
  return toCsv([
    ['Goal ID', 'Title', 'Subject', 'Date', 'Priority', 'Target minutes',
      'Actual focused minutes', 'Achieved', 'Completion %'],
    ...report.goalRows.map((g) => [
      g.id, g.title, name(g.subjectId), g.date, g.priority, round2(g.targetMinutes),
      round2(g.actualMinutes), g.achieved ? 'Yes' : 'No',
      round2(Math.min(100, (g.actualMinutes / Math.max(1, g.targetMinutes)) * 100)),
    ]),
    [],
    ['Period', report.period.label, `${report.period.start} to ${report.period.end}`],
  ])
}

export const REPORT_CSV_EXPORTS = [
  { id: 'summary', label: 'Period summary (CSV)', build: (report) => reportSummaryCsv(report), suffix: 'summary' },
  { id: 'daily', label: 'Daily activity (CSV)', build: (report) => reportDailyCsv(report), suffix: 'daily' },
  { id: 'subjects', label: 'Subject-wise statistics (CSV)', build: (report) => reportSubjectCsv(report), suffix: 'subjects' },
  { id: 'sessions', label: 'Session history (CSV)', build: (report) => reportSessionsCsv(report), suffix: 'sessions' },
  { id: 'goals', label: 'Goal completion records (CSV)', build: (report, subjects) => reportGoalsCsv(report, subjects), suffix: 'goals' },
]

export function downloadReportCsv(exportId, report, subjects = []) {
  const def = REPORT_CSV_EXPORTS.find((e) => e.id === exportId)
  if (!def) throw new Error('Unknown export type.')
  const filename = reportFilename(report, 'csv').replace(/\.csv$/, `-${def.suffix}.csv`)
  downloadCsv(filename, def.build(report, subjects))
  return filename
}
