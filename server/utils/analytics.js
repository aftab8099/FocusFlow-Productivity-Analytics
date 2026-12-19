// Server-side analytics — same formulas as the Phase 4 client engine.
// Date attribution: a session belongs to the LOCAL date of its endTime.
// Clients pass tzOffsetMinutes (e.g. 330 for IST) so day boundaries match
// the student's timezone, not the server's.

export function localKey(date, tzOffsetMinutes = 0) {
  const shifted = new Date(new Date(date).getTime() + tzOffsetMinutes * 60000)
  return shifted.toISOString().slice(0, 10)
}
export function addDaysKey(key, days) {
  const d = new Date(`${key}T00:00:00.000Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
export function diffDays(start, end) {
  return Math.round((new Date(`${end}T00:00:00Z`) - new Date(`${start}T00:00:00Z`)) / 86400000) + 1
}
export function enumerateDays(start, end) {
  const days = []
  let cur = start
  for (let i = 0; i < 731 && cur <= end; i += 1) { days.push(cur); cur = addDaysKey(cur, 1) }
  return days
}
export function weekStartKey(key) {
  const d = new Date(`${key}T00:00:00.000Z`)
  const dow = (d.getUTCDay() + 6) % 7 // Monday = 0
  return addDaysKey(key, -dow)
}
export function resolveRange(query, tz) {
  const today = localKey(new Date(), tz)
  let end = /^\d{4}-\d{2}-\d{2}$/.test(query.end || '') ? query.end : today
  let start = /^\d{4}-\d{2}-\d{2}$/.test(query.start || '') ? query.start : addDaysKey(end, -29)
  if (start > end) [start, end] = [end, start]
  return { start, end, today }
}
export const pctChange = (cur, prev) => (prev > 0 ? ((cur - prev) / prev) * 100 : null)

export function normalize(sessions, tz) {
  const seen = new Set()
  return sessions.filter((s) => {
    const key = s.clientId || String(s._id)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }).map((s) => ({
    id: s.clientId || String(s._id),
    subjectId: s.subjectClientId || null,
    subjectName: s.subjectName,
    type: s.sessionType,
    status: s.status,
    minutes: (s.actualDuration || 0) / 60000,
    dateKey: localKey(s.endTime, tz),
    startHour: new Date(new Date(s.startTime).getTime() + tz * 60000).getUTCHours(),
  }))
}
export const completedIn = (list, start, end) =>
  list.filter((s) => s.status === 'completed' && s.dateKey >= start && s.dateKey <= end)
export const skippedIn = (list, start, end) =>
  list.filter((s) => s.status === 'skipped' && s.dateKey >= start && s.dateKey <= end)
export const sumMinutes = (list) => list.reduce((sum, s) => sum + s.minutes, 0)

/** Goal outcomes derived from completed sessions (subject + date), never stored. */
export function goalOutcomes(goals, sessions, { start, end, today }) {
  const dueEnd = end > today ? today : end
  const due = goals.filter((g) => g.date >= start && g.date <= dueEnd)
  const completed = sessions.filter((s) => s.status === 'completed')
  let achieved = 0
  let targetMinutes = 0
  for (const goal of due) {
    targetMinutes += goal.targetMinutes
    const actual = completed
      .filter((s) => s.dateKey === goal.date &&
        ((goal.subjectClientId && s.subjectId === goal.subjectClientId) ||
          (!s.subjectId && s.subjectName === goal.subjectName)))
      .reduce((sum, s) => sum + s.minutes, 0)
    if (actual >= goal.targetMinutes) achieved += 1
  }
  return {
    due: due.length, achieved, targetMinutes,
    rate: due.length ? (achieved / due.length) * 100 : null,
  }
}

export function goalProgress(goal, sessions, tz) {
  const actual = normalize(sessions, tz)
    .filter((s) => s.status === 'completed' && s.dateKey === goal.date &&
      ((goal.subjectClientId && s.subjectId === goal.subjectClientId)))
    .reduce((sum, s) => sum + s.minutes, 0)
  const actualMinutes = Math.round(actual * 100) / 100
  return {
    actualMinutes,
    remainingMinutes: Math.max(0, goal.targetMinutes - actualMinutes),
    progress: Math.min(100, (actualMinutes / goal.targetMinutes) * 100),
    achieved: actualMinutes >= goal.targetMinutes,
  }
}

export function productivityScore(sessions, goals, { start, end, today }) {
  const completed = completedIn(sessions, start, end)
  if (completed.length < 3) {
    return { score: null, reason: 'insufficient', completedSessions: completed.length, factors: [] }
  }
  const elapsedEnd = end > today ? today : end
  const elapsedDays = elapsedEnd >= start ? diffDays(start, elapsedEnd) : 0
  const active = new Set(completed.filter((s) => s.dateKey <= elapsedEnd).map((s) => s.dateKey))
  const skipped = skippedIn(sessions, start, end)
  const goalResult = goalOutcomes(goals, sessions, { start, end, today })
  const weekStart = weekStartKey(today)
  const weekEnd = addDaysKey(weekStart, 6)
  const weekActual = sumMinutes(completedIn(sessions, weekStart, weekEnd))
  const weekTarget = goalOutcomes(goals, sessions, { start: weekStart, end: weekEnd, today }).targetMinutes

  const raw = [
    { id: 'goals', label: 'Goal completion', weight: 40, value: goalResult.rate },
    { id: 'consistency', label: 'Study consistency', weight: 30, value: elapsedDays ? (active.size / elapsedDays) * 100 : null },
    { id: 'sessions', label: 'Session completion', weight: 20, value: (completed.length + skipped.length) ? (completed.length / (completed.length + skipped.length)) * 100 : null },
    { id: 'weekly', label: 'Weekly target', weight: 10, value: weekTarget > 0 ? Math.min(100, (weekActual / weekTarget) * 100) : null },
  ]
  const available = raw.filter((f) => f.value != null)
  const totalWeight = available.reduce((sum, f) => sum + f.weight, 0)
  const factors = raw.map((f) => ({
    ...f,
    effectiveWeight: f.value == null ? 0 : (f.weight / totalWeight) * 100,
    contribution: f.value == null ? 0 : (f.value * f.weight) / totalWeight,
  }))
  const score = Math.max(0, Math.min(100, factors.reduce((sum, f) => sum + f.contribution, 0)))
  return { score: Math.round(score * 100) / 100, factors, completedSessions: completed.length }
}
