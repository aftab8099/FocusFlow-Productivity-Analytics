// Consistency: active days, streaks, goal-achieved days, heatmap data.
// Breaks never count (they are not recorded as sessions at all).

import {
  addDays, completedIn, enumerateDays, goalOutcomes, inRange, sumMinutes,
} from './calculateStudyTime.js'

export function activeDaySet(filteredSessions, start, end) {
  return new Set(completedIn(filteredSessions, start, end).map((s) => s.dateKey))
}

/**
 * Current streak: consecutive active days ending today — or ending
 * yesterday if today has no session yet, so an unfinished today does not
 * unfairly break the streak. Bounded below by `floorKey`.
 */
export function currentStreak(activeDays, today, floorKey) {
  let cursor = activeDays.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (cursor >= floorKey && activeDays.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function longestStreak(activeDays, start, end) {
  let best = 0
  let run = 0
  for (const day of enumerateDays(start, end)) {
    run = activeDays.has(day) ? run + 1 : 0
    if (run > best) best = run
  }
  return best
}

export function calculateConsistency(filteredSessions, goals, range, filters = {}) {
  const elapsedEnd = range.end > range.today ? range.today : range.end
  const active = activeDaySet(filteredSessions, range.start, elapsedEnd)
  const outcomes = goalOutcomes(goals, filteredSessions, { ...range, subjectId: filters.subjectId })

  // A "goal day achieved" = at least one goal due that day and every goal
  // due that day achieved.
  const byDay = new Map()
  for (const g of outcomes.rows) {
    const row = byDay.get(g.date) || { due: 0, achieved: 0 }
    row.due += 1
    if (g.achieved) row.achieved += 1
    byDay.set(g.date, row)
  }
  const goalDaysAchieved = [...byDay.values()].filter((d) => d.due > 0 && d.achieved === d.due).length

  const totalMinutes = sumMinutes(completedIn(filteredSessions, range.start, range.end))
  const last28Active = activeDaySet(filteredSessions, addDays(range.today, -27), range.today)
  const last28 = enumerateDays(addDays(range.today, -27), range.today)
    .map((dateKey) => ({ dateKey, active: last28Active.has(dateKey) }))

  return {
    activeDays: active.size,
    elapsedDays: range.elapsedDays,
    noStudyDays: Math.max(0, range.elapsedDays - active.size),
    consistencyPct: range.elapsedDays > 0 ? (active.size / range.elapsedDays) * 100 : 0,
    currentStreak: currentStreak(activeDaySet(filteredSessions, addDays(range.today, -364), range.today), range.today, range.start),
    longestStreak: longestStreak(active, range.start, elapsedEnd),
    avgWeeklyMinutes: range.elapsedDays > 0 ? totalMinutes / (range.elapsedDays / 7) : 0,
    goalDaysAchieved,
    goalDaysTotal: byDay.size,
    last28,
  }
}

export const HEATMAP_THRESHOLDS = [
  { id: 'none', label: 'No activity', max: 0 },
  { id: 'low', label: 'Low (1–29m)', max: 29 },
  { id: 'medium', label: 'Medium (30–89m)', max: 89 },
  { id: 'high', label: 'High (90m+)', max: Infinity },
]

export function heatmapLevel(minutes) {
  if (!minutes || minutes <= 0) return 'none'
  if (minutes < 30) return 'low'
  if (minutes < 90) return 'medium'
  return 'high'
}

/**
 * One month of heatmap cells (Monday-first weeks). Respects subject/type
 * filters; month navigation is independent of the selected date range.
 */
export function heatmapMonth(filteredSessions, year, monthIndex, today) {
  const first = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const last = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`
  const byDate = new Map()
  for (const s of completedIn(filteredSessions, first, last)) {
    const row = byDate.get(s.dateKey) || { minutes: 0, sessions: 0 }
    row.minutes += s.minutes
    row.sessions += 1
    byDate.set(s.dateKey, row)
  }
  const leadBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7 // Mon=0
  const cells = []
  for (let i = 0; i < leadBlanks; i += 1) cells.push(null)
  for (const dateKey of enumerateDays(first, last)) {
    const row = byDate.get(dateKey) || { minutes: 0, sessions: 0 }
    cells.push({
      dateKey,
      day: Number(dateKey.slice(8, 10)),
      minutes: Math.round(row.minutes * 10) / 10,
      sessions: row.sessions,
      level: heatmapLevel(row.minutes),
      isToday: dateKey === today,
      isFuture: dateKey > today,
    })
  }
  while (cells.length % 7 !== 0) cells.push(null)
  return { cells, first, last, inRangeCheck: (k) => inRange(k, first, last) }
}
