/**
 * Timer state persistence (Phase 2: localStorage).
 * Phase 6 can move this behind the same load/save interface backed by an API.
 */
export const TIMER_KEY = 'focusflow-timer-v1'

export const MODES = {
  pomodoro: { id: 'pomodoro', label: 'Pomodoro', kind: 'focus', durationMs: 25 * 60 * 1000 },
  shortBreak: { id: 'shortBreak', label: 'Short Break', kind: 'break', durationMs: 5 * 60 * 1000 },
  longBreak: { id: 'longBreak', label: 'Long Break', kind: 'break', durationMs: 15 * 60 * 1000 },
  custom: { id: 'custom', label: 'Custom Timer', kind: 'focus', durationMs: null }, // from customMinutes
  stopwatch: { id: 'stopwatch', label: 'Stopwatch', kind: 'focus', durationMs: null }, // counts up
}

export const DEFAULT_SUBJECTS = ['Mathematics', 'Physics', 'Programming', 'Chemistry', 'English Literature']

export const DEFAULT_TIMER_STATE = {
  version: 1,
  mode: 'pomodoro',
  status: 'idle', // idle | running | paused | completed
  durationMs: MODES.pomodoro.durationMs,
  endAt: null, // epoch ms — the single source of truth while running
  remainingMs: MODES.pomodoro.durationMs, // used while idle/paused/completed
  startedAt: null, // epoch ms of first start (for the session record)
  sessionId: null, // id of the in-progress run; makes completion idempotent
  cycleCompleted: 0, // completed Pomodoro sessions in the current cycle (longBreakInterval)
  subject: 'Programming',
  subjectId: 'subj-programming', // managed subject id (Phase 3); subject is the name snapshot
  customSubjects: [],
  customMinutes: 30,
  nextMode: null, // suggested mode after completion/skip
  // Stopwatch (count-up): accumulatedMs + (running ? now - segmentStartedAt : 0)
  stopwatchAccumulatedMs: 0,
  stopwatchSegmentStartedAt: null,
  settings: { sound: true, notifications: false, autoStartNext: false },
}

export const DEFAULT_TIMER_PREFERENCES = {
  focusDuration: 25, shortBreakDuration: 5, longBreakDuration: 15, longBreakInterval: 4,
}

/**
 * Duration for a mode. Phase 7: timerPreferences (minutes, from Settings)
 * override the Phase 2 defaults for Pomodoro / breaks; custom + stopwatch
 * are unaffected.
 */
export function durationForMode(mode, customMinutes, timerPreferences) {
  if (mode === 'stopwatch') return 0
  if (mode === 'custom') return Math.max(1, customMinutes || 30) * 60 * 1000
  const prefs = { ...DEFAULT_TIMER_PREFERENCES, ...(timerPreferences || {}) }
  const minutes = {
    pomodoro: prefs.focusDuration,
    shortBreak: prefs.shortBreakDuration,
    longBreak: prefs.longBreakDuration,
  }[mode]
  if (minutes) return Math.max(1, minutes) * 60 * 1000
  return MODES[mode]?.durationMs ?? MODES.pomodoro.durationMs
}

function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_TIMER_STATE }
  const mode = MODES[raw.mode] ? raw.mode : 'pomodoro'
  const customMinutes = Math.min(720, Math.max(1, Number(raw.customMinutes) || 30))
  const durationMs = Number(raw.durationMs) > 0 ? Number(raw.durationMs) : durationForMode(mode, customMinutes)
  const status = ['idle', 'running', 'paused', 'completed'].includes(raw.status) ? raw.status : 'idle'
  return {
    ...DEFAULT_TIMER_STATE,
    ...raw,
    mode,
    status,
    customMinutes,
    durationMs,
    endAt: status === 'running' && Number(raw.endAt) > 0 ? Number(raw.endAt) : null,
    remainingMs: Math.min(durationMs, Math.max(0, Number(raw.remainingMs ?? durationMs))),
    cycleCompleted: Math.min(12, Math.max(0, Number(raw.cycleCompleted) || 0)),
    subject: typeof raw.subject === 'string' && raw.subject ? raw.subject : DEFAULT_TIMER_STATE.subject,
    customSubjects: Array.isArray(raw.customSubjects) ? raw.customSubjects.filter((s) => typeof s === 'string') : [],
    nextMode: MODES[raw.nextMode] && raw.nextMode !== 'stopwatch' ? raw.nextMode : null,
    subjectId: typeof raw.subjectId === 'string' && raw.subjectId ? raw.subjectId : DEFAULT_TIMER_STATE.subjectId,
    stopwatchAccumulatedMs: Math.max(0, Number(raw.stopwatchAccumulatedMs) || 0),
    stopwatchSegmentStartedAt: status === 'running' && Number(raw.stopwatchSegmentStartedAt) > 0
      ? Number(raw.stopwatchSegmentStartedAt) : null,
    settings: { ...DEFAULT_TIMER_STATE.settings, ...(raw.settings || {}) },
  }
}

export function loadTimerState() {
  try {
    const raw = localStorage.getItem(TIMER_KEY)
    return sanitize(raw ? JSON.parse(raw) : null)
  } catch {
    return { ...DEFAULT_TIMER_STATE }
  }
}

export function saveTimerState(state) {
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify(state))
  } catch {
    // Non-fatal: timer keeps working in memory.
  }
}
