// Report calculation layer (Phase 5).
//
// A report is a SNAPSHOT computed from the same Phase 4 analytics engine
// the live pages use — no duplicated formulas, no hardcoded statistics.
// Everything here is pure (inputs in, report object out) so it can be
// unit-tested and reused by the Reports page, PDF, CSV and Overview.
//
// Period definitions (Monday week-start, local dates, session date =
// local endedAt date — consistent with Phases 3-4):
// - this-week / last-week: Mon-Sun week, shifted by weekOffset (<= 0).
// - last-4-weeks: Monday 3 weeks ago through this Sunday.
// - this-month / last-month: calendar month.
// - custom: validated start/end (max 366 days, not future-starting).
// Averages divide by elapsed calendar days (up to today), never by active
// days only. Comparisons use the same elapsed length of the previous
// period, so a half-finished week is never compared with a full week.

import {
  addDays, completedIn, diffDays, enumerateDays, goalOutcomes,
  normalizeSessions, pctChange, sumMinutes, validateCustomRange, weekStartKey,
} from '../analytics/calculateStudyTime.js'
import { calculateStudyTime } from '../analytics/calculateStudyTime.js'
import { dailySeries, aggregateSeries } from '../analytics/calculateStudyTrends.js'
import { calculateSubjectStats } from '../analytics/calculateSubjectStats.js'
import {
  activeDaySet, calculateConsistency, currentStreak, heatmapLevel, longestStreak,
} from '../analytics/calculateConsistency.js'
import { calculateProductiveHours } from '../analytics/calculateProductiveHours.js'
import { generateInsights } from '../analytics/generateInsights.js'
import { formatDateKey, formatMinutes, localDateKey, parseDateKey, todayKey } from '../time.js'

export const REPORT_PERIODS = [
  { id: 'this-week', label: 'This Week' },
  { id: 'last-week', label: 'Last Week' },
  { id: 'last-4-weeks', label: 'Last 4 Weeks' },
  { id: 'this-month', label: 'This Month' },
  { id: 'last-month', label: 'Last Month' },
  { id: 'custom', label: 'Custom Date Range' },
]

const monthStart = (key) => `${key.slice(0, 8)}01`
function monthEnd(key) {
  const d = parseDateKey(key)
  return localDateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0))
}
const monthLabel = (key) => parseDateKey(key).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

export function periodLabel(periodId, start, end, weekOffset = 0) {
  if (periodId === 'this-week' || periodId === 'last-week') {
    if (weekOffset === 0) return 'This Week'
    if (weekOffset === -1) return 'Last Week'
    return `Week of ${formatDateKey(start, { day: 'numeric', month: 'short', year: 'numeric' })}`
  }
  if (periodId === 'last-4-weeks') return 'Last 4 Weeks'
  if (periodId === 'this-month') return `This Month (${monthLabel(start)})`
  if (periodId === 'last-month') return `Last Month (${monthLabel(start)})`
  return `Custom Range (${formatDateKey(start, { day: 'numeric', month: 'short' })} – ${formatDateKey(end, { day: 'numeric', month: 'short', year: 'numeric' })})`
}

/**
 * Resolve a period selection into an analytics-compatible range:
 * { periodId, weekOffset, start, end, elapsedEnd, prevStart, prevEnd,
 *   days, elapsedDays, label, today, isWeek }
 * prevStart/prevEnd = equal-length period immediately before start.
 */
export function resolveReportPeriod(periodId, { weekOffset = 0, custom = {}, today = todayKey() } = {}) {
  let start
  let end
  const monday = weekStartKey(today)
  if (periodId === 'this-week' || periodId === 'last-week') {
    const offset = Math.min(0, weekOffset)
    start = addDays(monday, offset * 7)
    end = addDays(start, 6)
  } else if (periodId === 'last-4-weeks') {
    start = addDays(monday, -21)
    end = addDays(monday, 6)
  } else if (periodId === 'this-month') {
    start = monthStart(today)
    end = monthEnd(today)
  } else if (periodId === 'last-month') {
    const prev = addDays(monthStart(today), -1)
    start = monthStart(prev)
    end = monthEnd(prev)
  } else {
    start = custom.start || monday
    end = custom.end || today
    if (end < start) [start, end] = [end, start]
  }
  const days = diffDays(start, end)
  const prevEnd = addDays(start, -1)
  const prevStart = addDays(prevEnd, -(days - 1))
  const elapsedEnd = end > today ? today : end
  const elapsedDays = elapsedEnd >= start ? diffDays(start, elapsedEnd) : 0
  return {
    periodId,
    weekOffset: Math.min(0, weekOffset),
    start, end, elapsedEnd, prevStart, prevEnd,
    days, elapsedDays, today,
    isWeek: periodId === 'this-week' || periodId === 'last-week',
    label: periodLabel(periodId, start, end, Math.min(0, weekOffset)),
    rangeText: `${formatDateKey(start)} – ${formatDateKey(end)}`,
  }
}

export { validateCustomRange }

/** Student name for the PDF cover: saved Settings name, never the demo name. */
export function reportStudentName() {
  try {
    const raw = localStorage.getItem('focusflow-profile')
    const name = raw ? JSON.parse(raw)?.name : null
    if (name && typeof name === 'string' && name.trim() && name.trim() !== 'Alex Morgan') {
      return name.trim()
    }
  } catch { /* fall through to neutral name */ }
  return 'FocusFlow Student'
}

function comparisonRows(current, previous) {
  const row = (id, label, cur, prev, format) => ({
    id, label, current: cur, previous: prev,
    changePct: pctChange(cur ?? 0, prev ?? 0),
    direction: (cur ?? 0) > (prev ?? 0) ? 'up' : (cur ?? 0) < (prev ?? 0) ? 'down' : 'same',
    format,
  })
  return [
    row('total', 'Total study time', current.totalMinutes, previous.totalMinutes, 'minutes'),
    row('avgDaily', 'Average daily study time', current.avgDailyMinutes, previous.avgDailyMinutes, 'minutes'),
    row('sessions', 'Completed sessions', current.completedSessions, previous.completedSessions, 'count'),
    row('goalRate', 'Goal completion rate', current.goalCompletionRate, previous.goalCompletionRate, 'pct'),
    row('activeDays', 'Active study days', current.activeDays, previous.activeDays, 'count'),
  ].map((r) => (r.id === 'goalRate' && (r.current == null || r.previous == null)
    ? { ...r, changePct: null, direction: 'same' }
    : r))
}

function periodMetrics(normalized, goals, start, end, today) {
  const range = {
    start, end, today,
    prevStart: addDays(start, -diffDays(start, end)),
    prevEnd: addDays(start, -1),
    days: diffDays(start, end),
    elapsedDays: diffDays(start, end),
  }
  const totals = calculateStudyTime(normalized, goals, range, {})
  return { ...totals, activeDays: activeDaySet(normalized, start, end).size }
}

/**
 * Achievement rules — every one is computed from actual records:
 * - first-session: >= 1 completed session in the period.
 * - period-target: actual focused minutes >= total goal target due in the
 *   period (target must be > 0).
 * - five-active-days: >= 5 distinct active days in the period.
 * - ten-sessions: >= 10 completed sessions in the period.
 * - personal-record: best single day in the period beats the best single
 *   day before the period (both > 0).
 * - improved: total focused time up vs the same elapsed previous period
 *   (previous must be > 0 for a meaningful percentage).
 */
function buildAchievements({ summary, daily, prevBestDayMinutes, comparison }) {
  const bestDay = daily.reduce((best, d) => (d.minutes > (best?.minutes || 0) ? d : best), null)
  const improved = comparison.find((r) => r.id === 'total')
  const pct = (value, target) => (target > 0 ? Math.min(100, (value / target) * 100) : 0)
  const items = [
    {
      id: 'first-session', title: 'First study session',
      description: 'Complete a focus session in this period.',
      earned: summary.completedSessions >= 1,
      progressLabel: `${Math.min(summary.completedSessions, 1)} / 1 session`,
      progressPct: pct(summary.completedSessions, 1),
    },
    {
      id: 'period-target', title: 'Period target achieved',
      description: summary.targetMinutes > 0
        ? `Reach your ${formatMinutes(summary.targetMinutes)} goal target for this period.`
        : 'Set study goals for this period to unlock this achievement.',
      earned: summary.targetMinutes > 0 && summary.totalMinutes >= summary.targetMinutes,
      progressLabel: summary.targetMinutes > 0
        ? `${formatMinutes(summary.totalMinutes)} / ${formatMinutes(summary.targetMinutes)}`
        : 'No target set',
      progressPct: pct(summary.totalMinutes, summary.targetMinutes),
    },
    {
      id: 'five-active-days', title: 'Five active study days',
      description: 'Study on five different days in this period.',
      earned: summary.activeDays >= 5,
      progressLabel: `${Math.min(summary.activeDays, 5)} / 5 days`,
      progressPct: pct(summary.activeDays, 5),
    },
    {
      id: 'ten-sessions', title: 'Ten completed sessions',
      description: 'Complete ten focus sessions in this period.',
      earned: summary.completedSessions >= 10,
      progressLabel: `${Math.min(summary.completedSessions, 10)} / 10 sessions`,
      progressPct: pct(summary.completedSessions, 10),
    },
    {
      id: 'personal-record', title: 'Personal study-time record',
      description: prevBestDayMinutes > 0
        ? `Beat your previous best day of ${formatMinutes(prevBestDayMinutes)}.`
        : 'Set your best single study day in this period.',
      earned: !!bestDay && bestDay.minutes > 0 && bestDay.minutes > prevBestDayMinutes,
      progressLabel: bestDay && bestDay.minutes > 0
        ? `Best day ${formatMinutes(bestDay.minutes)}${prevBestDayMinutes > 0 ? ` vs previous best ${formatMinutes(prevBestDayMinutes)}` : ''}`
        : 'No study day yet',
      progressPct: prevBestDayMinutes > 0 ? pct(bestDay?.minutes || 0, prevBestDayMinutes) : (bestDay?.minutes > 0 ? 100 : 0),
    },
    {
      id: 'improved', title: 'Improved vs previous period',
      description: 'Study more than the same length of the previous period.',
      earned: !!improved && improved.changePct != null && improved.changePct > 0,
      progressLabel: improved?.changePct == null
        ? 'No previous period to compare'
        : `${improved.changePct > 0 ? '+' : ''}${Math.round(improved.changePct)}% vs previous period`,
      progressPct: improved?.changePct == null ? 0 : Math.min(100, Math.max(0, 50 + improved.changePct)),
    },
  ]
  return {
    earned: items.filter((i) => i.earned),
    upcoming: items.filter((i) => !i.earned),
    all: items,
  }
}

/**
 * Build the full report object for a period from raw records.
 * inputs: { sessions (raw), goals, subjects, tasks, period (resolved), today }
 */
export function buildReport({ sessions, goals = [], subjects = [], tasks = [], period, today = todayKey() }) {
  const normalized = normalizeSessions(sessions, subjects)
  const range = { ...period, today }
  const totals = calculateStudyTime(normalized, goals, range, {})
  const outcomes = goalOutcomes(goals, normalized, { ...range, subjectId: 'all' })
  const activeDays = activeDaySet(normalized, period.start, period.elapsedEnd).size

  const summary = {
    totalMinutes: totals.totalMinutes,
    completedSessions: totals.completedSessions,
    skippedSessions: totals.skippedSessions,
    avgDailyMinutes: totals.avgDailyMinutes,
    avgSessionMinutes: totals.avgSessionMinutes,
    goalsAchieved: totals.goalsAchieved,
    goalsDue: totals.goalsDue,
    goalCompletionRate: totals.goalCompletionRate,
    targetMinutes: outcomes.targetMinutes,
    activeDays,
    elapsedDays: period.elapsedDays,
  }

  // Comparison: elapsed portion vs same elapsed length of previous period.
  const curMetrics = { ...summary }
  const prevElapsedEnd = addDays(period.prevStart, Math.max(0, period.elapsedDays - 1))
  const prevMetrics = period.elapsedDays > 0
    ? periodMetrics(normalized, goals, period.prevStart, prevElapsedEnd, today)
    : { totalMinutes: 0, avgDailyMinutes: 0, completedSessions: 0, goalCompletionRate: null, activeDays: 0 }
  const comparison = comparisonRows(curMetrics, prevMetrics)

  // Activity chart series (daily; weekly buckets for long periods).
  const dailyRaw = dailySeries(normalized, goals, range, {})
  const chartView = period.days > 31 ? 'weekly' : 'daily'
  const chartSeries = aggregateSeries(dailyRaw, chartView)

  // Subject report.
  const subjectRows = calculateSubjectStats(normalized, goals, subjects, range, {})
  const studiedSubjects = subjectRows.filter((s) => s.minutes > 0)
  const mostStudied = studiedSubjects[0] || null
  const leastStudied = studiedSubjects.length > 1 ? studiedSubjects[studiedSubjects.length - 1] : null

  // Daily breakdown (+ per-day detail for click-through).
  const goalsByDay = new Map()
  for (const g of outcomes.rows) {
    const row = goalsByDay.get(g.date) || { due: 0, achieved: 0, targetMinutes: 0, goals: [] }
    row.due += 1
    if (g.achieved) row.achieved += 1
    row.targetMinutes += g.targetMinutes || 0
    row.goals.push(g)
    goalsByDay.set(g.date, row)
  }
  const subjectName = (id) => subjects.find((s) => s.id === id)?.name || 'Other'
  const tasksCompletedByDay = new Map()
  for (const t of tasks || []) {
    if (t.status !== 'Completed' || !t.completedAt) continue
    const key = localDateKey(t.completedAt)
    if (!tasksCompletedByDay.has(key)) tasksCompletedByDay.set(key, [])
    tasksCompletedByDay.get(key).push({ ...t, subjectName: subjectName(t.subjectId) })
  }
  const sessionsByDay = new Map()
  for (const s of normalized) {
    if (s.dateKey < period.start || s.dateKey > period.end) continue
    if (!sessionsByDay.has(s.dateKey)) sessionsByDay.set(s.dateKey, [])
    sessionsByDay.get(s.dateKey).push(s)
  }
  const daily = enumerateDays(period.start, period.end).map((dateKey) => {
    const series = dailyRaw.find((d) => d.dateKey === dateKey) || { minutes: 0, sessions: 0, targetMinutes: 0 }
    const goalRow = goalsByDay.get(dateKey) || { due: 0, achieved: 0, targetMinutes: 0, goals: [] }
    const tasksDone = tasksCompletedByDay.get(dateKey) || []
    return {
      dateKey,
      label: formatDateKey(dateKey, { weekday: 'short', day: 'numeric', month: 'short' }),
      isFuture: dateKey > today,
      isToday: dateKey === today,
      minutes: series.minutes,
      sessions: series.sessions,
      targetMinutes: series.targetMinutes,
      goalsDue: goalRow.due,
      goalsAchieved: goalRow.achieved,
      tasksCompleted: tasksDone.length,
      goalCompletionPct: series.targetMinutes > 0
        ? Math.min(100, (series.minutes / series.targetMinutes) * 100)
        : null,
      level: heatmapLevel(series.minutes),
      detail: {
        sessions: (sessionsByDay.get(dateKey) || []).map((s) => ({
          id: s.id, subjectName: s.subjectName, type: s.type, status: s.status,
          minutes: s.minutes, startedAt: s.startedAt, endedAt: s.endedAt,
        })),
        goals: goalRow.goals.map((g) => ({
          id: g.id, title: g.title, subjectName: subjectName(g.subjectId),
          targetMinutes: g.targetMinutes, actualMinutes: g.actualMinutes, achieved: g.achieved,
        })),
        tasks: tasksDone.map((t) => ({ id: t.id, title: t.title, subjectName: t.subjectName })),
      },
    }
  })

  // Consistency (period-scoped, streaks from full history).
  const consistencyBase = calculateConsistency(normalized, goals, range, {})
  const allActive = activeDaySet(normalized, addDays(today, -729), today)
  const streakAsOf = period.elapsedEnd >= period.start ? period.elapsedEnd : today
  const consistency = {
    activeDays,
    missedDays: Math.max(0, period.elapsedDays - activeDays),
    elapsedDays: period.elapsedDays,
    consistencyPct: period.elapsedDays > 0 ? (activeDays / period.elapsedDays) * 100 : 0,
    currentStreak: currentStreak(allActive, streakAsOf, addDays(today, -729)),
    longestStreak: longestStreak(activeDaySet(normalized, period.start, period.elapsedEnd), period.start, period.elapsedEnd),
    avgDailyMinutes: summary.avgDailyMinutes,
    goalDaysAchieved: consistencyBase.goalDaysAchieved,
    goalDaysTotal: consistencyBase.goalDaysTotal,
  }

  // Personal-record baseline: best single day strictly before the period.
  const priorByDay = new Map()
  for (const s of completedIn(normalized, addDays(period.start, -729), addDays(period.start, -1))) {
    priorByDay.set(s.dateKey, (priorByDay.get(s.dateKey) || 0) + s.minutes)
  }
  const prevBestDayMinutes = priorByDay.size ? Math.max(...priorByDay.values()) : 0

  const achievements = buildAchievements({ summary, daily, prevBestDayMinutes, comparison })

  // Insights: reuse Phase 4 engine (period-aware inputs), plus period facts.
  const productive = calculateProductiveHours(normalized, range)
  const insights = generateInsights({
    totals,
    weekly: null, // period change insight is added below with correct wording
    subjectStats: subjectRows,
    productiveHours: productive,
    consistency: { ...consistencyBase, ...consistency },
    score: null,
  })
  const totalChange = comparison.find((r) => r.id === 'total')
  if (summary.completedSessions >= 3 && totalChange?.changePct != null && Math.abs(totalChange.changePct) >= 5) {
    insights.unshift({
      id: 'period-change', kind: 'insight',
      text: `You studied ${Math.abs(Math.round(totalChange.changePct))}% ${totalChange.changePct > 0 ? 'more' : 'less'} in this period than the previous ${period.isWeek ? 'week' : 'period'} (same elapsed days).`,
    })
  }
  const bestDay = daily.reduce((best, d) => (d.minutes > (best?.minutes || 0) ? d : best), null)
  if (summary.completedSessions >= 3 && bestDay?.minutes > 0) {
    insights.push({
      id: 'best-day', kind: 'insight',
      text: `Your best study day was ${bestDay.label} with ${formatMinutes(bestDay.minutes)} of focused time.`,
    })
  }
  const tasksDoneInPeriod = daily.reduce((sum, d) => sum + d.tasksCompleted, 0)
  if (tasksDoneInPeriod > 0) {
    insights.push({
      id: 'tasks-done', kind: 'insight',
      text: `You completed ${tasksDoneInPeriod} study task${tasksDoneInPeriod === 1 ? '' : 's'} in this period.`,
    })
  }

  return {
    period,
    generatedAt: new Date().toISOString(),
    summary,
    comparison,
    comparisonNote: period.elapsedDays < period.days
      ? `Compared with the same ${period.elapsedDays} elapsed day${period.elapsedDays === 1 ? '' : 's'} of the previous ${period.isWeek ? 'week' : 'period'}.`
      : `Compared with the previous ${period.isWeek ? 'week' : 'period'} (${formatDateKey(period.prevStart, { day: 'numeric', month: 'short' })} – ${formatDateKey(period.prevEnd, { day: 'numeric', month: 'short' })}).`,
    chartSeries,
    chartView,
    weeklyTotalMinutes: sumMinutes(completedIn(normalized, period.start, period.end)),
    subjectRows,
    mostStudied,
    leastStudied,
    daily,
    consistency,
    achievements,
    insights: insights.slice(0, 7),
    productive,
    goalRows: outcomes.rows,
    sessionRows: normalized.filter((s) => s.dateKey >= period.start && s.dateKey <= period.end),
    hasData: summary.completedSessions > 0 || summary.goalsDue > 0,
  }
}

/** Overview shortcut: this week's report summary from the same engine. */
export function weeklyReportSummary({ sessions, goals = [], subjects = [], tasks = [], today = todayKey() }) {
  const period = resolveReportPeriod('this-week', { today })
  const report = buildReport({ sessions, goals, subjects, tasks, period, today })
  const totalChange = report.comparison.find((r) => r.id === 'total')
  return {
    totalMinutes: report.summary.totalMinutes,
    goalsAchieved: report.summary.goalsAchieved,
    goalsDue: report.summary.goalsDue,
    goalCompletionRate: report.summary.goalCompletionRate,
    changePct: totalChange?.changePct ?? null,
    activeDays: report.summary.activeDays,
    period,
  }
}

export const reportFilename = (report, ext) =>
  `focusflow-report-${report.period.start}-to-${report.period.end}.${ext}`
