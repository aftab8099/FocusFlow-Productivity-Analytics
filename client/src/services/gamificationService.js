// Phase 7 dual-mode gamification / notifications / reminders / preferences.
//
// Guest: everything derives locally from sessions/goals/tasks; XP ledger,
// achievement unlocks, notifications, reminders and preferences persist in
// localStorage (keys below) and are labelled Guest/Local in the UI.
// Logged in: backend APIs per contract; preferences + locally-fired reminder
// notifications are cached locally so a backend hiccup never breaks the UI.
import api, { apiErrorMessage } from './api'
import { getCurrentUser, isAuthenticated } from './dataMode'
import { listSessions } from './sessionService'
import { listGoals, listSubjects, listTasks } from './plannerService'
import {
  computeGamification, dateKeyInTimezone, timeInTimezone,
  addDaysToKey, weekStartOfKey, parseKeyUtc,
} from '@/utils/gamification'
import {
  normalizePreferences, defaultPreferences, isValidTimezone, browserTimezone, accentPreset,
} from '@/utils/preferences'
import { newId } from '@/utils/subjectUtils'

export const GAMIFICATION_EVENT = 'focusflow:gamification-changed'
export const PREFERENCES_EVENT = 'focusflow:preferences-changed'

export const GUEST_LEDGER_KEY = 'focusflow-guest-xp-ledger-v1'
export const GUEST_UNLOCKS_KEY = 'focusflow-guest-achievements-v1'
export const GUEST_NOTIFICATIONS_KEY = 'focusflow-guest-notifications-v1'
export const GUEST_REMINDERS_KEY = 'focusflow-guest-reminders-v1'
export const GUEST_PREFERENCES_KEY = 'focusflow-preferences-v1'

const userScope = () => {
  const user = getCurrentUser()
  return user ? String(user.id || user._id || user.email || 'user') : 'guest'
}
const localNotificationsKey = () => `focusflow-local-notifications-${userScope()}`
const preferencesCacheKey = () => `focusflow-preferences-cache-${userScope()}`

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch { return fallback }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage blocked */ }
}
function emit(name, detail) {
  try { window.dispatchEvent(new CustomEvent(name, { detail })) } catch { /* non-browser */ }
}
async function call(fn) {
  try {
    const { data } = await fn()
    return data
  } catch (err) {
    throw new Error(apiErrorMessage(err))
  }
}

// --- Normalizers (tolerate alias shapes from the API) ------------------------

export function normalizeNotification(n) {
  if (!n) return null
  return {
    id: String(n.id || n._id),
    title: n.title || 'Notification',
    message: n.message || n.body || '',
    type: n.type || 'system',
    read: !!n.read,
    relatedEntityId: n.relatedEntityId || null,
    dedupeKey: n.dedupeKey || null,
    createdAt: n.createdAt || new Date().toISOString(),
  }
}

const DAY_NAME_TO_NUM = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }
export function normalizeActiveDays(days) {
  if (!Array.isArray(days) || days.length === 0) return [0, 1, 2, 3, 4, 5, 6]
  const nums = days.map((d) => {
    if (typeof d === 'number') return ((d % 7) + 7) % 7
    const key = String(d).trim().toLowerCase().slice(0, 3)
    return DAY_NAME_TO_NUM[key]
  }).filter((d) => d != null)
  return [...new Set(nums)].sort()
}

export function normalizeReminder(r) {
  if (!r) return null
  return {
    id: String(r.id || r._id),
    title: r.title || 'Study reminder',
    message: r.message || '',
    reminderType: ({ 'daily-study':'study','daily-goal':'goal','weekly-report':'custom' })[r.reminderType || r.type] || r.reminderType || r.type || 'study',
    reminderTime: /^(\d{1,2}):(\d{2})/.test(r.reminderTime || r.time || '')
      ? (r.reminderTime || r.time).slice(0, 5).padStart(5, '0')
      : '18:00',
    activeDays: normalizeActiveDays(r.activeDays || r.days),
    enabled: r.enabled !== false && r.active !== false,
    timezone: isValidTimezone(r.timezone) ? r.timezone : browserTimezone(),
    lastFiredDate: r.lastFiredDate || null,
    createdAt: r.createdAt || new Date().toISOString(),
  }
}

const REMINDER_TYPE_TO_API = { study: 'daily-study', goal: 'daily-goal', task: 'custom', break: 'break', custom: 'custom' }
function toApiReminder(r) {
  if (!r || typeof r !== 'object') return r
  const { id, ...rest } = r
  return { ...rest, reminderType: REMINDER_TYPE_TO_API[r.reminderType] || r.reminderType || 'daily-study' }
}

export function normalizeSummary(raw, preferences) {
  const s = raw?.summary || raw || {}
  const streak = s.streak || {}
  const xp = s.xp || {}
  const weekly = s.weeklySummary || {}
  const subject = weekly.mostProductiveSubject
  return {
    streak: {
      current: streak.current || 0,
      longest: streak.longest || 0,
      totalActiveDays: streak.totalActiveDays || 0,
      weeklyConsistency: streak.weeklyConsistency ?? 0,
      activeDates: Array.isArray(streak.activeDates) ? streak.activeDates : [],
      calendar: Array.isArray(streak.calendar) ? streak.calendar : [],
    },
    xp: {
      total: xp.total || 0,
      level: xp.level || 1,
      levelName: xp.levelName || 'Beginner',
      nextLevel: xp.nextLevel ?? null,
      nextLevelName: xp.nextLevelName || null,
      nextLevelXp: xp.nextLevelXp ?? null,
      progressPct: xp.progressPct ?? 0,
      xpToNext: xp.xpToNext ?? 0,
      ledger: Array.isArray(xp.ledger) ? xp.ledger : [],
    },
    achievements: (Array.isArray(s.achievements) ? s.achievements : []).map((a) => ({
      id: String(a.id || a._id),
      title: a.title,
      description: a.description || a.desc || '',
      icon: a.icon || 'Award',
      category: a.category || 'sessions',
      target: a.target ?? 1,
      current: a.current ?? 0,
      unlocked: !!a.unlocked,
      unlockedAt: a.unlockedAt || null,
      progressPct: a.progressPct ?? (a.unlocked ? 100 : 0),
    })),
    weeklySummary: {
      weekStart: weekly.weekStart || weekStartOfKey(dateKeyInTimezone(new Date(), preferences?.timezone)),
      totalMinutes: weekly.totalMinutes || 0,
      sessions: weekly.sessions || 0,
      avgDailyMinutes: weekly.avgDailyMinutes || 0,
      mostProductiveSubject: subject && typeof subject === 'object' ? (subject.name || null) : (subject || null),
      currentStreak: weekly.currentStreak ?? streak.current ?? 0,
      goalCompletionRate: weekly.goalCompletionRate ?? null,
      xpEarned: weekly.xpEarned || 0,
      achievementsUnlocked: weekly.achievementsUnlocked || 0,
      previousWeekMinutes: weekly.previousWeekMinutes || 0,
      changePct: weekly.changePct ?? null,
    },
    newlyUnlocked: Array.isArray(s.newlyUnlocked) ? s.newlyUnlocked : [],
    preferences: normalizePreferences(s.preferences || preferences),
  }
}

// --- Preferences --------------------------------------------------------------

function legacyGuestPreferences() {
  const prefs = defaultPreferences()
  try {
    const theme = localStorage.getItem('focusflow-theme')
    if (['light', 'dark', 'system'].includes(theme)) prefs.theme = theme
    const accent = localStorage.getItem('focusflow-accent')
    if (accent) prefs.accentColor = accent
    const profile = readJson('focusflow-profile', {})
    if (profile.dailyGoal) prefs.dailyStudyTarget = Math.round(Number(profile.dailyGoal) * 60) || prefs.dailyStudyTarget
    if (profile.avatar) prefs.avatar = profile.avatar
    const old = readJson('focusflow-prefs', null)
    if (old) {
      prefs.notificationPreferences.reminders = old.reminders !== false
      prefs.notificationPreferences.weeklyReport = old.weeklyReport !== false
    }
  } catch { /* ignore */ }
  return normalizePreferences(prefs)
}

export function readGuestPreferences() {
  const stored = readJson(GUEST_PREFERENCES_KEY, null)
  return stored ? normalizePreferences(stored) : legacyGuestPreferences()
}
export function readCachedPreferences() {
  const cached = readJson(preferencesCacheKey(), null)
  return cached ? normalizePreferences(cached) : null
}

function syncLegacyKeys(prefs) {
  try {
    localStorage.setItem('focusflow-theme', prefs.theme)
    localStorage.setItem('focusflow-accent', prefs.accentColor)
    const profile = readJson('focusflow-profile', {})
    writeJson('focusflow-profile', {
      ...profile,
      avatar: prefs.avatar,
      dailyGoal: String(Math.round((prefs.dailyStudyTarget / 60) * 10) / 10),
    })
  } catch { /* ignore */ }
}

export async function getPreferences() {
  if (!isAuthenticated()) return readGuestPreferences()
  const data = await call(() => api.get('/user/preferences'))
  const prefs = normalizePreferences(data.preferences || data)
  writeJson(preferencesCacheKey(), prefs)
  return prefs
}

export function mergePreferences(current, patch) {
  return normalizePreferences({
    ...current,
    ...patch,
    timerPreferences: { ...current.timerPreferences, ...(patch.timerPreferences || {}) },
    notificationPreferences: {
      ...current.notificationPreferences, ...(patch.notificationPreferences || {}),
    },
  })
}

export async function savePreferences(patch, current) {
  const base = current || (isAuthenticated() ? (readCachedPreferences() || readGuestPreferences()) : readGuestPreferences())
  const merged = mergePreferences(base, patch)
  syncLegacyKeys(merged)
  if (!isAuthenticated()) {
    writeJson(GUEST_PREFERENCES_KEY, merged)
    emit(PREFERENCES_EVENT, { preferences: merged })
    return merged
  }
  writeJson(preferencesCacheKey(), merged) // local cache first: UI never waits on API
  emit(PREFERENCES_EVENT, { preferences: merged })
  const apiPrefs = {
    ...merged,
    accentColor: accentPreset(merged.accentColor).primary, // API stores hex; reads map back to preset id
    timerPreferences: {
      focus: merged.timerPreferences.focusDuration,
      shortBreak: merged.timerPreferences.shortBreakDuration,
      longBreak: merged.timerPreferences.longBreakDuration,
      longBreakInterval: merged.timerPreferences.longBreakInterval,
    },
    notificationPreferences: {
      master: merged.notificationPreferences.enabled,
      studyReminders: merged.notificationPreferences.reminders,
      achievements: merged.notificationPreferences.achievements,
      goals: merged.notificationPreferences.goals,
      weeklyReport: merged.notificationPreferences.weeklyReport,
      browserNotifications: merged.notificationPreferences.browserNotifications,
    },
  }
  const data = await call(() => api.put('/user/preferences', apiPrefs))
  const saved = normalizePreferences(data.preferences || merged)
  writeJson(preferencesCacheKey(), saved)
  emit(PREFERENCES_EVENT, { preferences: saved })
  return saved
}

// --- Guest stores ---------------------------------------------------------------

function readNotificationStore(key) {
  const raw = readJson(key, null)
  if (Array.isArray(raw)) return { items: raw.map(normalizeNotification).filter(Boolean), generatedKeys: [] }
  return {
    items: Array.isArray(raw?.items) ? raw.items.map(normalizeNotification).filter(Boolean) : [],
    generatedKeys: Array.isArray(raw?.generatedKeys) ? raw.generatedKeys : [],
  }
}
function writeNotificationStore(key, store) {
  writeJson(key, {
    items: store.items.slice(0, 200),
    generatedKeys: store.generatedKeys.slice(-2000),
  })
}

const RECENT_MS = 7 * 86400000
const isRecent = (iso, now) => {
  const t = new Date(iso).getTime()
  return Number.isFinite(t) && t <= now.getTime() + 60000 && now.getTime() - t <= RECENT_MS
}

function categoryAllowed(type, prefs) {
  const n = prefs.notificationPreferences
  if (!n.enabled) return false
  if (type === 'reminder') return n.reminders
  if (type === 'achievement' || type === 'level') return n.achievements
  if (type === 'goal' || type === 'task') return n.goals
  if (type === 'weekly') return n.weeklyReport
  return true // session, streak, system: master toggle only
}

/** Generate deduped in-app notifications from freshly computed facts. */
function generateGuestNotifications({ summary, facts, tasks, prefs, now }) {
  const store = readNotificationStore(GUEST_NOTIFICATIONS_KEY)
  const known = new Set([
    ...store.generatedKeys,
    ...store.items.map((n) => n.dedupeKey).filter(Boolean),
  ])
  const desired = []
  const push = (dedupeKey, type, title, message, createdAt, relatedEntityId = null) => {
    if (!categoryAllowed(type, prefs)) return
    desired.push({ dedupeKey, type, title, message, createdAt, relatedEntityId })
  }

  for (const s of facts.completed) {
    if (!isRecent(s.endedAt, now)) continue
    push(`session:${s.id}`, 'session', 'Focus session complete',
      `${s.subjectName || s.subject || 'Study'} · ${Math.round((s.actualDurationMs || 0) / 60000)} minutes saved. +10 XP`,
      s.endedAt, s.id)
  }
  for (const { goal, achievedAt } of facts.achievedGoals) {
    if (!isRecent(achievedAt, now)) continue
    push(`goal:${goal.id}`, 'goal', 'Goal achieved',
      `“${goal.title}” is complete. +25 XP`, achievedAt, goal.id)
  }
  for (const a of summary.achievements) {
    if (!a.unlocked || !a.unlockedAt || !isRecent(a.unlockedAt, now)) continue
    push(`achievement:${a.id}`, 'achievement', 'Achievement unlocked',
      `${a.title} — ${a.description}`, a.unlockedAt, a.id)
  }
  // Level-ups: find when cumulative XP crossed each threshold.
  if (summary.xp.level > 1) {
    const sorted = [...summary.xp.ledger].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    let cumulative = 0
    const thresholds = [100, 250, 500, 1000, 2000]
    const names = ['Learner', 'Focus Explorer', 'Productivity Builder', 'Focus Master', 'Productivity Champion']
    for (const entry of sorted) {
      cumulative += Number(entry.amount ?? entry.xp) || 0
      thresholds.forEach((threshold, i) => {
        if (cumulative >= threshold && isRecent(entry.createdAt, now)) {
          push(`level:${i + 2}`, 'level', 'Level up',
            `You reached Level ${i + 2} · ${names[i]}.`, entry.createdAt, String(i + 2))
        }
      })
    }
  }
  for (const m of facts.streakMilestones) {
    if (!isRecent(m.createdAt, now)) continue
    push(`streak:${m.threshold}:${m.runStart}`, 'streak', `${m.threshold}-day streak`,
      `You studied ${m.threshold} days in a row. Keep it going.`, m.createdAt, m.runStart)
  }
  for (const week of facts.perfectWeeks) {
    const createdAt = summary.xp.ledger.find((e) => e.key === `weekly:${week.weekStart}`)?.createdAt
    if (!createdAt || !isRecent(createdAt, now)) continue
    push(`weekly-perfect:${week.weekStart}`, 'weekly', 'Perfect week',
      `You hit your full weekly target for the week of ${week.weekStart}. +50 XP`,
      createdAt, week.weekStart)
  }
  // Weekly report for last week, once the new week has started.
  const prevWeekStart = addDaysToKey(facts.weekStart, -7)
  const prevWeekMinutes = summary.weeklySummary.previousWeekMinutes
  if (prevWeekMinutes > 0) {
    push(`weekly-report:${prevWeekStart}`, 'weekly', 'Weekly report ready',
      `Last week you focused for ${prevWeekMinutes} minutes. Open Reports for the full summary.`,
      now.toISOString(), prevWeekStart)
  }
  for (const task of tasks || []) {
    if (!task || task.status === 'Completed' || !task.dueDate) continue
    if (task.dueDate > facts.today) continue
    const overdue = task.dueDate < facts.today
    push(`task-due:${task.id}:${task.dueDate}`, 'task',
      overdue ? 'Task overdue' : 'Task due today',
      `“${task.title}” ${overdue ? `was due ${task.dueDate}` : 'is due today'}.`,
      now.toISOString(), task.id)
  }

  let added = 0
  for (const item of desired) {
    if (known.has(item.dedupeKey)) continue
    known.add(item.dedupeKey)
    store.generatedKeys.push(item.dedupeKey)
    store.items.unshift(normalizeNotification({ id: newId('notif'), read: false, ...item }))
    added += 1
  }
  store.items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  if (added > 0) writeNotificationStore(GUEST_NOTIFICATIONS_KEY, store)
  return store.items
}

// --- Summary sync -----------------------------------------------------------------

export async function syncGamification(preferences) {
  if (!isAuthenticated()) {
    const prefs = preferences ? normalizePreferences(preferences) : readGuestPreferences()
    const [sessions, goals, subjects, tasks] = await Promise.all([
      listSessions(), listGoals(), listSubjects(), listTasks(),
    ])
    const existingLedger = readJson(GUEST_LEDGER_KEY, [])
    const existingUnlocks = readJson(GUEST_UNLOCKS_KEY, {})
    const now = new Date()
    const { summary, facts } = computeGamification({
      sessions, goals, subjects, preferences: prefs, existingLedger, existingUnlocks, now,
    })
    writeJson(GUEST_LEDGER_KEY, summary.xp.ledger)
    const unlocks = { ...existingUnlocks }
    for (const a of summary.achievements) {
      if (a.unlocked && a.unlockedAt && !unlocks[a.id]) unlocks[a.id] = a.unlockedAt
    }
    writeJson(GUEST_UNLOCKS_KEY, unlocks)
    const notifications = generateGuestNotifications({ summary, facts, tasks, prefs, now })
    const reminders = readJson(GUEST_REMINDERS_KEY, []).map(normalizeReminder).filter(Boolean)
    return {
      summary,
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
      reminders,
      guest: true,
    }
  }

  const [summaryData, notifData, reminderData] = await Promise.all([
    call(() => api.get('/gamification')),
    call(() => api.get('/notifications')),
    call(() => api.get('/reminders')),
  ])
  const summary = normalizeSummary(summaryData, preferences)
  const local = readNotificationStore(localNotificationsKey()).items
  const notifications = [
    ...(notifData.notifications || []).map(normalizeNotification).filter(Boolean),
    ...local,
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return {
    summary,
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    reminders: (reminderData.reminders || []).map(normalizeReminder).filter(Boolean),
    guest: false,
  }
}

export async function getSummary(preferences) {
  return (await syncGamification(preferences)).summary
}

// --- Notifications CRUD -------------------------------------------------------------

const isLocalNotification = (id) => String(id).startsWith('local-')

function mutateLocalNotifications(key, fn) {
  const store = readNotificationStore(key)
  store.items = fn(store.items)
  writeNotificationStore(key, store)
  return store.items
}

export async function markNotificationRead(id) {
  if (!isAuthenticated()) {
    mutateLocalNotifications(GUEST_NOTIFICATIONS_KEY,
      (items) => items.map((n) => (n.id === id ? { ...n, read: true } : n)))
  } else if (isLocalNotification(id)) {
    mutateLocalNotifications(localNotificationsKey(),
      (items) => items.map((n) => (n.id === id ? { ...n, read: true } : n)))
  } else {
    await call(() => api.patch(`/notifications/${encodeURIComponent(id)}/read`, { read: true }))
  }
  emit(GAMIFICATION_EVENT)
}

export async function markAllNotificationsRead() {
  if (!isAuthenticated()) {
    mutateLocalNotifications(GUEST_NOTIFICATIONS_KEY,
      (items) => items.map((n) => ({ ...n, read: true })))
  } else {
    mutateLocalNotifications(localNotificationsKey(),
      (items) => items.map((n) => ({ ...n, read: true })))
    await call(() => api.patch('/notifications/read-all'))
  }
  emit(GAMIFICATION_EVENT)
}

export async function deleteNotification(id) {
  if (!isAuthenticated()) {
    // generatedKeys tombstones stay, so deleted items never regenerate.
    mutateLocalNotifications(GUEST_NOTIFICATIONS_KEY,
      (items) => items.filter((n) => n.id !== id))
  } else if (isLocalNotification(id)) {
    mutateLocalNotifications(localNotificationsKey(),
      (items) => items.filter((n) => n.id !== id))
  } else {
    await call(() => api.delete(`/notifications/${encodeURIComponent(id)}`))
  }
  emit(GAMIFICATION_EVENT)
}

// --- Reminders CRUD -------------------------------------------------------------------

export async function listReminders() {
  if (!isAuthenticated()) {
    return readJson(GUEST_REMINDERS_KEY, []).map(normalizeReminder).filter(Boolean)
  }
  const data = await call(() => api.get('/reminders'))
  return (data.reminders || []).map(normalizeReminder).filter(Boolean)
}

/** Suppress today's occurrence when a reminder is set well after its time. */
function suppressionDate(reminder, now = new Date()) {
  if (!reminder.enabled) return reminder.lastFiredDate || null
  const tz = reminder.timezone
  const today = dateKeyInTimezone(now, tz)
  const weekday = new Date(parseKeyUtc(today)).getUTCDay()
  if (!reminder.activeDays.includes(weekday)) return reminder.lastFiredDate || null
  const { hour, minute } = timeInTimezone(now, tz)
  const [rh, rm] = reminder.reminderTime.split(':').map(Number)
  const minutesPast = (hour * 60 + minute) - (rh * 60 + rm)
  return minutesPast > 15 ? today : (reminder.lastFiredDate || null)
}

export async function createReminder(payload) {
  const reminder = normalizeReminder({ ...payload, id: payload.id || newId('reminder') })
  reminder.lastFiredDate = suppressionDate(reminder)
  if (!isAuthenticated()) {
    const reminders = await listReminders()
    writeJson(GUEST_REMINDERS_KEY, [...reminders, reminder])
    emit(GAMIFICATION_EVENT)
    return reminder
  }
  const data = await call(() => api.post('/reminders', toApiReminder(reminder)))
  emit(GAMIFICATION_EVENT)
  return normalizeReminder(data.reminder || reminder)
}

export async function updateReminder(id, patch) {
  if (!isAuthenticated()) {
    const reminders = await listReminders()
    const existing = reminders.find((r) => r.id === id)
    if (!existing) throw new Error('Reminder not found.')
    let next = normalizeReminder({ ...existing, ...patch, id })
    if (patch.reminderTime || patch.activeDays || patch.enabled === true) {
      next = { ...next, lastFiredDate: suppressionDate(next) }
    }
    writeJson(GUEST_REMINDERS_KEY, reminders.map((r) => (r.id === id ? next : r)))
    emit(GAMIFICATION_EVENT)
    return next
  }
  const data = await call(() => api.put(`/reminders/${encodeURIComponent(id)}`, toApiReminder(patch)))
  emit(GAMIFICATION_EVENT)
  return normalizeReminder(data.reminder || { ...patch, id })
}

export async function deleteReminder(id) {
  if (!isAuthenticated()) {
    const reminders = await listReminders()
    writeJson(GUEST_REMINDERS_KEY, reminders.filter((r) => r.id !== id))
  } else {
    await call(() => api.delete(`/reminders/${encodeURIComponent(id)}`))
  }
  emit(GAMIFICATION_EVENT)
}

// --- Reminder scheduling ----------------------------------------------------------------

/** Next occurrence per enabled reminder, soonest first. */
export function upcomingReminders(reminders, now = new Date()) {
  const out = []
  for (const reminder of reminders || []) {
    if (!reminder.enabled) continue
    const tz = reminder.timezone
    const today = dateKeyInTimezone(now, tz)
    const { hour, minute } = timeInTimezone(now, tz)
    const nowMinutes = hour * 60 + minute
    const [rh, rm] = reminder.reminderTime.split(':').map(Number)
    for (let ahead = 0; ahead <= 7; ahead += 1) {
      const date = addDaysToKey(today, ahead)
      const weekday = new Date(parseKeyUtc(date)).getUTCDay()
      if (!reminder.activeDays.includes(weekday)) continue
      if (ahead === 0 && rh * 60 + rm <= nowMinutes) continue
      out.push({ reminder, date, daysAhead: ahead, time: reminder.reminderTime })
      break
    }
  }
  return out.sort((a, b) => a.daysAhead - b.daysAhead || a.time.localeCompare(b.time))
}

function dueReminders(reminders, now = new Date()) {
  return (reminders || []).filter((reminder) => {
    if (!reminder.enabled) return false
    const tz = reminder.timezone
    const today = dateKeyInTimezone(now, tz)
    if (reminder.lastFiredDate === today) return false
    const weekday = new Date(parseKeyUtc(today)).getUTCDay()
    if (!reminder.activeDays.includes(weekday)) return false
    const { hour, minute } = timeInTimezone(now, tz)
    const [rh, rm] = reminder.reminderTime.split(':').map(Number)
    return hour * 60 + minute >= rh * 60 + rm
  })
}

/**
 * Fire due reminders (called on an interval while the app is open).
 * Creates a deduped in-app notification per reminder+date and stamps
 * lastFiredDate. Returns the fired reminders for toast/browser alerts.
 */
export async function fireDueReminders(reminders, prefs) {
  const due = dueReminders(reminders)
  if (!due.length) return []
  const fired = []
  for (const reminder of due) {
    const today = dateKeyInTimezone(new Date(), reminder.timezone)
    const notification = normalizeNotification({
      id: isAuthenticated() ? `local-${newId('notif')}` : newId('notif'),
      title: reminder.title,
      message: reminder.message || 'Time for your study session.',
      type: 'reminder',
      read: false,
      relatedEntityId: reminder.id,
      dedupeKey: `reminder:${reminder.id}:${today}`,
      createdAt: new Date().toISOString(),
    })
    const key = isAuthenticated() ? localNotificationsKey() : GUEST_NOTIFICATIONS_KEY
    const store = readNotificationStore(key)
    const known = new Set([...store.generatedKeys, ...store.items.map((n) => n.dedupeKey)])
    const alreadyKnown = known.has(notification.dedupeKey)
    if (!alreadyKnown) {
      store.generatedKeys.push(notification.dedupeKey)
      if (categoryAllowed('reminder', prefs || defaultPreferences())) {
        store.items.unshift(notification)
      }
      writeNotificationStore(key, store)
    }
    let stamped = false
    try {
      if (!isAuthenticated()) {
        const all = await listReminders()
        writeJson(GUEST_REMINDERS_KEY,
          all.map((r) => (r.id === reminder.id ? { ...r, lastFiredDate: today } : r)))
      } else {
        await api.put(`/reminders/${encodeURIComponent(reminder.id)}`, { lastFiredDate: today })
      }
      stamped = true
    } catch { /* dedupe key still prevents a repeat notification */ }
    // Toast once: skip if this firing was already notified and we still
    // cannot stamp lastFiredDate (would otherwise repeat every minute).
    if (!alreadyKnown || stamped) fired.push(reminder)
  }
  if (fired.length) emit(GAMIFICATION_EVENT)
  return fired
}

/** Only ever call from an explicit user toggle. Returns the permission. */
export async function requestBrowserNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  try { return await Notification.requestPermission() } catch { return 'denied' }
}
export function browserNotificationPermission() {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}
export function showBrowserNotification(title, body) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body })
      return true
    }
  } catch { /* best effort */ }
  return false
}
