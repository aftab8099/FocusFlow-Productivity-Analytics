// Transparent productivity score, 0–100.
//
// Weighted factors:
//   Goal completion        40%  achieved / goals due in range
//   Study consistency      30%  active days / calendar days in range (to today)
//   Session completion     20%  completed / (completed + skipped) in range
//   Weekly target          10%  current-week actual / current-week goal target (capped)
//
// If a factor has no basis (no goals due, no sessions attempted, no weekly
// target), its weight is redistributed across the remaining factors and the
// UI discloses that. Fewer than 3 completed sessions in range =
// "Not enough data" instead of a misleading score.

import {
  addDays, completedIn, goalOutcomes, skippedIn, sumMinutes, weekStartKey,
} from './calculateStudyTime.js'
import { activeDaySet } from './calculateConsistency.js'

export const SCORE_WEIGHTS = { goals: 40, consistency: 30, sessions: 20, weekly: 10 }
export const MIN_SESSIONS_FOR_SCORE = 3

function scoreForWindow(filteredSessions, goals, { start, end, today, subjectId, weekStart, weekEnd }) {
  const completed = completedIn(filteredSessions, start, end)
  if (completed.length < MIN_SESSIONS_FOR_SCORE) {
    return { score: null, reason: 'insufficient', completedSessions: completed.length, factors: [] }
  }
  const elapsedEnd = end > today ? today : end
  const elapsedDays = elapsedEnd >= start
    ? Math.round((new Date(elapsedEnd) - new Date(start)) / 86400000) + 1
    : 0
  const active = activeDaySet(filteredSessions, start, elapsedEnd)
  const skipped = skippedIn(filteredSessions, start, end)
  const goalResult = goalOutcomes(goals, filteredSessions, { start, end, today, subjectId })

  const weekActual = sumMinutes(completedIn(filteredSessions, weekStart, weekEnd))
  const weekTarget = goalOutcomes(goals, filteredSessions, {
    start: weekStart, end: weekEnd, today, subjectId,
  }).targetMinutes

  const raw = [
    {
      id: 'goals', label: 'Goal completion', weight: SCORE_WEIGHTS.goals,
      value: goalResult.rate,
      detail: goalResult.due > 0 ? `${goalResult.achieved} of ${goalResult.due} goals achieved` : 'No goals due in this period',
    },
    {
      id: 'consistency', label: 'Study consistency', weight: SCORE_WEIGHTS.consistency,
      value: elapsedDays > 0 ? (active.size / elapsedDays) * 100 : null,
      detail: `${active.size} active of ${elapsedDays} days`,
    },
    {
      id: 'sessions', label: 'Session completion', weight: SCORE_WEIGHTS.sessions,
      value: (completed.length + skipped.length) > 0
        ? (completed.length / (completed.length + skipped.length)) * 100 : null,
      detail: `${completed.length} completed, ${skipped.length} skipped`,
    },
    {
      id: 'weekly', label: 'Weekly target', weight: SCORE_WEIGHTS.weekly,
      value: weekTarget > 0 ? Math.min(100, (weekActual / weekTarget) * 100) : null,
      detail: weekTarget > 0
        ? `${Math.round(weekActual)} of ${Math.round(weekTarget)} target minutes this week`
        : 'No goal target set for this week',
    },
  ]

  const available = raw.filter((f) => f.value != null && Number.isFinite(f.value))
  const totalWeight = available.reduce((sum, f) => sum + f.weight, 0)
  const factors = raw.map((f) => {
    const included = f.value != null && Number.isFinite(f.value) && totalWeight > 0
    const effectiveWeight = included ? (f.weight / totalWeight) * 100 : 0
    return {
      ...f,
      included,
      effectiveWeight,
      contribution: included ? (Math.min(100, Math.max(0, f.value)) * effectiveWeight) / 100 : 0,
    }
  })
  const score = totalWeight > 0
    ? Math.min(100, Math.max(0, factors.reduce((sum, f) => sum + f.contribution, 0)))
    : null
  return {
    score,
    reason: score == null ? 'insufficient' : 'ok',
    completedSessions: completed.length,
    factors,
    renormalized: available.length < raw.length,
  }
}

export function calculateProductivityScore(filteredSessions, goals, range, filters = {}) {
  const monday = weekStartKey(range.today)
  const current = scoreForWindow(filteredSessions, goals, {
    start: range.start, end: range.end, today: range.today,
    subjectId: filters.subjectId, weekStart: monday, weekEnd: range.today,
  })
  // Previous-period score: same formula over the previous range, with its
  // weekly factor measured on that period's final 7 days.
  const previous = scoreForWindow(filteredSessions, goals, {
    start: range.prevStart, end: range.prevEnd, today: range.today,
    subjectId: filters.subjectId,
    weekStart: addDays(range.prevEnd, -6), weekEnd: range.prevEnd,
  })
  return {
    ...current,
    previousScore: previous.score,
    change: current.score != null && previous.score != null ? current.score - previous.score : null,
  }
}
