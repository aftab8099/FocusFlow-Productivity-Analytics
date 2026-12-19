// Subject-wise analytics from actual sessions + goals due in range.

import { completedIn, goalOutcomes, sumMinutes } from './calculateStudyTime.js'

/**
 * One row per known subject (plus orphan snapshot subjects from deleted
 * subjects), including zero-activity subjects so the UI can show them
 * cleanly instead of hiding them.
 */
export function calculateSubjectStats(filteredSessions, goals, subjects, range, filters = {}) {
  const current = completedIn(filteredSessions, range.start, range.end)
  const totalMinutes = sumMinutes(current)
  const outcomes = goalOutcomes(goals, filteredSessions, { ...range, subjectId: 'all' })

  const rows = new Map()
  const ensure = (id, name, subject) => {
    if (!rows.has(id)) {
      rows.set(id, {
        subjectId: id, name, subject: subject || null,
        color: subject?.color || '#6b7280',
        minutes: 0, sessions: 0, lastSessionAt: null, bestDayMinutes: 0,
        assignedMinutes: 0, goalsDue: 0, goalsAchieved: 0, _byDay: new Map(),
      })
    }
    return rows.get(id)
  }
  for (const sub of subjects || []) ensure(sub.id, sub.name, sub)
  for (const s of current) {
    const row = ensure(s.subjectId, s.subjectName, s.subject)
    row.minutes += s.minutes
    row.sessions += 1
    if (!row.lastSessionAt || s.endedAt > row.lastSessionAt) row.lastSessionAt = s.endedAt
    row._byDay.set(s.dateKey, (row._byDay.get(s.dateKey) || 0) + s.minutes)
  }
  for (const g of outcomes.rows) {
    const sub = (subjects || []).find((x) => x.id === g.subjectId) || null
    const row = ensure(g.subjectId, sub?.name || 'Other', sub)
    row.assignedMinutes += g.targetMinutes || 0
    row.goalsDue += 1
    if (g.achieved) row.goalsAchieved += 1
  }

  return [...rows.values()]
    .map(({ _byDay, ...row }) => ({
      ...row,
      hours: row.minutes / 60,
      avgSessionMinutes: row.sessions > 0 ? row.minutes / row.sessions : 0,
      sharePct: totalMinutes > 0 ? (row.minutes / totalMinutes) * 100 : 0,
      goalCompletionPct: row.goalsDue > 0 ? (row.goalsAchieved / row.goalsDue) * 100 : null,
      bestDayMinutes: _byDay.size ? Math.max(..._byDay.values()) : 0,
    }))
    .filter((row) => !filters.subjectId || filters.subjectId === 'all' || row.subjectId === filters.subjectId)
    .sort((a, b) => b.minutes - a.minutes || b.assignedMinutes - a.assignedMinutes || a.name.localeCompare(b.name))
}
