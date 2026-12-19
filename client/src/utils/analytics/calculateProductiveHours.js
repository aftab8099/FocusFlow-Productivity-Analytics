// "When You're Most Productive" — from actual session START timestamps.
// A session's full duration is attributed to the hour/period it started in.

import { completedIn } from './calculateStudyTime.js'

export const DAY_PERIODS = [
  { id: 'early-morning', label: 'Early Morning', rangeLabel: '4 AM – 8 AM', hours: [4, 5, 6, 7] },
  { id: 'morning', label: 'Morning', rangeLabel: '8 AM – 12 PM', hours: [8, 9, 10, 11] },
  { id: 'afternoon', label: 'Afternoon', rangeLabel: '12 PM – 5 PM', hours: [12, 13, 14, 15, 16] },
  { id: 'evening', label: 'Evening', rangeLabel: '5 PM – 9 PM', hours: [17, 18, 19, 20] },
  { id: 'night', label: 'Night', rangeLabel: '9 PM – 4 AM', hours: [21, 22, 23, 0, 1, 2, 3] },
]

export const MIN_SESSIONS_FOR_PATTERNS = 3

export function formatHour(hour) {
  if (hour === 0) return '12 AM'
  if (hour === 12) return '12 PM'
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`
}

export function calculateProductiveHours(filteredSessions, range) {
  const current = completedIn(filteredSessions, range.start, range.end)
  const byHour = Array.from({ length: 24 }, (_, hour) => ({
    hour, label: formatHour(hour), minutes: 0, sessions: 0,
  }))
  for (const s of current) {
    byHour[s.startHour].minutes += s.minutes
    byHour[s.startHour].sessions += 1
  }
  const periods = DAY_PERIODS.map((p) => {
    const minutes = p.hours.reduce((sum, h) => sum + byHour[h].minutes, 0)
    const sessions = p.hours.reduce((sum, h) => sum + byHour[h].sessions, 0)
    return {
      ...p, minutes, sessions,
      avgSessionMinutes: sessions > 0 ? minutes / sessions : 0,
    }
  })
  const enoughData = current.length >= MIN_SESSIONS_FOR_PATTERNS
  const bestHour = enoughData
    ? byHour.reduce((best, h) => (h.minutes > (best?.minutes || 0) ? h : best), null)
    : null
  const bestPeriod = enoughData
    ? periods.reduce((best, p) => (p.minutes > (best?.minutes || 0) ? p : best), null)
    : null
  return { byHour, periods, enoughData, sessionCount: current.length, bestHour, bestPeriod }
}
