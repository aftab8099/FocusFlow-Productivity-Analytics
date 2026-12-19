// Current week (Monday-start) vs the same elapsed days last week, so a
// half-finished week is never compared unfairly against a full week.

import {
  addDays, completedIn, diffDays, goalOutcomes, pctChange, sumMinutes, weekStartKey,
} from './calculateStudyTime.js'

function weekMetrics(filteredSessions, goals, start, end, today, subjectId) {
  const sessions = completedIn(filteredSessions, start, end)
  const totalMinutes = sumMinutes(sessions)
  const days = diffDays(start, end)
  const goalsResult = goalOutcomes(goals, filteredSessions, { start, end, today, subjectId })
  return {
    start, end, days,
    totalMinutes,
    sessions: sessions.length,
    avgDailyMinutes: days > 0 ? totalMinutes / days : 0,
    goalCompletionRate: goalsResult.rate,
    goalsDue: goalsResult.due,
    goalsAchieved: goalsResult.achieved,
    targetMinutes: goalsResult.targetMinutes,
  }
}

export function calculateWeeklyComparison(filteredSessions, goals, today, filters = {}) {
  const monday = weekStartKey(today)
  const prevMonday = addDays(monday, -7)
  const prevSameDay = addDays(today, -7)
  const current = weekMetrics(filteredSessions, goals, monday, today, today, filters.subjectId)
  const previous = weekMetrics(filteredSessions, goals, prevMonday, prevSameDay, today, filters.subjectId)
  const compare = (cur, prev) => ({
    current: cur, previous: prev, changePct: pctChange(cur, prev),
    direction: cur > prev ? 'up' : cur < prev ? 'down' : 'same',
  })
  return {
    current, previous,
    total: compare(current.totalMinutes, previous.totalMinutes),
    sessions: compare(current.sessions, previous.sessions),
    avgDaily: compare(current.avgDailyMinutes, previous.avgDailyMinutes),
    goalRate: (current.goalCompletionRate == null || previous.goalCompletionRate == null)
      ? { current: current.goalCompletionRate, previous: previous.goalCompletionRate, changePct: null, direction: 'same' }
      : compare(current.goalCompletionRate, previous.goalCompletionRate),
  }
}
