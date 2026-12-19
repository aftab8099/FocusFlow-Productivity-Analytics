// Reward sync service (Phase 7) — the only writer of XP ledger rows,
// achievement unlocks and system notifications.
//
// Idempotent by construction: every reward/notification carries a
// deterministic key with a unique index, and sync inserts only missing
// rows. Safe to run on every relevant read/write. XP is append-only:
// deleting a session or un-achieving a goal never removes ledger rows,
// so totalXP (= ledger sum) never goes down.
//
// Notification preference mapping (master=false suppresses everything):
//   achievements  -> achievement unlocks, level-ups, streak milestones
//   goals         -> daily goal completed
//   studyReminders-> reminder due, task due today/tomorrow
//   weeklyReport  -> previous-week report
//   (master only) -> session completed (created by the session controller)

import StudySession from '../models/StudySession.js'
import Goal from '../models/Goal.js'
import Subject from '../models/Subject.js'
import Task from '../models/Task.js'
import UserPreferences from '../models/UserPreferences.js'
import Achievement from '../models/Achievement.js'
import UserGamification from '../models/UserGamification.js'
import XpReward from '../models/XpReward.js'
import Notification from '../models/Notification.js'
import Reminder from '../models/Reminder.js'
import {
  LEVELS, addDaysKey, computeGamificationState, isValidTimezone, levelForXp, zonedDateKey, zonedParts,
} from './gamification.js'

export async function getOrCreatePreferences(user) {
  const userId = user?._id || user
  let prefs = await UserPreferences.findOne({ user: userId })
  if (!prefs) {
    try {
      prefs = await UserPreferences.create({ user: userId, avatar: user?.avatar || 'default' })
    } catch (err) {
      if (err.code !== 11000) throw err
      prefs = await UserPreferences.findOne({ user: userId })
    }
  }
  return prefs
}

export function serializePreferences(p, user) {
  return {
    timezone: p.timezone || 'Asia/Kolkata',
    theme: p.theme || 'system',
    accentColor: p.accentColor || '#4f46e5',
    dailyStudyTarget: p.dailyStudyTarget ?? 120,
    timerPreferences: {
      focus: p.timerPreferences?.focus ?? 25,
      shortBreak: p.timerPreferences?.shortBreak ?? 5,
      longBreak: p.timerPreferences?.longBreak ?? 15,
      longBreakInterval: p.timerPreferences?.longBreakInterval ?? 4,
    },
    notificationPreferences: {
      master: p.notificationPreferences?.master !== false,
      studyReminders: p.notificationPreferences?.studyReminders !== false,
      achievements: p.notificationPreferences?.achievements !== false,
      goals: p.notificationPreferences?.goals !== false,
      weeklyReport: p.notificationPreferences?.weeklyReport !== false,
      browserNotifications: p.notificationPreferences?.browserNotifications === true,
    },
    preferredSubjects: [...(p.preferredSubjects || [])],
    dateFormat: p.dateFormat || 'DD/MM/YYYY',
    clockFormat: p.clockFormat || '12h',
    avatar: user?.avatar || p.avatar || 'default',
  }
}

export function serializeNotification(n) {
  return {
    id: String(n._id), title: n.title, message: n.message || '', type: n.type,
    read: Boolean(n.read), relatedEntityId: n.relatedEntityId || null,
    createdAt: n.createdAt,
  }
}

export function serializeReminder(r) {
  return {
    id: String(r._id), title: r.title, message: r.message || '',
    reminderType: r.reminderType, reminderTime: r.reminderTime,
    activeDays: [...(r.activeDays || [])], enabled: r.enabled !== false,
    timezone: r.timezone, lastFiredDate: r.lastFiredDate || null,
    createdAt: r.createdAt,
  }
}

export function notificationAllowed(preferences, category) {
  const np = preferences.notificationPreferences
  if (!np.master) return false
  if (!category) return true
  return np[category] !== false
}

async function insertMissing(Model, docs) {
  if (!docs.length) return
  try {
    await Model.insertMany(docs, { ordered: false })
  } catch (err) {
    const writeErrors = err.writeErrors || []
    const onlyDuplicates = err.code === 11000 ||
      (writeErrors.length > 0 && writeErrors.every((e) => e.code === 11000))
    if (!onlyDuplicates) throw err
  }
}

/**
 * Recompute gamification state from sessions/goals and persist anything new.
 * Returns everything the API layer needs, including newlyUnlocked ids and
 * levelUp info ({ from, to, levelName } or null) for this sync.
 */
export async function syncRewards(user, { now = new Date(), calendarDays = 84 } = {}) {
  const userId = user._id || user
  const prefsDoc = await getOrCreatePreferences(user)
  const preferences = serializePreferences(prefsDoc, user)
  const timezone = isValidTimezone(preferences.timezone) ? preferences.timezone : 'Asia/Kolkata'

  const [sessions, rawGoals, subjects, tasks, reminders] = await Promise.all([
    StudySession.find({ user: userId }),
    Goal.find({ user: userId }),
    Subject.find({ user: userId }),
    Task.find({ user: userId }),
    Reminder.find({ user: userId }),
  ])
  const subjectName = new Map(subjects.map((s) => [s.clientId, s.name]))
  const goals = rawGoals.map((g) => ({ ...g.toObject(), subjectName: subjectName.get(g.subjectClientId) || null }))

  const state = computeGamificationState({
    sessions, goals, timezone, now,
    dailyStudyTarget: preferences.dailyStudyTarget, calendarDays,
  })

  // ---- XP ledger: insert missing desired rewards only ---------------------
  const existingRewards = await XpReward.find({ user: userId })
  const existingKeys = new Set(existingRewards.map((r) => r.rewardKey))
  const missingRewards = state.desiredRewards.filter((r) => !existingKeys.has(r.rewardKey))
  await insertMissing(XpReward, missingRewards.map((r) => ({ user: userId, ...r, earnedAt: now })))
  const ledgerDocs = missingRewards.length
    ? await XpReward.find({ user: userId }).sort({ earnedAt: -1, createdAt: -1 })
    : existingRewards.sort((a, b) => b.earnedAt - a.earnedAt)
  const totalXP = ledgerDocs.reduce((sum, r) => sum + r.xp, 0)
  const xpInfo = levelForXp(totalXP)

  const previousGamification = await UserGamification.findOne({ user: userId })
  const previousLevel = previousGamification?.currentLevel || 1
  await UserGamification.findOneAndUpdate(
    { user: userId },
    { $set: { totalXP, currentLevel: xpInfo.level } },
    { upsert: true, new: true },
  )
  const levelUp = xpInfo.level > previousLevel
    ? { from: previousLevel, to: xpInfo.level, levelName: xpInfo.levelName }
    : null

  // ---- Achievements: insert missing unlocks only --------------------------
  const existingAchievements = await Achievement.find({ user: userId })
  const unlockedAtById = new Map(existingAchievements.map((a) => [a.achievementId, a.unlockedAt]))
  const newlyUnlocked = state.achievements
    .filter((a) => a.unlocked && !unlockedAtById.has(a.id))
    .map((a) => a.id)
  await insertMissing(Achievement, newlyUnlocked.map((id) => ({
    user: userId, achievementId: id, unlockedAt: now,
  })))
  for (const id of newlyUnlocked) unlockedAtById.set(id, now)

  const achievements = state.achievements.map((a) => {
    const unlocked = a.unlocked || unlockedAtById.has(a.id)
    return {
      id: a.id, title: a.title, description: a.description, icon: a.icon,
      category: a.category, target: a.target, current: a.current,
      unlocked,
      unlockedAt: unlocked ? (unlockedAtById.get(a.id) || now) : null,
      progressPct: unlocked ? 100 : a.progressPct,
    }
  })

  // ---- Notifications: desired set, deduped, preference-filtered -----------
  const desired = []
  const push = (category, doc) => { if (notificationAllowed(preferences, category)) desired.push(doc) }

  for (const a of achievements) {
    if (!a.unlocked) continue
    push('achievements', {
      title: `Achievement unlocked: ${a.title}`, message: a.description,
      type: 'achievement', relatedEntityId: a.id, dedupeKey: `achievement:${a.id}`,
    })
  }
  for (let n = 2; n <= xpInfo.level; n += 1) {
    const name = LEVELS.find((l) => l.level === n).name
    push('achievements', {
      title: `Level up! You reached Level ${n}`, message: `You are now a ${name}. Keep going!`,
      type: 'level', relatedEntityId: String(n), dedupeKey: `level:${n}`,
    })
  }
  for (const run of state.streak.runs) {
    for (const milestone of [3, 7, 30]) {
      if (run.length < milestone) continue
      push('achievements', {
        title: `${milestone}-day streak!`,
        message: `You studied ${milestone} days in a row starting ${run.start}.`,
        type: 'streak', relatedEntityId: run.start, dedupeKey: `streak:${milestone}:${run.start}`,
      })
    }
  }
  for (const r of state.goalResults) {
    if (!r.achieved || !r.id) continue
    push('goals', {
      title: 'Daily goal completed',
      message: `“${r.goal.title}” — ${r.actualMinutes}/${r.targetMinutes} minutes on ${r.date}.`,
      type: 'goal', relatedEntityId: r.id, dedupeKey: `goal:${r.id}`,
    })
  }
  const tomorrow = addDaysKey(state.today, 1)
  for (const task of tasks) {
    if (task.status === 'Completed') continue
    if (task.dueDate !== state.today && task.dueDate !== tomorrow) continue
    const taskId = task.clientId || String(task._id)
    push('studyReminders', {
      title: task.dueDate === state.today ? 'Task due today' : 'Task due tomorrow',
      message: `“${task.title}” is due on ${task.dueDate}.`,
      type: 'task', relatedEntityId: taskId, dedupeKey: `task-due:${taskId}:${task.dueDate}`,
    })
  }
  const prevWeekEnd = addDaysKey(state.prevWeekStart, 6)
  const prevSessions = state.normalized.filter(
    (s) => s.dateKey >= state.prevWeekStart && s.dateKey <= prevWeekEnd,
  )
  const prevGoals = goals.filter((g) => g.date >= state.prevWeekStart && g.date <= prevWeekEnd)
  if (prevSessions.length || prevGoals.length) {
    const prevMinutes = Math.round(prevSessions.reduce((sum, s) => sum + s.minutes, 0))
    push('weeklyReport', {
      title: 'Your weekly report is ready',
      message: `Last week you studied ${prevMinutes} minutes across ${prevSessions.length} session(s).`,
      type: 'weekly-report', relatedEntityId: state.prevWeekStart,
      dedupeKey: `weekly-report:${state.prevWeekStart}`,
    })
  }
  // Reminders fire in their own timezone; lastFiredDate updates even when
  // the notification itself is preference-suppressed, so it cannot burst later.
  const firedReminders = []
  for (const reminder of reminders) {
    if (!reminder.enabled) continue
    const zone = isValidTimezone(reminder.timezone) ? reminder.timezone : timezone
    const parts = zonedParts(now, zone)
    if (!(reminder.activeDays || []).includes(parts.weekday)) continue
    if (parts.time < reminder.reminderTime) continue
    if (reminder.lastFiredDate === parts.dateKey) continue
    firedReminders.push(reminder)
    push('studyReminders', {
      title: reminder.title, message: reminder.message || 'Time for your study session.',
      type: 'reminder', relatedEntityId: String(reminder._id),
      dedupeKey: `reminder:${reminder._id}:${parts.dateKey}`,
    })
    reminder.lastFiredDate = parts.dateKey
  }

  const existingNotifications = await Notification.find(
    { user: userId, dedupeKey: { $exists: true, $ne: null } },
  ).select('dedupeKey')
  const existingDedupe = new Set(existingNotifications.map((n) => n.dedupeKey))
  const missingNotifications = desired.filter((n) => !existingDedupe.has(n.dedupeKey))
  await insertMissing(Notification, missingNotifications.map((n) => ({ user: userId, ...n })))
  for (const reminder of firedReminders) await reminder.save()

  // ---- Weekly summary extras from persisted rows --------------------------
  const weekStart = state.weeklySummary.weekStart
  const weekEnd = addDaysKey(weekStart, 6)
  const inCurrentWeek = (date) => {
    const key = zonedDateKey(date, timezone)
    return key >= weekStart && key <= weekEnd
  }
  const weeklySummary = {
    ...state.weeklySummary,
    xpEarned: ledgerDocs.filter((r) => inCurrentWeek(r.earnedAt)).reduce((sum, r) => sum + r.xp, 0),
    achievementsUnlocked: achievements.filter((a) => a.unlockedAt && inCurrentWeek(a.unlockedAt)).length,
  }

  return {
    preferences,
    timezone,
    today: state.today,
    streak: state.streak,
    metrics: state.metrics,
    achievements,
    newlyUnlocked,
    levelUp,
    xp: {
      ...xpInfo,
      ledger: ledgerDocs.slice(0, 500).map((r) => ({
        rewardKey: r.rewardKey, xp: r.xp, reason: r.reason, earnedAt: r.earnedAt,
      })),
    },
    weeklySummary,
    newlyEarnedXp: missingRewards.reduce((sum, r) => sum + r.xp, 0),
    notificationsCreated: missingNotifications.length,
  }
}

/**
 * Session-completed notification — created ONLY by the session create
 * controller, never backfilled for historical sessions during sync.
 */
export async function createSessionCompletedNotification(user, session, preferences) {
  const prefs = preferences || serializePreferences(await getOrCreatePreferences(user), user)
  if (!notificationAllowed(prefs, null)) return null
  const sessionId = session.clientId || String(session._id)
  const dedupeKey = `session:${sessionId}`
  const existing = await Notification.findOne({ user: user._id, dedupeKey })
  if (existing) return existing
  const minutes = Math.round(((session.actualDuration || 0) / 60000) * 100) / 100
  try {
    return await Notification.create({
      user: user._id,
      title: 'Session completed',
      message: `${session.subjectName || 'Study'} · ${minutes} minutes. Well done!`,
      type: 'session',
      relatedEntityId: sessionId,
      dedupeKey,
    })
  } catch (err) {
    if (err.code === 11000) return Notification.findOne({ user: user._id, dedupeKey })
    throw err
  }
}

/** Compact gamification block embedded in session/goal/migrate responses. */
export function gamificationSummary(sync) {
  return {
    xp: {
      total: sync.xp.total, level: sync.xp.level, levelName: sync.xp.levelName,
      nextLevel: sync.xp.nextLevel, nextLevelName: sync.xp.nextLevelName,
      nextLevelXp: sync.xp.nextLevelXp, progressPct: sync.xp.progressPct,
      xpToNext: sync.xp.xpToNext,
    },
    streak: { current: sync.streak.current, longest: sync.streak.longest },
    newlyUnlocked: sync.newlyUnlocked,
    levelUp: sync.levelUp,
  }
}
