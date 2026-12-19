import { asyncHandler } from '../utils/serialize.js'
import { syncRewards } from '../utils/rewardSync.js'

const publicStreak = (streak) => ({
  current: streak.current,
  longest: streak.longest,
  totalActiveDays: streak.totalActiveDays,
  weeklyConsistency: streak.weeklyConsistency,
  activeDates: streak.activeDates,
  calendar: streak.calendar,
})

// Every read syncs first (idempotent), so streaks/XP/achievements are
// never stale even if data arrived via migration or another device.
export const getStreaks = asyncHandler(async (req, res) => {
  const days = Math.min(366, Math.max(1, Number(req.query.days) || 84))
  const sync = await syncRewards(req.user, { calendarDays: days })
  const streak = publicStreak(sync.streak)
  res.json({ success: true, streak, ...streak, today: sync.today, timezone: sync.timezone })
})

export const getStreakCalendar = asyncHandler(async (req, res) => {
  const days = Math.min(366, Math.max(1, Number(req.query.days) || 84))
  const sync = await syncRewards(req.user, { calendarDays: days })
  res.json({
    success: true, days, today: sync.today, timezone: sync.timezone,
    calendar: sync.streak.calendar,
  })
})

export const getAchievements = asyncHandler(async (req, res) => {
  const sync = await syncRewards(req.user)
  res.json({ success: true, achievements: sync.achievements, newlyUnlocked: sync.newlyUnlocked })
})

export const getAchievementProgress = asyncHandler(async (req, res) => {
  const sync = await syncRewards(req.user)
  const progress = sync.achievements.map((a) => ({
    id: a.id, title: a.title, target: a.target, current: a.current,
    unlocked: a.unlocked, unlockedAt: a.unlockedAt, progressPct: a.progressPct,
  }))
  res.json({
    success: true, achievements: sync.achievements, progress,
    unlockedCount: sync.achievements.filter((a) => a.unlocked).length,
    totalCount: sync.achievements.length,
    newlyUnlocked: sync.newlyUnlocked,
  })
})

export const getGamification = asyncHandler(async (req, res) => {
  const sync = await syncRewards(req.user)
  const summary = {
    streak: publicStreak(sync.streak),
    xp: sync.xp,
    achievements: sync.achievements,
    weeklySummary: sync.weeklySummary,
    newlyUnlocked: sync.newlyUnlocked,
    levelUp: sync.levelUp,
    preferences: sync.preferences,
  }
  res.json({ success: true, summary, newlyUnlocked: sync.newlyUnlocked, levelUp: sync.levelUp })
})
