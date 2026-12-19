import { isSameLocalDay } from '@/utils/time'

/**
 * Session persistence service (Phase 6: dual-mode).
 * Guest = localStorage, logged in = MongoDB API (see bottom of file).
 *
 * The UI only talks to this module, never to localStorage directly.
 * Every function returns a Promise (async-friendly) so Phase 6 can swap the
 * internals for MongoDB API calls (fetch('/api/sessions') etc.) without
 * changing any component or hook code.
 *
 * A session record:
 * {
 *   id, subject, subjectId, subjectName, type: 'Pomodoro' | 'Custom' | 'Stopwatch', mode,
 *   plannedDurationMs, actualDurationMs,
 *   startedAt, endedAt, createdAt,   // ISO strings
 *   status: 'completed' | 'skipped'
 * }
 * Breaks are never stored here — study stats stay clean.
 */
export const SESSIONS_KEY = 'focusflow-sessions-v1'

function readAll() {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const SESSIONS_EVENT = 'focusflow:sessions-changed'

function writeAll(sessions) {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions))
  } catch {
    // Storage full/blocked — the in-memory UI state still reflects the session.
  }
  // Goals/dashboard derive progress from sessions; let them refresh live.
  try { window.dispatchEvent(new CustomEvent(SESSIONS_EVENT)) } catch { /* non-browser */ }
}

const byNewest = (a, b) => new Date(b.endedAt) - new Date(a.endedAt)

async function localListSessions() {
  return readAll().sort(byNewest)
}

/** Idempotent by session id: saving the same completion twice stores it once. */
async function localAddSession(record) {
  const sessions = readAll()
  if (sessions.some((s) => s.id === record.id)) return { added: false, sessions: sessions.sort(byNewest) }
  const next = [record, ...sessions].sort(byNewest)
  writeAll(next)
  return { added: true, sessions: next }
}

async function localDeleteSession(id) {
  const next = readAll().filter((s) => s.id !== id).sort(byNewest)
  writeAll(next)
  return next
}

async function localClearSessions() {
  writeAll([])
  return []
}

/** Stats count completed focus sessions only — skipped ones are history, not study time. */
export function getTodayStats(sessions, now = new Date()) {
  const completedToday = sessions.filter(
    (s) => s.status === 'completed' && isSameLocalDay(new Date(s.endedAt), now),
  )
  return {
    focusMs: completedToday.reduce((sum, s) => sum + (s.actualDurationMs || 0), 0),
    count: completedToday.length,
  }
}

export function getAllTimeFocusMs(sessions) {
  return sessions
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + (s.actualDurationMs || 0), 0)
}

// ---------------------------------------------------------------------------
// Phase 6 dual-mode layer: guest -> localStorage (above), logged in -> API.
// The API cache keeps the same synchronous-feeling shapes the UI expects.
// ---------------------------------------------------------------------------
import api from './api'
import { isAuthenticated, AUTH_EVENT } from './dataMode'

const PENDING_KEY = 'focusflow-pending-sessions-v1'
let cache = null
let cachePromise = null

function emitChange() {
  try { window.dispatchEvent(new CustomEvent(SESSIONS_EVENT)) } catch { /* non-browser */ }
}
try {
  window.addEventListener(AUTH_EVENT, () => { cache = null; cachePromise = null })
} catch { /* non-browser */ }

async function fetchAllSessions() {
  const all = []
  let page = 1
  for (;;) {
    const { data } = await api.get('/sessions', { params: { page, limit: 1000 } })
    all.push(...data.sessions)
    if (page >= data.pagination.pages) break
    page += 1
  }
  return all.sort(byNewest)
}

export async function listSessions() {
  if (!isAuthenticated()) return localListSessions()
  if (cache) return cache
  if (!cachePromise) {
    cachePromise = fetchAllSessions()
      .then((sessions) => { cache = sessions; return sessions })
      .finally(() => { cachePromise = null })
  }
  return cachePromise
}

function queuePending(record) {
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]')
    if (!pending.some((s) => s.id === record.id)) {
      localStorage.setItem(PENDING_KEY, JSON.stringify([...pending, record]))
    }
  } catch { /* ignore */ }
}

/** Retry sessions that completed while the backend was unreachable. */
export async function flushPendingSessions() {
  if (!isAuthenticated()) return 0
  let pending = []
  try { pending = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]') } catch { pending = [] }
  if (!pending.length) return 0
  const remaining = []
  for (const record of pending) {
    try { await api.post('/sessions', record) } catch { remaining.push(record) }
  }
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(remaining)) } catch { /* ignore */ }
  if (remaining.length < pending.length) { cache = null; emitChange() }
  return pending.length - remaining.length
}

export async function addSession(record) {
  if (!isAuthenticated()) return localAddSession(record)
  try {
    const { data } = await api.post('/sessions', record)
    if (cache && data.added) cache = [data.session, ...cache].sort(byNewest)
    else if (cache && !cache.some((s) => s.id === data.session.id)) {
      cache = [data.session, ...cache].sort(byNewest)
    }
    emitChange()
    return { added: data.added, sessions: cache || [data.session] }
  } catch (err) {
    queuePending(record) // never lose a completed session
    return { added: false, queued: true, error: err, sessions: cache || [] }
  }
}

export async function deleteSession(id) {
  if (!isAuthenticated()) return localDeleteSession(id)
  await api.delete(`/sessions/${encodeURIComponent(id)}`)
  cache = (cache || []).filter((s) => s.id !== id)
  emitChange()
  return cache
}

export async function clearSessions() {
  if (!isAuthenticated()) return localClearSessions()
  await api.delete('/sessions')
  cache = []
  emitChange()
  return cache
}

/** Raw guest records, for the one-time migration import. */
export function readLocalSessions() {
  return readAll()
}
