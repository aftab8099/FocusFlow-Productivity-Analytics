// Analytics core (Phase 4): date ranges + session normalization + totals.
//
// Single source of truth = real session records (sessionService) and goals
// (plannerService). Nothing here reads localStorage or invents data; every
// function is pure so it can be unit-tested and reused by Analytics and
// Overview identically.
//
// Date attribution (consistent with Phase 3):
// - A session belongs to the LOCAL date of its endedAt timestamp.
// - Productive-hours uses the LOCAL hour of startedAt.
// - Weeks start on Monday.

import { localDateKey, parseDateKey, todayKey } from '../time.js'
import { sessionMatchesSubject, canonicalName } from '../subjectUtils.js'

export const SESSION_TYPES = ['Pomodoro', 'Custom', 'Stopwatch']

export function addDays(key, days) {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + days)
  return localDateKey(d)
}

/** Inclusive day count between two YYYY-MM-DD keys (start <= end). */
export function diffDays(startKey, endKey) {
  const ms = parseDateKey(endKey) - parseDateKey(startKey)
  return Math.round(ms / 86400000) + 1
}

export function enumerateDays(startKey, endKey) {
  const days = []
  let cur = startKey
  // Safety cap: never enumerate more than ~2 years of days.
  for (let i = 0; i < 731 && cur <= endKey; i += 1) {
    days.push(cur)
    cur = addDays(cur, 1)
  }
  return days
}

/** Monday of the week containing `key`. */
export function weekStartKey(key) {
  const d = parseDateKey(key)
  const offset = (d.getDay() + 6) % 7 // Mon=0
  d.setDate(d.getDate() - offset)
  return localDateKey(d)
}

export const RANGE_PRESETS = [
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'month', label: 'This month' },
  { id: 'custom', label: 'Custom range' },
]

/**
 * Resolve a preset/custom selection into { start, end, prevStart, prevEnd,
 * days, elapsedDays, label }. Previous period = equal-length period
 * immediately before the selected range. elapsedDays caps the range at
 * today (future days never dilute averages).
 */
export function resolveRange(preset, custom = {}, today = todayKey()) {
  let start
  let end = today
  let label
  if (preset === '7d') { start = addDays(today, -6); label = 'Last 7 days' }
  else if (preset === '30d') { start = addDays(today, -29); label = 'Last 30 days' }
  else if (preset === '90d') { start = addDays(today, -89); label = 'Last 90 days' }
  else if (preset === 'month') { start = `${today.slice(0, 8)}01`; label = 'This month' }
  else {
    start = custom.start || addDays(today, -6)
    end = custom.end || today
    if (end < start) [start, end] = [end, start]
    label = 'Custom range'
  }
  const days = diffDays(start, end)
  const prevEnd = addDays(start, -1)
  const prevStart = addDays(prevEnd, -(days - 1))
  const elapsedEnd = end > today ? today : end
  const elapsedDays = elapsedEnd >= start ? diffDays(start, elapsedEnd) : 0
  return { preset, start, end, prevStart, prevEnd, days, elapsedDays, label, today }
}

export function validateCustomRange(custom, today = todayKey()) {
  if (!custom?.start || !custom?.end) return 'Choose both a start and an end date.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(custom.start) || !/^\d{4}-\d{2}-\d{2}$/.test(custom.end)) {
    return 'Dates must be valid calendar dates.'
  }
  if (custom.end < custom.start) return 'End date cannot be before the start date.'
  if (custom.start > today) return 'Start date cannot be in the future.'
  if (diffDays(custom.start, custom.end) > 366) return 'Custom range can be at most 366 days.'
  return null
}

function normalizeType(session) {
  if (SESSION_TYPES.includes(session.type)) return session.type
  if (session.mode === 'custom') return 'Custom'
  if (session.mode === 'stopwatch') return 'Stopwatch'
  return 'Pomodoro'
}

/**
 * Validate + dedupe raw session records and attach derived fields.
 * Invalid/incomplete records and break records are ignored. Skipped
 * sessions are kept (they feed the interruption rate) but never count as
 * focused time.
 */
export function normalizeSessions(sessions, subjects = []) {
  const seen = new Set()
  const out = []
  for (const s of sessions || []) {
    if (!s || !s.id || seen.has(s.id)) continue
    if (s.status !== 'completed' && s.status !== 'skipped') continue
    if (s.mode === 'shortBreak' || s.mode === 'longBreak') continue
    const endedAt = new Date(s.endedAt)
    const durationMs = Number(s.actualDurationMs)
    if (Number.isNaN(endedAt.getTime()) || !Number.isFinite(durationMs) || durationMs <= 0) continue
    let startedAt = new Date(s.startedAt)
    if (Number.isNaN(startedAt.getTime())) startedAt = new Date(endedAt.getTime() - durationMs)
    seen.add(s.id)
    const subject = subjects.find((sub) => sessionMatchesSubject(s, sub)) || null
    const snapshotName = s.subjectName || s.subject || 'Other'
    out.push({
      id: s.id,
      status: s.status,
      type: normalizeType(s),
      minutes: durationMs / 60000,
      dateKey: localDateKey(endedAt),
      startHour: startedAt.getHours(),
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      subjectId: subject ? subject.id : (s.subjectId || `name:${canonicalName(snapshotName)}`),
      subjectName: subject ? subject.name : snapshotName,
      subject,
    })
  }
  return out.sort((a, b) => a.endedAt.localeCompare(b.endedAt))
}

/** Apply subject/type filters (date filtering is separate, per metric). */
export function filterSessions(normalized, { subjectId = 'all', type = 'all' } = {}) {
  return normalized.filter((s) =>
    (subjectId === 'all' || s.subjectId === subjectId) &&
    (type === 'all' || s.type === type))
}

export const inRange = (dateKey, start, end) => dateKey >= start && dateKey <= end

export const completedIn = (sessions, start, end) =>
  sessions.filter((s) => s.status === 'completed' && inRange(s.dateKey, start, end))

export const skippedIn = (sessions, start, end) =>
  sessions.filter((s) => s.status === 'skipped' && inRange(s.dateKey, start, end))

export const sumMinutes = (sessions) => sessions.reduce((sum, s) => sum + s.minutes, 0)

/** Percentage change with zero-safe semantics: null = no meaningful base. */
export function pctChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / previous) * 100
}

/**
 * Goal outcomes for goals due in [start, end] (future-dated goals excluded
 * via `today`). A goal is achieved when completed filtered sessions for its
 * subject on its date reach the target — the same derived rule as Phase 3,
 * with the active subject/type filters applied.
 */
export function goalOutcomes(goals, filteredSessions, { start, end, today = todayKey(), subjectId = 'all' }) {
  const due = (goals || []).filter((g) =>
    inRange(g.date, start, end) && g.date <= today &&
    (subjectId === 'all' || g.subjectId === subjectId))
  const minutesBySubjectDate = new Map()
  for (const s of filteredSessions) {
    if (s.status !== 'completed') continue
    const key = `${s.subjectId}|${s.dateKey}`
    minutesBySubjectDate.set(key, (minutesBySubjectDate.get(key) || 0) + s.minutes)
  }
  const rows = due.map((g) => {
    const actualMinutes = minutesBySubjectDate.get(`${g.subjectId}|${g.date}`) || 0
    return { ...g, actualMinutes, achieved: actualMinutes >= Math.max(1, g.targetMinutes || 1) }
  })
  const achieved = rows.filter((g) => g.achieved).length
  return {
    due: rows.length,
    achieved,
    rate: rows.length > 0 ? (achieved / rows.length) * 100 : null,
    targetMinutes: rows.reduce((sum, g) => sum + (g.targetMinutes || 0), 0),
    rows,
  }
}

/**
 * Headline totals for a range + its previous period.
 * Average daily = total / calendar days in range up to today (elapsedDays),
 * never divided by active days only.
 */
export function calculateStudyTime(filteredSessions, goals, range, filters = {}) {
  const current = completedIn(filteredSessions, range.start, range.end)
  const previous = completedIn(filteredSessions, range.prevStart, range.prevEnd)
  const totalMinutes = sumMinutes(current)
  const prevTotalMinutes = sumMinutes(previous)
  const goalsNow = goalOutcomes(goals, filteredSessions, { ...range, subjectId: filters.subjectId })
  const goalsPrev = goalOutcomes(goals, filteredSessions, {
    start: range.prevStart, end: range.prevEnd, today: range.today, subjectId: filters.subjectId,
  })
  return {
    totalMinutes,
    prevTotalMinutes,
    totalChangePct: pctChange(totalMinutes, prevTotalMinutes),
    avgDailyMinutes: range.elapsedDays > 0 ? totalMinutes / range.elapsedDays : 0,
    prevAvgDailyMinutes: range.days > 0 ? prevTotalMinutes / range.days : 0,
    completedSessions: current.length,
    prevCompletedSessions: previous.length,
    avgSessionMinutes: current.length > 0 ? totalMinutes / current.length : 0,
    skippedSessions: skippedIn(filteredSessions, range.start, range.end).length,
    goalCompletionRate: goalsNow.rate,
    prevGoalCompletionRate: goalsPrev.rate,
    goalsDue: goalsNow.due,
    goalsAchieved: goalsNow.achieved,
  }
}
