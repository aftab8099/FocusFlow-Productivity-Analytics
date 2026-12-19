// Pure gamification engine (Phase 7) — no DB access, fully unit-testable.
//
// Definitions (single source of truth, mirrored in the Phase 7 report):
// - A session counts only when completed: status !== 'skipped',
//   completed !== false, and it is not a break (mode/type matching /break/i).
//   Sessions are deduped by clientId/id/_id.
// - A session belongs to the calendar date of its end time IN THE USER'S
//   IANA timezone (Intl), e.g. 2026-12-18T19:00Z is 2026-12-19 in Asia/Kolkata.
// - Active day = a date key with >= 1 completed session. Current streak
//   counts back from today, or from yesterday if today has no session yet
//   (the streak is not broken until a full day is missed).
// - Weekly consistency = active days / elapsed days of the current
//   Monday-start week (Mon..today), as a percentage 0-100.
// - A goal is achieved when completed-session minutes for the goal's
//   subject on the goal's date >= targetMinutes (derived, never stored —
//   same rule as utils/analytics.js goalProgress).
// - Perfect week = a Monday-Sunday week (current week counts as soon as it
//   is met, future weeks never) whose total actual minutes >= the sum of
//   that week's goal targets, or >= dailyStudyTarget * 7 when the week has
//   no goals.
// - Streak achievements use the LONGEST streak ever, so they stay earned.

import { addDaysKey, diffDays, weekStartKey } from './analytics.js'

export { addDaysKey, weekStartKey }

const round2 = (n) => Math.round(n * 100) / 100

// ---------------------------------------------------------------- timezones
export function isValidTimezone(tz) {
  if (!tz || typeof tz !== 'string') return false
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

const dtfCache = new Map()
function formatter(tz) {
  const zone = isValidTimezone(tz) ? tz : 'Asia/Kolkata'
  if (!dtfCache.has(zone)) {
    dtfCache.set(zone, new Intl.DateTimeFormat('en-US', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }))
  }
  return dtfCache.get(zone)
}

/** Wall-clock parts of `date` in `tz`: { dateKey, weekday (0=Sun), time 'HH:mm', hour, minute } */
export function zonedParts(date, tz) {
  const parts = Object.fromEntries(
    formatter(tz).formatToParts(new Date(date)).map((p) => [p.type, p.value]),
  )
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`
  const hour = Number(parts.hour) % 24
  const minute = Number(parts.minute)
  return {
    dateKey,
    weekday: new Date(`${dateKey}T00:00:00.000Z`).getUTCDay(),
    time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    hour,
    minute,
  }
}

export const zonedDateKey = (date, tz) => zonedParts(date, tz).dateKey

// ------------------------------------------------------------------- levels
export const LEVELS = [
  { level: 1, name: 'Beginner', xp: 0 },
  { level: 2, name: 'Learner', xp: 100 },
  { level: 3, name: 'Focus Explorer', xp: 250 },
  { level: 4, name: 'Productivity Builder', xp: 500 },
  { level: 5, name: 'Focus Master', xp: 1000 },
  { level: 6, name: 'Productivity Champion', xp: 2000 },
]

export function levelForXp(totalXP) {
  const total = Math.max(0, Number(totalXP) || 0)
  let current = LEVELS[0]
  for (const l of LEVELS) if (total >= l.xp) current = l
  const next = LEVELS.find((l) => l.level === current.level + 1) || null
  return {
    total,
    level: current.level,
    levelName: current.name,
    currentLevelXp: current.xp,
    nextLevel: next ? next.level : null,
    nextLevelName: next ? next.name : null,
    nextLevelXp: next ? next.xp : null,
    xpToNext: next ? next.xp - total : 0,
    progressPct: next
      ? round2(((total - current.xp) / (next.xp - current.xp)) * 100)
      : 100,
  }
}

// -------------------------------------------------------------- achievements
// `current` is measured in the same unit as `target` (minutes for time ones).
export const ACHIEVEMENT_CATALOG = [
  { id: 'first-step', title: 'First Step', description: 'Complete your first study session.', icon: 'Footprints', category: 'sessions', target: 1 },
  { id: 'warrior-3', title: '3-Day Warrior', description: 'Reach a 3-day study streak.', icon: 'Flame', category: 'streak', target: 3 },
  { id: 'champion-7', title: '7-Day Champion', description: 'Reach a 7-day study streak.', icon: 'Trophy', category: 'streak', target: 7 },
  { id: 'legend-30', title: '30-Day Legend', description: 'Reach a 30-day study streak.', icon: 'Crown', category: 'streak', target: 30 },
  { id: 'first-hour', title: 'First Hour', description: 'Study for 60 minutes in total.', icon: 'Clock', category: 'time', target: 60 },
  { id: 'club-10h', title: '10-Hour Club', description: 'Study for 10 hours in total.', icon: 'Timer', category: 'time', target: 600 },
  { id: 'master-50h', title: '50-Hour Master', description: 'Study for 50 hours in total.', icon: 'Hourglass', category: 'time', target: 3000 },
  { id: 'legend-100h', title: '100-Hour Legend', description: 'Study for 100 hours in total.', icon: 'Medal', category: 'time', target: 6000 },
  { id: 'focus-starter', title: 'Focus Starter', description: 'Complete 5 study sessions.', icon: 'Target', category: 'sessions', target: 5 },
  { id: 'focus-master', title: 'Focus Master', description: 'Complete 50 study sessions.', icon: 'Crosshair', category: 'sessions', target: 50 },
  { id: 'productivity-pro', title: 'Productivity Pro', description: 'Complete 100 study sessions.', icon: 'Rocket', category: 'sessions', target: 100 },
  { id: 'goal-getter', title: 'Goal Getter', description: 'Achieve your first daily goal.', icon: 'Flag', category: 'goals', target: 1 },
  { id: 'consistent-learner', title: 'Consistent Learner', description: 'Achieve goals on 7 different days.', icon: 'CalendarCheck', category: 'goals', target: 7 },
  { id: 'perfect-week', title: 'Perfect Week', description: 'Hit your weekly study target for a full week.', icon: 'Sparkles', category: 'goals', target: 1 },
]

// ----------------------------------------------------------------- sessions
const isBreak = (s) => /break/i.test(String(s.mode || '')) || /break/i.test(String(s.sessionType || s.type || ''))

export function isCompletedSession(s) {
  return s && s.status !== 'skipped' && s.completed !== false && !isBreak(s)
}

function sessionMinutes(s) {
  if (typeof s.minutes === 'number') return s.minutes
  if (typeof s.actualMinutes === 'number') return s.actualMinutes
  const ms = s.actualDuration ?? s.actualDurationMs ?? 0
  return (Number(ms) || 0) / 60000
}

/** Completed, deduped sessions with a timezone date key. */
export function normalizeCompletedSessions(sessions, timezone) {
  const seen = new Set()
  const out = []
  for (const s of sessions || []) {
    if (!isCompletedSession(s)) continue
    const id = String(s.clientId || s.id || s._id || '')
    if (id) {
      if (seen.has(id)) continue
      seen.add(id)
    }
    const end = s.endTime || s.endedAt
    if (!end || Number.isNaN(new Date(end).getTime())) continue
    out.push({
      id: id || null,
      dateKey: zonedDateKey(end, timezone),
      minutes: sessionMinutes(s),
      subjectId: s.subjectClientId || s.subjectId || null,
      subjectName: s.subjectName || s.subject || 'Other',
    })
  }
  return out.sort((a, b) => a.dateKey.localeCompare(b.dateKey))
}

// ------------------------------------------------------------------- streaks
export function streakRuns(activeDates) {
  const runs = []
  for (const date of [...activeDates].sort()) {
    const last = runs[runs.length - 1]
    if (last && addDaysKey(last.end, 1) === date) {
      last.end = date
      last.length += 1
    } else {
      runs.push({ start: date, end: date, length: 1 })
    }
  }
  return runs
}

export function computeStreaks(activeDates, todayKey) {
  const dates = [...new Set(activeDates)].sort()
  const set = new Set(dates)
  const runs = streakRuns(dates)
  const longest = runs.reduce((max, r) => Math.max(max, r.length), 0)

  let current = 0
  let cursor = set.has(todayKey) ? todayKey : addDaysKey(todayKey, -1)
  while (set.has(cursor)) {
    current += 1
    cursor = addDaysKey(cursor, -1)
  }

  const weekStart = weekStartKey(todayKey)
  const elapsed = diffDays(weekStart, todayKey) // Mon..today inclusive
  const activeThisWeek = dates.filter((d) => d >= weekStart && d <= todayKey).length

  return {
    current,
    longest,
    totalActiveDays: dates.length,
    weeklyConsistency: elapsed ? round2((activeThisWeek / elapsed) * 100) : 0,
    activeDates: dates,
    runs,
  }
}

export function calendarSeries(normalized, todayKey, days = 84) {
  const byDate = new Map()
  for (const s of normalized) {
    const entry = byDate.get(s.dateKey) || { minutes: 0, sessions: 0 }
    entry.minutes += s.minutes
    entry.sessions += 1
    byDate.set(s.dateKey, entry)
  }
  const series = []
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = addDaysKey(todayKey, -i)
    const entry = byDate.get(date)
    series.push({
      date,
      minutes: entry ? round2(entry.minutes) : 0,
      sessions: entry ? entry.sessions : 0,
      active: Boolean(entry),
    })
  }
  return series
}

// --------------------------------------------------------------------- goals
const goalId = (g) => String(g.clientId || g.id || g._id || '')
const goalSubjectId = (g) => g.subjectClientId || g.subjectId || null

/** Derived goal outcomes: subject + date minutes vs target (never stored). */
export function goalResults(goals, normalized) {
  return (goals || []).map((goal) => {
    const subjectId = goalSubjectId(goal)
    const actual = normalized
      .filter((s) => s.dateKey === goal.date && (
        (subjectId && s.subjectId === subjectId) ||
        (!s.subjectId && goal.subjectName && s.subjectName === goal.subjectName)
      ))
      .reduce((sum, s) => sum + s.minutes, 0)
    return {
      id: goalId(goal),
      date: goal.date,
      targetMinutes: goal.targetMinutes,
      actualMinutes: round2(actual),
      achieved: actual >= goal.targetMinutes,
      goal,
    }
  })
}

export function perfectWeekStarts(normalized, goals, { todayKey, dailyStudyTarget = 120 }) {
  const currentWeek = weekStartKey(todayKey)
  const candidates = [
    ...normalized.map((s) => s.dateKey),
    ...(goals || []).map((g) => g.date).filter(Boolean),
  ].sort()
  if (!candidates.length) return []
  let week = weekStartKey(candidates[0])
  const perfect = []
  for (let i = 0; i < 520 && week <= currentWeek; i += 1) {
    const weekEnd = addDaysKey(week, 6)
    const actual = normalized
      .filter((s) => s.dateKey >= week && s.dateKey <= weekEnd)
      .reduce((sum, s) => sum + s.minutes, 0)
    const weekGoals = (goals || []).filter((g) => g.date >= week && g.date <= weekEnd)
    const threshold = weekGoals.length
      ? weekGoals.reduce((sum, g) => sum + (Number(g.targetMinutes) || 0), 0)
      : (Number(dailyStudyTarget) || 0) * 7
    if (threshold > 0 && actual >= threshold) perfect.push(week)
    week = addDaysKey(week, 7)
  }
  return perfect
}

// ------------------------------------------------------------------------ XP
export const XP_VALUES = { session: 10, goal: 25, streak3: 30, streak7: 75, weekly: 50 }

/** Every XP reward the current data justifies. Sync inserts only missing keys. */
export function desiredRewards({ normalized, results, runs, perfectWeeks }) {
  const rewards = []
  for (const s of normalized) {
    if (s.id) rewards.push({ rewardKey: `session:${s.id}`, xp: XP_VALUES.session, reason: 'Completed a study session' })
  }
  for (const r of results) {
    if (r.achieved && r.id) rewards.push({ rewardKey: `goal:${r.id}`, xp: XP_VALUES.goal, reason: 'Achieved a daily goal' })
  }
  for (const run of runs) {
    if (run.length >= 3) rewards.push({ rewardKey: `streak3:${run.start}`, xp: XP_VALUES.streak3, reason: 'Reached a 3-day streak' })
    if (run.length >= 7) rewards.push({ rewardKey: `streak7:${run.start}`, xp: XP_VALUES.streak7, reason: 'Reached a 7-day streak' })
  }
  for (const week of perfectWeeks) {
    rewards.push({ rewardKey: `weekly:${week}`, xp: XP_VALUES.weekly, reason: 'Perfect week' })
  }
  // Deterministic keys can repeat only if input data repeats; keep first.
  const seen = new Set()
  return rewards.filter((r) => (seen.has(r.rewardKey) ? false : seen.add(r.rewardKey)))
}

// --------------------------------------------------------------------- state
export function computeGamificationState({
  sessions = [], goals = [], timezone = 'Asia/Kolkata',
  now = new Date(), dailyStudyTarget = 120, calendarDays = 84,
} = {}) {
  const zone = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata'
  const today = zonedDateKey(now, zone)
  const normalized = normalizeCompletedSessions(sessions, zone)
  const streak = computeStreaks(normalized.map((s) => s.dateKey), today)
  const results = goalResults(goals, normalized)
  const perfectWeeks = perfectWeekStarts(normalized, goals, { todayKey: today, dailyStudyTarget })

  const totalMinutes = normalized.reduce((sum, s) => sum + s.minutes, 0)
  const achievedGoals = results.filter((r) => r.achieved)
  const metrics = {
    completedSessions: normalized.length,
    totalMinutes: round2(totalMinutes),
    currentStreak: streak.current,
    longestStreak: streak.longest,
    totalActiveDays: streak.totalActiveDays,
    achievedGoals: achievedGoals.length,
    achievedGoalDays: new Set(achievedGoals.map((r) => r.date)).size,
    perfectWeeks: perfectWeeks.length,
  }

  const currentById = {
    'first-step': metrics.completedSessions,
    'warrior-3': metrics.longestStreak,
    'champion-7': metrics.longestStreak,
    'legend-30': metrics.longestStreak,
    'first-hour': metrics.totalMinutes,
    'club-10h': metrics.totalMinutes,
    'master-50h': metrics.totalMinutes,
    'legend-100h': metrics.totalMinutes,
    'focus-starter': metrics.completedSessions,
    'focus-master': metrics.completedSessions,
    'productivity-pro': metrics.completedSessions,
    'goal-getter': metrics.achievedGoals,
    'consistent-learner': metrics.achievedGoalDays,
    'perfect-week': metrics.perfectWeeks,
  }
  const achievements = ACHIEVEMENT_CATALOG.map((a) => {
    const current = round2(currentById[a.id] ?? 0)
    return {
      ...a,
      current,
      unlocked: current >= a.target,
      progressPct: round2(Math.min(100, (current / a.target) * 100)),
    }
  })

  // Current Monday-start week summary (xp/achievements filled in by sync).
  const weekStart = weekStartKey(today)
  const weekEnd = addDaysKey(weekStart, 6)
  const prevWeekStart = addDaysKey(weekStart, -7)
  const prevWeekEnd = addDaysKey(weekStart, -1)
  const inWeek = normalized.filter((s) => s.dateKey >= weekStart && s.dateKey <= weekEnd)
  const weekMinutes = inWeek.reduce((sum, s) => sum + s.minutes, 0)
  const prevMinutes = normalized
    .filter((s) => s.dateKey >= prevWeekStart && s.dateKey <= prevWeekEnd)
    .reduce((sum, s) => sum + s.minutes, 0)
  const bySubject = new Map()
  for (const s of inWeek) bySubject.set(s.subjectName, (bySubject.get(s.subjectName) || 0) + s.minutes)
  const mostProductiveSubject = [...bySubject.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null
  const dueGoals = results.filter((r) => r.date >= weekStart && r.date <= today)
  const elapsedDays = diffDays(weekStart, today)

  const weeklySummary = {
    weekStart,
    totalMinutes: round2(weekMinutes),
    sessions: inWeek.length,
    avgDailyMinutes: round2(weekMinutes / Math.max(1, elapsedDays)),
    mostProductiveSubject,
    currentStreak: streak.current,
    goalCompletionRate: dueGoals.length
      ? round2((dueGoals.filter((r) => r.achieved).length / dueGoals.length) * 100)
      : null,
    previousWeekMinutes: round2(prevMinutes),
    changePct: prevMinutes > 0 ? round2(((weekMinutes - prevMinutes) / prevMinutes) * 100) : null,
  }

  return {
    timezone: zone,
    today,
    normalized,
    streak: { ...streak, calendar: calendarSeries(normalized, today, calendarDays) },
    metrics,
    achievements,
    goalResults: results,
    perfectWeeks,
    desiredRewards: desiredRewards({ normalized, results, runs: streak.runs, perfectWeeks }),
    weeklySummary,
    prevWeekStart,
  }
}
