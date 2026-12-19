import { localDateKey, todayKey } from '@/utils/time'
import { sessionMatchesSubject, subjectById } from '@/utils/subjectUtils'

/**
 * Goal progress is DERIVED, never stored.
 *
 * Single source of truth = completed focus sessions (sessionService).
 * A goal's actual minutes are computed on the fly from sessions whose
 * subject matches the goal's subject and whose local endedAt date equals
 * the goal date. Breaks are never recorded; skipped/incomplete sessions and
 * duplicate ids never count. Saved stopwatch sessions count (they are
 * completed focus); unsaved stopwatch time is never recorded at all.
 */

export const PRIORITIES = ['Low', 'Medium', 'High']

export function completedFocusSessions(sessions) {
  const seen = new Set()
  return (sessions || []).filter((s) => {
    if (!s || s.status !== 'completed' || !s.id || seen.has(s.id)) return false
    if (s.mode === 'shortBreak' || s.mode === 'longBreak') return false // breaks never count
    seen.add(s.id)
    return true
  })
}

export function actualMinutesForGoal(goal, sessions, subjects) {
  const subject = subjectById(subjects, goal.subjectId)
  const ms = completedFocusSessions(sessions)
    .filter((s) => localDateKey(s.endedAt) === goal.date && sessionMatchesSubject(s, subject))
    .reduce((sum, s) => sum + (s.actualDurationMs || 0), 0)
  return ms / 60000
}

/** Returns the goal enriched with derived progress fields. */
export function deriveGoal(goal, sessions, subjects, today = todayKey()) {
  const actualMinutes = actualMinutesForGoal(goal, sessions, subjects)
  const targetMinutes = Math.max(1, goal.targetMinutes || 1)
  const progress = Math.min(100, (actualMinutes / targetMinutes) * 100)
  const achieved = actualMinutes >= targetMinutes
  const state = achieved
    ? 'Goal Achieved'
    : goal.date < today
      ? 'Overdue'
      : actualMinutes > 0
        ? 'In Progress'
        : 'Not Started'
  return {
    ...goal,
    subject: subjectById(subjects, goal.subjectId),
    actualMinutes,
    remainingMinutes: Math.max(0, targetMinutes - actualMinutes),
    progress,
    achieved,
    state,
  }
}

export const deriveGoals = (goals, sessions, subjects, today) =>
  goals.map((g) => deriveGoal(g, sessions, subjects, today))

/**
 * Daily statistics for one date. Completed time comes straight from
 * sessions (never by summing goal progress), so multiple goals for the same
 * subject cannot double-count study time.
 */
export function dailyStats(goals, sessions, subjects, date = todayKey()) {
  const dayGoals = goals.filter((g) => g.date === date)
  const targetMinutes = dayGoals.reduce((sum, g) => sum + (g.targetMinutes || 0), 0)
  const completedMs = completedFocusSessions(sessions)
    .filter((s) => localDateKey(s.endedAt) === date)
    .reduce((sum, s) => sum + (s.actualDurationMs || 0), 0)
  const completedMinutes = completedMs / 60000
  return {
    date,
    goalCount: dayGoals.length,
    targetMinutes,
    completedMinutes,
    remainingMinutes: Math.max(0, targetMinutes - completedMinutes),
    completionPct: targetMinutes > 0 ? Math.min(100, (completedMinutes / targetMinutes) * 100) : 0,
  }
}

/** Subject-wise target vs actual for one date (dashboard + subject stats). */
export function subjectProgressForDate(goals, sessions, subjects, date = todayKey()) {
  const rows = new Map()
  const ensure = (subject) => {
    if (!rows.has(subject.id)) {
      rows.set(subject.id, { subject, targetMinutes: 0, actualMinutes: 0, goalCount: 0 })
    }
    return rows.get(subject.id)
  }
  for (const g of goals.filter((x) => x.date === date)) {
    const subject = subjectById(subjects, g.subjectId)
    if (!subject) continue
    const row = ensure(subject)
    row.targetMinutes += g.targetMinutes || 0
    row.goalCount += 1
  }
  for (const s of completedFocusSessions(sessions).filter((x) => localDateKey(x.endedAt) === date)) {
    const subject = subjects.find((sub) => sessionMatchesSubject(s, sub))
    if (!subject) continue
    ensure(subject).actualMinutes += (s.actualDurationMs || 0) / 60000
  }
  return [...rows.values()]
    .map((r) => ({
      ...r,
      progress: r.targetMinutes > 0 ? Math.min(100, (r.actualMinutes / r.targetMinutes) * 100) : 0,
    }))
    .sort((a, b) => b.targetMinutes - a.targetMinutes || b.actualMinutes - a.actualMinutes)
}

export function filterAndSortGoals(derived, { search = '', subjectId = 'all', priority = 'all', date = '', status = 'all', sort = 'newest' } = {}) {
  const q = search.trim().toLowerCase()
  const filtered = derived.filter((g) => {
    if (q && !g.title.toLowerCase().includes(q)) return false
    if (subjectId !== 'all' && g.subjectId !== subjectId) return false
    if (priority !== 'all' && g.priority !== priority) return false
    if (date && g.date !== date) return false
    if (status !== 'all' && g.state !== status) return false
    return true
  })
  const by = {
    newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    progress: (a, b) => b.progress - a.progress,
    target: (a, b) => b.targetMinutes - a.targetMinutes,
  }
  return filtered.sort(by[sort] || by.newest)
}

export const GOAL_TEMPLATES = [
  {
    id: 'daily-2h', name: 'Daily 2-Hour Study Plan', desc: 'A light, sustainable daily routine',
    items: [
      { subjectName: 'Mathematics', title: 'Mathematics practice', targetMinutes: 60, priority: 'Medium' },
      { subjectName: 'Programming', title: 'Coding practice', targetMinutes: 60, priority: 'Medium' },
    ],
  },
  {
    id: 'daily-4h', name: 'Daily 4-Hour Study Plan', desc: 'Balanced focus across three subjects',
    items: [
      { subjectName: 'Mathematics', title: 'Mathematics deep work', targetMinutes: 90, priority: 'High' },
      { subjectName: 'Physics', title: 'Physics concepts', targetMinutes: 60, priority: 'Medium' },
      { subjectName: 'Programming', title: 'Programming build time', targetMinutes: 90, priority: 'High' },
    ],
  },
  {
    id: 'daily-6h', name: 'Daily 6-Hour Study Plan', desc: 'A serious full study day',
    items: [
      { subjectName: 'Mathematics', title: 'Mathematics marathon', targetMinutes: 120, priority: 'High' },
      { subjectName: 'Physics', title: 'Physics problem set', targetMinutes: 90, priority: 'High' },
      { subjectName: 'Chemistry', title: 'Chemistry revision', targetMinutes: 60, priority: 'Medium' },
      { subjectName: 'Programming', title: 'Programming project', targetMinutes: 90, priority: 'Medium' },
    ],
  },
  {
    id: 'exam-prep', name: 'Exam Preparation Plan', desc: 'Revision-heavy plan for exam weeks',
    items: [
      { subjectName: 'Mathematics', title: 'Maths revision + mock questions', targetMinutes: 120, priority: 'High' },
      { subjectName: 'Physics', title: 'Physics formula revision', targetMinutes: 90, priority: 'High' },
      { subjectName: 'Chemistry', title: 'Chemistry notes revision', targetMinutes: 90, priority: 'Medium' },
      { subjectName: 'English', title: 'English reading & writing', targetMinutes: 60, priority: 'Low' },
    ],
  },
  {
    id: 'coding-practice', name: 'Coding Practice Plan', desc: 'DSA + building, every day',
    items: [
      { subjectName: 'Programming', title: 'DSA problem solving', targetMinutes: 120, priority: 'High' },
      { subjectName: 'Programming', title: 'Build a project feature', targetMinutes: 60, priority: 'Medium' },
      { subjectName: 'Mathematics', title: 'Logic & aptitude practice', targetMinutes: 60, priority: 'Low' },
    ],
  },
]
