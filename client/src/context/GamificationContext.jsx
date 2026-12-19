import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from 'react'
import { Link } from 'react-router-dom'
import { PartyPopper } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import { usePreferences } from '@/context/PreferencesContext'
import {
  syncGamification, markNotificationRead, markAllNotificationsRead,
  deleteNotification, createReminder, updateReminder, deleteReminder,
  fireDueReminders, showBrowserNotification,
  GAMIFICATION_EVENT, PREFERENCES_EVENT,
} from '@/services/gamificationService'
import { SESSIONS_EVENT } from '@/services/sessionService'
import { PLANNER_EVENT } from '@/services/plannerService'
import { AUTH_EVENT } from '@/services/dataMode'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/primitives'
import { AchievementIcon } from '@/components/gamification/widgets'

const GamificationContext = createContext(null)
export const useGamificationContext = () => useContext(GamificationContext)

const CONFETTI_COLORS = ['#4f46e5', '#f59e0b', '#10b981', '#ec4899', '#38bdf8', '#a78bfa']

function seenKey(user) {
  const scope = user ? String(user.id || user._id || user.email || 'user') : 'guest'
  return `focusflow-seen-achievements-${scope}`
}
function readSeen(user) {
  try { return new Set(JSON.parse(localStorage.getItem(seenKey(user)) || '[]')) } catch { return new Set() }
}

/**
 * One shared gamification state for the whole app (Phase 7): summary,
 * notifications, reminders, celebration modal and the reminder checker.
 * Refreshes on session/planner/auth/preference changes.
 */
export function GamificationProvider({ children }) {
  const { user, authLoading } = useAuth()
  const { toast } = useApp()
  const { preferences } = usePreferences()
  const [summary, setSummary] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [reminders, setReminders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [celebration, setCelebration] = useState([])
  const prefsRef = useRef(preferences)
  prefsRef.current = preferences
  const remindersRef = useRef(reminders)
  remindersRef.current = reminders
  const userRef = useRef(user)
  userRef.current = user
  const refreshTimer = useRef(null)
  const refreshing = useRef(false)
  const queued = useRef(false)

  const refresh = useCallback(async () => {
    if (refreshing.current) { queued.current = true; return }
    refreshing.current = true
    try {
      const result = await syncGamification(prefsRef.current)
      setSummary(result.summary)
      setNotifications(result.notifications)
      setReminders(result.reminders)
      setError(null)
      // Celebration: unlocked achievements this user/guest has not seen yet,
      // shown once per unlock (seen set persists in localStorage).
      const seen = readSeen(userRef.current)
      const unseen = result.summary.achievements.filter((a) => a.unlocked && !seen.has(a.id))
      if (unseen.length) setCelebration((prev) => (prev.length ? prev : unseen))
    } catch (err) {
      // Logged-in backend down: keep last known state, surface the error.
      // Guest mode never reaches the network, so it cannot land here.
      setError(err.message || 'Could not load gamification data.')
    } finally {
      refreshing.current = false
      setLoading(false)
      if (queued.current) { queued.current = false; refresh() }
    }
  }, [])

  const scheduleRefresh = useCallback(() => {
    clearTimeout(refreshTimer.current)
    refreshTimer.current = setTimeout(refresh, 250)
  }, [refresh])

  // Preferences restored after login change timezone/targets: re-sync.
  const prefsSyncKey = `${preferences.timezone}|${preferences.dailyStudyTarget}|${JSON.stringify(preferences.notificationPreferences)}`
  const lastPrefsSyncKey = useRef(null)
  useEffect(() => {
    if (authLoading) return
    if (lastPrefsSyncKey.current === null) { lastPrefsSyncKey.current = prefsSyncKey; return }
    if (lastPrefsSyncKey.current !== prefsSyncKey) {
      lastPrefsSyncKey.current = prefsSyncKey
      scheduleRefresh()
    }
  }, [prefsSyncKey, authLoading, scheduleRefresh])

  useEffect(() => {
    if (authLoading) return undefined
    refresh()
    const events = [SESSIONS_EVENT, PLANNER_EVENT, AUTH_EVENT, GAMIFICATION_EVENT, PREFERENCES_EVENT]
    events.forEach((e) => window.addEventListener(e, scheduleRefresh))
    return () => events.forEach((e) => window.removeEventListener(e, scheduleRefresh))
  }, [authLoading, refresh, scheduleRefresh])

  // Reminder checker: every 60s while the app is open (plus on load).
  useEffect(() => {
    if (authLoading) return undefined
    let alive = true
    const check = async () => {
      if (!remindersRef.current.length) return
      try {
        const fired = await fireDueReminders(remindersRef.current, prefsRef.current)
        if (!alive || !fired.length) return
        for (const reminder of fired) {
          toast(`Reminder: ${reminder.title}${reminder.message ? ` — ${reminder.message}` : ''}`)
          const notifPrefs = prefsRef.current.notificationPreferences
          if (notifPrefs.enabled && notifPrefs.reminders && notifPrefs.browserNotifications) {
            showBrowserNotification(reminder.title, reminder.message || 'Time for your study session.')
          }
        }
        scheduleRefresh()
      } catch { /* reminder check is best-effort */ }
    }
    const first = setTimeout(check, 1500)
    const interval = setInterval(check, 60000)
    return () => { alive = false; clearTimeout(first); clearInterval(interval) }
  }, [authLoading, scheduleRefresh, toast])

  const dismissCelebration = useCallback(() => {
    setCelebration((prev) => {
      if (prev.length) {
        const seen = readSeen(userRef.current)
        prev.forEach((a) => seen.add(a.id))
        try { localStorage.setItem(seenKey(userRef.current), JSON.stringify([...seen])) } catch { /* ignore */ }
      }
      return []
    })
  }, [])

  const actions = {
    markRead: useCallback(async (id) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
      try { await markNotificationRead(id) } catch (err) { toast(err.message); scheduleRefresh() }
    }, [scheduleRefresh, toast]),
    markAllRead: useCallback(async () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      try { await markAllNotificationsRead(); toast('All notifications marked as read.') }
      catch (err) { toast(err.message); scheduleRefresh() }
    }, [scheduleRefresh, toast]),
    removeNotification: useCallback(async (id) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id))
      try { await deleteNotification(id) } catch (err) { toast(err.message); scheduleRefresh() }
    }, [scheduleRefresh, toast]),
    addReminder: useCallback(async (payload) => {
      const created = await createReminder(payload)
      scheduleRefresh()
      return created
    }, [scheduleRefresh]),
    editReminder: useCallback(async (id, patch) => {
      const updated = await updateReminder(id, patch)
      scheduleRefresh()
      return updated
    }, [scheduleRefresh]),
    removeReminder: useCallback(async (id) => {
      setReminders((prev) => prev.filter((r) => r.id !== id))
      try { await deleteReminder(id) } catch (err) { toast(err.message); scheduleRefresh() }
    }, [scheduleRefresh, toast]),
  }

  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <GamificationContext.Provider value={{
      summary, notifications, unreadCount, reminders, loading, error,
      guest: !user, refresh, ...actions,
    }}>
      {children}
      <Modal
        open={celebration.length > 0}
        onOpenChange={(open) => { if (!open) dismissCelebration() }}
        title={celebration.length > 1 ? 'Achievements unlocked' : 'Achievement unlocked'}
        description="Your focus is paying off. Keep the streak alive."
      >
        <div className="relative mt-2 overflow-hidden" data-testid="achievement-celebration">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {Array.from({ length: 28 }).map((_, i) => (
              <span
                key={i}
                className="confetti-piece"
                style={{
                  left: `${(i * 37) % 100}%`,
                  background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                  animationDelay: `${(i % 10) * 0.12}s`,
                  transform: `rotate(${(i * 53) % 360}deg)`,
                }}
              />
            ))}
          </div>
          <div className="relative space-y-3 py-2">
            {celebration.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center gap-3.5 rounded-xl bg-accent px-4 py-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary text-white">
                  <AchievementIcon name={a.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold">{a.title}</p>
                  <p className="truncate text-sm text-muted-foreground">{a.description}</p>
                </div>
                <PartyPopper className="ml-auto h-5 w-5 shrink-0 text-primary" />
              </div>
            ))}
            {celebration.length > 5 && (
              <p className="text-center text-sm text-muted-foreground">
                and {celebration.length - 5} more on the Achievements page
              </p>
            )}
          </div>
          <div className="relative mt-5 flex justify-end gap-2">
            <Link to="/achievements" onClick={dismissCelebration}>
              <Button variant="outline">View achievements</Button>
            </Link>
            <Button onClick={dismissCelebration} data-testid="celebration-dismiss">Keep going</Button>
          </div>
        </div>
      </Modal>
    </GamificationContext.Provider>
  )
}
