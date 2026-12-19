// Study activity series: daily buckets + weekly/monthly aggregation.
// Every bucket carries focused minutes, completed session count and the
// daily goal target, plus the previous period aligned by position.

import { addDays, completedIn, enumerateDays, weekStartKey } from './calculateStudyTime.js'
import { parseDateKey } from '../time.js'

const dayLabel = (key) => parseDateKey(key).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const weekdayLabel = (key) => parseDateKey(key).toLocaleDateString('en-IN', { weekday: 'short' })

export function dailySeries(filteredSessions, goals, range, { subjectId = 'all' } = {}) {
  const byDate = new Map()
  for (const s of completedIn(filteredSessions, range.start, range.end)) {
    const row = byDate.get(s.dateKey) || { minutes: 0, sessions: 0 }
    row.minutes += s.minutes
    row.sessions += 1
    byDate.set(s.dateKey, row)
  }
  const prevByDate = new Map()
  for (const s of completedIn(filteredSessions, range.prevStart, range.prevEnd)) {
    prevByDate.set(s.dateKey, (prevByDate.get(s.dateKey) || 0) + s.minutes)
  }
  const targetByDate = new Map()
  for (const g of goals || []) {
    if (subjectId !== 'all' && g.subjectId !== subjectId) continue
    targetByDate.set(g.date, (targetByDate.get(g.date) || 0) + (g.targetMinutes || 0))
  }
  return enumerateDays(range.start, range.end).map((dateKey, i) => {
    const row = byDate.get(dateKey) || { minutes: 0, sessions: 0 }
    const prevKey = addDays(range.prevStart, i)
    return {
      dateKey,
      label: range.days <= 7 ? weekdayLabel(dateKey) : dayLabel(dateKey),
      fullLabel: `${weekdayLabel(dateKey)}, ${dayLabel(dateKey)}`,
      minutes: Math.round(row.minutes * 10) / 10,
      hours: Math.round((row.minutes / 60) * 100) / 100,
      sessions: row.sessions,
      targetMinutes: targetByDate.get(dateKey) || 0,
      targetHours: Math.round(((targetByDate.get(dateKey) || 0) / 60) * 100) / 100,
      prevMinutes: Math.round((prevByDate.get(prevKey) || 0) * 10) / 10,
      prevHours: Math.round(((prevByDate.get(prevKey) || 0) / 60) * 100) / 100,
    }
  })
}

function bucketKey(dateKey, view) {
  if (view === 'weekly') return weekStartKey(dateKey)
  if (view === 'monthly') return `${dateKey.slice(0, 8)}01`
  return dateKey
}

function bucketLabel(key, view) {
  if (view === 'weekly') return `Wk ${dayLabel(key)}`
  if (view === 'monthly') return parseDateKey(key).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
  return dayLabel(key)
}

/** Aggregate a daily series into daily/weekly/monthly chart rows. */
export function aggregateSeries(daily, view = 'daily') {
  if (view === 'daily') return daily
  const buckets = new Map()
  for (const row of daily) {
    const key = bucketKey(row.dateKey, view)
    const b = buckets.get(key) || {
      dateKey: key, label: bucketLabel(key, view), fullLabel: bucketLabel(key, view),
      minutes: 0, sessions: 0, targetMinutes: 0, prevMinutes: 0,
    }
    b.minutes += row.minutes
    b.sessions += row.sessions
    b.targetMinutes += row.targetMinutes
    b.prevMinutes += row.prevMinutes
    buckets.set(key, b)
  }
  return [...buckets.values()].map((b) => ({
    ...b,
    minutes: Math.round(b.minutes * 10) / 10,
    hours: Math.round((b.minutes / 60) * 100) / 100,
    targetHours: Math.round((b.targetMinutes / 60) * 100) / 100,
    prevHours: Math.round((b.prevMinutes / 60) * 100) / 100,
  }))
}

export function calculateStudyTrends(filteredSessions, goals, range, filters = {}, view = 'daily') {
  return aggregateSeries(dailySeries(filteredSessions, goals, range, filters), view)
}
