// Phase 7 gamification engine (pure, no storage / no network).
//
// Guest mode runs this locally; the backend implements the same definitions
// for logged-in users:
//  - Active day = >= 1 completed focus session on that calendar date in the
//    configured timezone.
//  - Current streak counts back from today (or yesterday if today is not
//    active yet). Weekly consistency = active / elapsed Mon-week days.
//  - XP: session 10 (session:<id>), achieved goal 25 (goal:<id>),
//    3-day streak 30, 7-day streak 75, perfect week 50. Ledger is
//    append-only with unique keys; deleting data never claws XP back.
//  - Perfect week = week actual >= sum of that week's goal targets,
//    or dailyStudyTarget * 7 when the week has no goals.
import { sessionMatchesSubject, subjectById } from '@/utils/subjectUtils'
import { normalizePreferences, browserTimezone, isValidTimezone } from '@/utils/preferences'

export const LEVELS = [
  { threshold: 0, name: 'Beginner' },
  { threshold: 100, name: 'Learner' },
  { threshold: 250, name: 'Focus Explorer' },
  { threshold: 500, name: 'Productivity Builder' },
  { threshold: 1000, name: 'Focus Master' },
  { threshold: 2000, name: 'Productivity Champion' },
]

export const ACHIEVEMENT_DEFS = [
  { id: 'first-step', title: 'First Step', description: 'Complete your first focus session', icon: 'Sparkles', category: 'sessions', target: 1 },
  { id: '3-day-warrior', title: '3-Day Warrior', description: 'Study 3 days in a row', icon: 'Flame', category: 'streak', target: 3 },
  { id: '7-day-champion', title: '7-Day Champion', description: 'Study 7 days in a row', icon: 'Trophy', category: 'streak', target: 7 },
  { id: '30-day-legend', title: '30-Day Legend', description: 'Study 30 days in a row', icon: 'Crown', category: 'streak', target: 30 },
  { id: 'first-hour', title: 'First Hour', description: 'Reach 60 minutes of total focus', icon: 'Clock', category: 'time', target: 60 },
  { id: '10-hour-club', title: '10-Hour Club', description: 'Reach 10 hours of total focus', icon: 'Timer', category: 'time', target: 600 },
  { id: '50-hour-master', title: '50-Hour Master', description: 'Reach 50 hours of total focus', icon: 'Medal', category: 'time', target: 3000 },
  { id: '100-hour-legend', title: '100-Hour Legend', description: 'Reach 100 hours of total focus', icon: 'Award', category: 'time', target: 6000 },
  { id: 'focus-starter', title: 'Focus Starter', description: 'Complete 5 focus sessions', icon: 'Target', category: 'sessions', target: 5 },
  { id: 'focus-master', title: 'Focus Master', description: 'Complete 50 focus sessions', icon: 'Zap', category: 'sessions', target: 50 },
  { id: 'productivity-pro', title: 'Productivity Pro', description: 'Complete 100 focus sessions', icon: 'Rocket', category: 'sessions', target: 100 },
  { id: 'goal-getter', title: 'Goal Getter', description: 'Achieve your first study goal', icon: 'Goal', category: 'goals', target: 1 },
  { id: 'consistent-learner', title: 'Consistent Learner', description: 'Achieve goals on 7 different days', icon: 'CalendarCheck', category: 'goals', target: 7 },
  { id: 'perfect-week', title: 'Perfect Week', description: 'Hit your full weekly study target', icon: 'Star', category: 'goals', target: null },
]

// --- Timezone calendar helpers ----------------------------------------------

export function dateKeyInTimezone(value, timezone) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const tz = isValidTimezone(timezone) ? timezone : browserTimezone()
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(date)
    const out = {}
    for (const p of parts) out[p.type] = p.value
    return `${out.year}-${out.month}-${out.day}`
  } catch {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
}

export function timeInTimezone(value, timezone) {
  const date = value instanceof Date ? value : new Date(value)
  const tz = isValidTimezone(timezone) ? timezone : browserTimezone()
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
    }).formatToParts(date)
    const out = {}
    for (const p of parts) out[p.type] = p.value
    return { hour: Number(out.hour) % 24, minute: Number(out.minute), weekday: out.weekday }
  } catch {
    return { hour: date.getHours(), minute: date.getMinutes(), weekday: '' }
  }
}

const DAY_MS = 86400000
export const parseKeyUtc = (key) => {
  const [y, m, d] = String(key).split('-').map(Number)
  return Date.UTC(y, (m || 1) - 1, d || 1)
}
export const keyFromUtc = (ms) => new Date(ms).toISOString().slice(0, 10)
export const addDaysToKey = (key, days) => keyFromUtc(parseKeyUtc(key) + days * DAY_MS)
/** Monday-based week start for a YYYY-MM-DD key. */
export function weekStartOfKey(key) {
  const dow = new Date(parseKeyUtc(key)).getUTCDay() // 0 Sun … 6 Sat
  const sinceMonday = (dow + 6) % 7
  return addDaysToKey(key, -sinceMonday)
}
/** 1 = Monday … 7 = Sunday */
export const elapsedWeekDays = (key) => ((new Date(parseKeyUtc(key)).getUTCDay() + 6) % 7) + 1

export function levelForXp(total) {
  let idx = 0
  LEVELS.forEach((l, i) => { if (total >= l.threshold) idx = i })
  const current = LEVELS[idx]
  const next = LEVELS[idx + 1] || null
  return {
    total,
    level: idx + 1,
    levelName: current.name,
    nextLevel: next ? idx + 2 : null,
    nextLevelName: next ? next.name : null,
    nextLevelXp: next ? next.threshold : null,
    progressPct: next
      ? Math.min(100, Math.max(0, ((total - current.threshold) / (next.threshold - current.threshold)) * 100))
      : 100,
    xpToNext: next ? Math.max(0, next.threshold - total) : 0,
  }
}

function completedSessions(sessions) {
  const seen = new Set()
  return (sessions || [])
    .filter((s) => {
      if (!s || s.status !== 'completed' || !s.id || seen.has(s.id)) return false
      if (s.mode === 'shortBreak' || s.mode === 'longBreak') return false
      if (!s.endedAt || Number.isNaN(new Date(s.endedAt).getTime())) return false
      seen.add(s.id)
      return true
    })
    .sort((a, b) => new Date(a.endedAt) - new Date(b.endedAt))
}

/**
 * Compute the full gamification summary.
 * existingLedger / existingUnlocks make XP + unlocks append-only:
 * rewards already awarded are kept even if the source data is deleted.
 */
export function computeGamification({
  sessions = [], goals = [], subjects = [], preferences,
  existingLedger = [], existingUnlocks = {}, now = new Date(),
} = {}) {
  const prefs = normalizePreferences(preferences)
  const tz = prefs.timezone
  const today = dateKeyInTimezone(now, tz)
  const completed = completedSessions(sessions)

  // Per-day aggregation in the configured timezone.
  const byDate = new Map()
  for (const s of completed) {
    const key = dateKeyInTimezone(s.endedAt, tz)
    if (!key) continue
    const row = byDate.get(key) || { date: key, minutes: 0, sessions: 0, firstEndedAt: s.endedAt }
    row.minutes += (s.actualDurationMs || 0) / 60000
    row.sessions += 1
    byDate.set(key, row)
  }
  const activeDates = [...byDate.keys()].sort()
  const activeSet = new Set(activeDates)
  const totalMinutes = completed.reduce((sum, s) => sum + (s.actualDurationMs || 0) / 60000, 0)

  // Streak runs.
  const runs = []
  for (const date of activeDates) {
    const last = runs[runs.length - 1]
    if (last && addDaysToKey(last.end, 1) === date) { last.end = date; last.length += 1 } else runs.push({ start: date, end: date, length: 1 })
  }
  const longest = runs.reduce((max, r) => Math.max(max, r.length), 0)
  const yesterday = addDaysToKey(today, -1)
  const currentRun = runs.find((r) => r.end === today || r.end === yesterday)
  const currentStreak = currentRun ? currentRun.length : 0

  const weekStart = weekStartOfKey(today)
  const elapsed = elapsedWeekDays(today)
  const activeThisWeek = activeDates.filter((d) => d >= weekStart && d <= today).length
  const weeklyConsistency = elapsed > 0 ? (activeThisWeek / elapsed) * 100 : 0

  const calendar = []
  for (let i = 83; i >= 0; i -= 1) {
    const date = addDaysToKey(today, -i)
    const row = byDate.get(date)
    calendar.push({
      date,
      minutes: row ? Math.round(row.minutes) : 0,
      sessions: row ? row.sessions : 0,
      active: !!row,
    })
  }

  // Goal achievement (derived, same rule as goalUtils but in configured tz).
  const achievedGoals = []
  for (const goal of goals || []) {
    const subject = subjectById(subjects, goal.subjectId)
    const matching = completed.filter(
      (s) => dateKeyInTimezone(s.endedAt, tz) === goal.date && sessionMatchesSubject(s, subject),
    )
    let cumulative = 0
    let achievedAt = null
    for (const s of matching) {
      cumulative += (s.actualDurationMs || 0) / 60000
      if (cumulative >= Math.max(1, goal.targetMinutes || 1)) { achievedAt = s.endedAt; break }
    }
    if (achievedAt) achievedGoals.push({ goal, achievedAt, actualMinutes: cumulative })
  }
  const goalDays = [...new Set(achievedGoals.map((a) => a.goal.date))].sort()

  // Weeks: actual vs target (goal targets, else daily target × 7).
  const weekActual = new Map()
  for (const [date, row] of byDate) {
    const ws = weekStartOfKey(date)
    weekActual.set(ws, (weekActual.get(ws) || 0) + row.minutes)
  }
  const weekGoalTarget = new Map()
  for (const goal of goals || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(goal.date || '')) continue
    const ws = weekStartOfKey(goal.date)
    weekGoalTarget.set(ws, (weekGoalTarget.get(ws) || 0) + Math.max(1, goal.targetMinutes || 1))
  }
  const weekKeys = [...new Set([...weekActual.keys(), ...weekGoalTarget.keys(), weekStart])]
    .filter((ws) => ws <= weekStart).sort()
  const weeks = weekKeys.map((ws) => {
    const goalTarget = weekGoalTarget.get(ws) || 0
    const target = goalTarget > 0 ? goalTarget : prefs.dailyStudyTarget * 7
    const actual = weekActual.get(ws) || 0
    return { weekStart: ws, actual, target, perfect: target > 0 && actual >= target }
  })
  const perfectWeeks = weeks.filter((w) => w.perfect)
  const bestWeek = weeks.reduce(
    (best, w) => (!best || (w.target > 0 && w.actual / w.target > best.actual / best.target) ? w : best),
    null,
  )
  const currentWeek = weeks.find((w) => w.weekStart === weekStart)
    || { weekStart, actual: 0, target: prefs.dailyStudyTarget * 7, perfect: false }

  const crossingSession = (predicate) => {
    let cumulative = 0
    for (const s of completed) {
      cumulative += (s.actualDurationMs || 0) / 60000
      if (predicate(s, cumulative)) return s
    }
    return null
  }
  const weekCrossingAt = (week) => {
    let cumulative = 0
    for (const s of completed) {
      if (weekStartOfKey(dateKeyInTimezone(s.endedAt, tz)) !== week.weekStart) continue
      cumulative += (s.actualDurationMs || 0) / 60000
      if (cumulative >= week.target) return s.endedAt
    }
    return null
  }

  // Desired XP rewards (deterministic keys; merged append-only below).
  const rewards = []
  for (const s of completed) {
    rewards.push({
      key: `session:${s.id}`, type: 'session', amount: 10,
      description: `Completed a focus session (${s.subjectName || s.subject || 'Study'})`,
      relatedEntityId: s.id, createdAt: s.endedAt,
    })
  }
  for (const { goal, achievedAt } of achievedGoals) {
    rewards.push({
      key: `goal:${goal.id}`, type: 'goal', amount: 25,
      description: `Achieved goal “${goal.title}”`,
      relatedEntityId: goal.id, createdAt: achievedAt,
    })
  }
  const streakMilestones = []
  for (const run of runs) {
    for (const threshold of [3, 7]) {
      if (run.length >= threshold) {
        const date = addDaysToKey(run.start, threshold - 1)
        const createdAt = byDate.get(date)?.firstEndedAt || `${date}T12:00:00.000Z`
        rewards.push({
          key: `streak:${threshold}:${run.start}`, type: 'streak',
          amount: threshold === 3 ? 30 : 75,
          description: `${threshold}-day study streak`,
          relatedEntityId: run.start, createdAt,
        })
        streakMilestones.push({ threshold, runStart: run.start, date, createdAt })
      }
    }
  }
  for (const week of perfectWeeks) {
    rewards.push({
      key: `weekly:${week.weekStart}`, type: 'weekly', amount: 50,
      description: `Perfect week starting ${week.weekStart}`,
      relatedEntityId: week.weekStart,
      createdAt: weekCrossingAt(week) || `${week.weekStart}T12:00:00.000Z`,
    })
  }

  const ledgerByKey = new Map()
  for (const entry of existingLedger || []) {
    if (entry?.key && !ledgerByKey.has(entry.key)) ledgerByKey.set(entry.key, entry)
  }
  const newlyAwarded = []
  for (const reward of rewards) {
    if (!ledgerByKey.has(reward.key)) {
      const entry = { id: reward.key, ...reward, xp: reward.amount, awardedAt: reward.createdAt }
      ledgerByKey.set(reward.key, entry)
      newlyAwarded.push(entry)
    }
  }
  const ledger = [...ledgerByKey.values()]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  const totalXp = ledger.reduce((sum, e) => sum + (Number(e.amount ?? e.xp) || 0), 0)

  // Achievements.
  const nthSessionAt = (n) => (completed[n - 1] ? completed[n - 1].endedAt : null)
  const minutesCrossingAt = (target) => crossingSession((s, cum) => cum >= target)?.endedAt || null
  const streakCrossingAt = (threshold) => {
    const run = runs.find((r) => r.length >= threshold)
    if (!run) return null
    const date = addDaysToKey(run.start, threshold - 1)
    return byDate.get(date)?.firstEndedAt || `${date}T12:00:00.000Z`
  }
  const consistentAt = goalDays.length >= 7
    ? achievedGoals.filter((a) => a.goal.date === goalDays[6])
      .sort((a, b) => new Date(a.achievedAt) - new Date(b.achievedAt))[0]?.achievedAt || null
    : null

  const progressById = {
    'first-step': { current: completed.length, unlockedAt: nthSessionAt(1) },
    '3-day-warrior': { current: longest, unlockedAt: streakCrossingAt(3) },
    '7-day-champion': { current: longest, unlockedAt: streakCrossingAt(7) },
    '30-day-legend': { current: longest, unlockedAt: streakCrossingAt(30) },
    'first-hour': { current: Math.floor(totalMinutes), unlockedAt: minutesCrossingAt(60) },
    '10-hour-club': { current: Math.floor(totalMinutes), unlockedAt: minutesCrossingAt(600) },
    '50-hour-master': { current: Math.floor(totalMinutes), unlockedAt: minutesCrossingAt(3000) },
    '100-hour-legend': { current: Math.floor(totalMinutes), unlockedAt: minutesCrossingAt(6000) },
    'focus-starter': { current: completed.length, unlockedAt: nthSessionAt(5) },
    'focus-master': { current: completed.length, unlockedAt: nthSessionAt(50) },
    'productivity-pro': { current: completed.length, unlockedAt: nthSessionAt(100) },
    'goal-getter': {
      current: achievedGoals.length,
      unlockedAt: achievedGoals.length
        ? [...achievedGoals].sort((a, b) => new Date(a.achievedAt) - new Date(b.achievedAt))[0].achievedAt
        : null,
    },
    'consistent-learner': { current: goalDays.length, unlockedAt: consistentAt },
    'perfect-week': {
      current: Math.floor(bestWeek ? bestWeek.actual : 0),
      target: Math.round(bestWeek ? bestWeek.target : currentWeek.target),
      unlockedAt: perfectWeeks.length ? weekCrossingAt(perfectWeeks[0]) : null,
    },
  }

  const achievements = ACHIEVEMENT_DEFS.map((def) => {
    const progress = progressById[def.id]
    const target = progress.target ?? def.target
    const derivedUnlocked = progress.current >= target
    const persistedAt = existingUnlocks?.[def.id] || null
    const unlocked = derivedUnlocked || !!persistedAt
    return {
      id: def.id,
      title: def.title,
      description: def.description,
      icon: def.icon,
      category: def.category,
      target,
      current: Math.min(progress.current, target),
      unlocked,
      unlockedAt: unlocked ? (persistedAt || progress.unlockedAt || now.toISOString()) : null,
      progressPct: unlocked ? 100 : Math.min(100, target > 0 ? (progress.current / target) * 100 : 0),
    }
  })
  const newlyUnlocked = achievements.filter((a) => a.unlocked && !existingUnlocks?.[a.id])

  // Weekly summary (current Mon week; previous = same elapsed days last week).
  const weekEnd = addDaysToKey(weekStart, 6)
  const prevWeekStart = addDaysToKey(weekStart, -7)
  const prevElapsedEnd = addDaysToKey(prevWeekStart, elapsed - 1)
  const inRange = (key, from, to) => key >= from && key <= to
  const weekSessions = completed.filter((s) => inRange(dateKeyInTimezone(s.endedAt, tz), weekStart, weekEnd))
  const weekMinutes = weekSessions.reduce((sum, s) => sum + (s.actualDurationMs || 0) / 60000, 0)
  const previousWeekMinutes = completed
    .filter((s) => inRange(dateKeyInTimezone(s.endedAt, tz), prevWeekStart, prevElapsedEnd))
    .reduce((sum, s) => sum + (s.actualDurationMs || 0) / 60000, 0)
  const subjectMinutes = new Map()
  for (const s of weekSessions) {
    const name = s.subjectName || s.subject || 'Study'
    subjectMinutes.set(name, (subjectMinutes.get(name) || 0) + (s.actualDurationMs || 0) / 60000)
  }
  const mostProductiveSubject = [...subjectMinutes.entries()]
    .sort((a, b) => b[1] - a[1])[0]?.[0] || null
  const goalsDueThisWeek = (goals || []).filter((g) => inRange(g.date, weekStart, today))
  const achievedIds = new Set(achievedGoals.map((a) => a.goal.id))
  const goalsAchievedThisWeek = goalsDueThisWeek.filter((g) => achievedIds.has(g.id)).length

  const weeklySummary = {
    weekStart,
    totalMinutes: Math.round(weekMinutes),
    sessions: weekSessions.length,
    avgDailyMinutes: Math.round((weekMinutes / Math.max(1, elapsed)) * 10) / 10,
    mostProductiveSubject,
    currentStreak,
    goalCompletionRate: goalsDueThisWeek.length
      ? (goalsAchievedThisWeek / goalsDueThisWeek.length) * 100
      : null,
    xpEarned: ledger
      .filter((e) => inRange(dateKeyInTimezone(e.createdAt, tz) || '', weekStart, weekEnd))
      .reduce((sum, e) => sum + (Number(e.amount ?? e.xp) || 0), 0),
    achievementsUnlocked: achievements.filter(
      (a) => a.unlockedAt && inRange(dateKeyInTimezone(a.unlockedAt, tz) || '', weekStart, weekEnd),
    ).length,
    previousWeekMinutes: Math.round(previousWeekMinutes),
    changePct: previousWeekMinutes > 0
      ? ((weekMinutes - previousWeekMinutes) / previousWeekMinutes) * 100
      : weekMinutes > 0 ? null : 0,
  }

  const summary = {
    streak: {
      current: currentStreak,
      longest,
      totalActiveDays: activeDates.length,
      weeklyConsistency,
      activeDates,
      calendar,
    },
    xp: { ...levelForXp(totalXp), ledger },
    achievements,
    weeklySummary,
    newlyUnlocked,
    preferences: prefs,
  }

  return {
    summary,
    newlyAwarded,
    facts: {
      today, weekStart, completed, achievedGoals, streakMilestones,
      perfectWeeks, currentWeek, goalDays,
    },
  }
}
