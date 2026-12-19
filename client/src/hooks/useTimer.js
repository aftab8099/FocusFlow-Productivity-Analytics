import { useCallback, useEffect, useRef, useState } from 'react'
import { addSession } from '@/services/sessionService'
import { DEFAULT_SUBJECTS, MODES, durationForMode, loadTimerState, saveTimerState } from '@/services/timerStorage'
import { usePreferences } from '@/context/PreferencesContext'

const MIN_SKIP_RECORD_MS = 5000 // skipping after <5s of focus records nothing

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

function nextModeAfter(state, cycleCompleted, longBreakInterval = 4) {
  if (MODES[state.mode].kind === 'break') return 'pomodoro'
  if (state.mode === 'pomodoro' && cycleCompleted >= longBreakInterval) return 'longBreak'
  return 'shortBreak'
}

function buildRecord(state, status, endedAtMs, actualMs) {
  if (MODES[state.mode].kind !== 'focus') return null // breaks are not study sessions
  return {
    id: state.sessionId || newId(),
    subject: state.subject,
    subjectId: state.subjectId || null,
    subjectName: state.subject,
    type: state.mode === 'custom' ? 'Custom' : state.mode === 'stopwatch' ? 'Stopwatch' : 'Pomodoro',
    mode: state.mode,
    plannedDurationMs: state.durationMs,
    actualDurationMs: Math.round(actualMs),
    startedAt: new Date(state.startedAt || endedAtMs - actualMs).toISOString(),
    endedAt: new Date(endedAtMs).toISOString(),
    createdAt: new Date().toISOString(),
    status,
  }
}

function runningState(state, mode, timerPreferences) {
  const durationMs = durationForMode(mode, state.customMinutes, timerPreferences)
  const now = Date.now()
  return {
    ...state,
    mode,
    status: 'running',
    durationMs,
    remainingMs: durationMs,
    endAt: now + durationMs,
    startedAt: now,
    sessionId: newId(),
    nextMode: null,
    stopwatchAccumulatedMs: 0,
    stopwatchSegmentStartedAt: null,
  }
}

function idleState(state, mode, timerPreferences) {
  const durationMs = durationForMode(mode, state.customMinutes, timerPreferences)
  return {
    ...state,
    mode,
    status: 'idle',
    durationMs,
    remainingMs: durationMs,
    endAt: null,
    startedAt: null,
    sessionId: null,
    nextMode: null,
    stopwatchAccumulatedMs: 0,
    stopwatchSegmentStartedAt: null,
  }
}

/**
 * Timestamp-based timer engine.
 *
 * While running we store `endAt` (an absolute timestamp) and always derive
 * remaining = endAt - Date.now(). The interval below only triggers re-renders;
 * it never decrements a counter, so an inactive/throttled tab cannot make the
 * timer drift — returning to the tab shows the correct remaining time, and a
 * timer that expired while away completes exactly once (status is persisted
 * as 'completed' and the session record is idempotent by id).
 */
export function useTimer({ onComplete, onSkip } = {}) {
  const { preferences } = usePreferences()
  const timerPrefs = preferences.timerPreferences
  const timerPrefsRef = useRef(timerPrefs)
  timerPrefsRef.current = timerPrefs
  const [state, setState] = useState(loadTimerState)
  const [now, setNow] = useState(() => Date.now())
  const [pendingMode, setPendingMode] = useState(null)
  const callbacks = useRef({ onComplete, onSkip })
  callbacks.current = { onComplete, onSkip }
  const completedKeyRef = useRef(null)

  // Persist every state change (mode/status/endAt/cycle/subject/settings…)
  useEffect(() => saveTimerState(state), [state])

  // Phase 7: when timer preferences change (Settings save or login restore),
  // an idle timer adopts the new duration for its mode. A running/paused
  // timer is never disturbed; the next phase picks the new durations up.
  const prefsKey = `${timerPrefs.focusDuration}/${timerPrefs.shortBreakDuration}/${timerPrefs.longBreakDuration}/${timerPrefs.longBreakInterval}`
  const appliedPrefsKey = useRef(null)
  useEffect(() => {
    if (appliedPrefsKey.current === prefsKey) return
    appliedPrefsKey.current = prefsKey
    setState((s) => {
      if (s.status !== 'idle' || s.mode === 'custom' || s.mode === 'stopwatch') return s
      const durationMs = durationForMode(s.mode, s.customMinutes, timerPrefsRef.current)
      return durationMs === s.durationMs ? s : { ...s, durationMs, remainingMs: durationMs }
    })
  }, [prefsKey])

  // Re-render tick + correct time immediately when the tab becomes visible again
  useEffect(() => {
    if (state.status !== 'running') return
    const id = setInterval(() => setNow(Date.now()), 200)
    const onVisible = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [state.status])

  const isStopwatch = state.mode === 'stopwatch'
  const remainingMs = isStopwatch
    ? 0
    : state.status === 'running' && state.endAt ? Math.max(0, state.endAt - now) : state.remainingMs
  const stopwatchElapsedMs = isStopwatch
    ? state.stopwatchAccumulatedMs +
      (state.status === 'running' && state.stopwatchSegmentStartedAt
        ? Math.max(0, now - state.stopwatchSegmentStartedAt)
        : 0)
    : 0
  const elapsedMs = isStopwatch ? stopwatchElapsedMs : Math.max(0, state.durationMs - remainingMs)

  const finishCompletion = useCallback((current) => {
    const key = `${current.sessionId}:${current.endAt}`
    if (completedKeyRef.current === key) return
    completedKeyRef.current = key

    const endedAtMs = current.endAt
    const live = Date.now() - endedAtMs < 3000 // finished just now vs expired while away
    let cycleCompleted = current.cycleCompleted
    if (current.mode === 'pomodoro') cycleCompleted = Math.min(timerPrefsRef.current.longBreakInterval, cycleCompleted + 1)
    if (current.mode === 'longBreak') cycleCompleted = 0
    const nextMode = nextModeAfter(current, cycleCompleted, timerPrefsRef.current.longBreakInterval)
    const record = buildRecord(current, 'completed', endedAtMs, current.durationMs)

    const completedState = {
      ...current,
      status: 'completed',
      endAt: null,
      remainingMs: 0,
      cycleCompleted,
      nextMode,
    }
    // Auto-start only for live completions — never cascade through missed phases.
    setState(
      current.settings.autoStartNext && live
        ? runningState(completedState, nextMode, timerPrefsRef.current)
        : completedState,
    )
    if (record) {
      addSession(record).then((res) => callbacks.current.onComplete?.(record, nextMode, { live, ...res }))
    } else {
      callbacks.current.onComplete?.(null, nextMode, { live })
    }
  }, [])

  // Completion detection — also fires on mount if the timer expired while away.
  useEffect(() => {
    if (state.mode !== 'stopwatch' && state.status === 'running' && state.endAt && now >= state.endAt) finishCompletion(state)
  }, [state, now, finishCompletion])

  const start = useCallback(() => {
    setState((s) => {
      if (s.status === 'running') return s
      if (s.mode === 'stopwatch') {
        const nowMs = Date.now()
        return {
          ...s, status: 'running', stopwatchSegmentStartedAt: nowMs,
          startedAt: s.startedAt || nowMs, sessionId: s.sessionId || newId(), nextMode: null,
        }
      }
      if (s.status === 'paused') return { ...s, status: 'running', endAt: Date.now() + s.remainingMs }
      if (s.status === 'completed') return runningState(s, s.nextMode || 'pomodoro', timerPrefsRef.current)
      const nowMs = Date.now()
      return {
        ...s,
        status: 'running',
        endAt: nowMs + s.remainingMs,
        startedAt: nowMs,
        sessionId: newId(),
        nextMode: null,
      }
    })
    setNow(Date.now())
  }, [])

  const pause = useCallback(() => {
    setState((s) => {
      if (s.status !== 'running') return s
      if (s.mode === 'stopwatch') {
        return {
          ...s, status: 'paused', stopwatchSegmentStartedAt: null,
          stopwatchAccumulatedMs: s.stopwatchAccumulatedMs +
            (s.stopwatchSegmentStartedAt ? Math.max(0, Date.now() - s.stopwatchSegmentStartedAt) : 0),
        }
      }
      return s.endAt
        ? { ...s, status: 'paused', remainingMs: Math.max(0, s.endAt - Date.now()), endAt: null }
        : s
    })
  }, [])

  /**
   * Explicitly save stopwatch time as a completed focus session.
   * Unsaved stopwatch time is never recorded and never counts toward goals.
   */
  const saveStopwatch = useCallback(() => {
    if (state.mode !== 'stopwatch') return null
    const nowMs = Date.now()
    const elapsed = state.stopwatchAccumulatedMs +
      (state.status === 'running' && state.stopwatchSegmentStartedAt
        ? Math.max(0, nowMs - state.stopwatchSegmentStartedAt) : 0)
    if (elapsed < 1000) return null
    const saved = {
      ...buildRecord(state, 'completed', nowMs, elapsed),
      plannedDurationMs: Math.round(elapsed),
    }
    setState((s) => idleState(s, 'stopwatch', timerPrefsRef.current))
    addSession(saved).then((res) => callbacks.current.onComplete?.(saved, 'pomodoro', { live: true, stopwatch: true, ...res }))
    return saved
  }, [state])
  const reset = useCallback(() => {
    setPendingMode(null)
    setState((s) => idleState(s, s.mode, timerPrefsRef.current))
  }, [])

  const skip = useCallback(() => {
    setState((s) => {
      if (s.mode === 'stopwatch') return s
      if (s.status !== 'running' && s.status !== 'paused') return s
      const nowMs = Date.now()
      const remaining = s.status === 'running' && s.endAt ? Math.max(0, s.endAt - nowMs) : s.remainingMs
      const elapsed = Math.max(0, s.durationMs - remaining)
      const cycleCompleted = s.mode === 'longBreak' ? 0 : s.cycleCompleted
      const nextMode = nextModeAfter(s, cycleCompleted, timerPrefsRef.current.longBreakInterval)
      const record =
        elapsed >= MIN_SKIP_RECORD_MS ? buildRecord(s, 'skipped', nowMs, elapsed) : null
      const base = { ...s, cycleCompleted }
      if (record) {
        addSession(record).then((res) => callbacks.current.onSkip?.(record, nextMode, res))
      } else {
        // Defer so the toast does not fire during render/state update.
        queueMicrotask(() => callbacks.current.onSkip?.(null, nextMode, { added: false }))
      }
      return s.settings.autoStartNext ? runningState(base, nextMode, timerPrefsRef.current) : idleState(base, nextMode, timerPrefsRef.current)
    })
  }, [])

  const requestMode = useCallback(
    (mode) => {
      if (mode === state.mode) return
      const inProgress = (state.status === 'running' || state.status === 'paused') && elapsedMs > 1000
      if (inProgress) setPendingMode(mode)
      else setState((s) => idleState(s, mode, timerPrefsRef.current))
    },
    [state.mode, state.status, elapsedMs],
  )

  const confirmModeSwitch = useCallback(() => {
    if (!pendingMode) return
    setState((s) => idleState(s, pendingMode, timerPrefsRef.current))
    setPendingMode(null)
  }, [pendingMode])

  const startNext = useCallback(() => {
    setState((s) => runningState(s, s.nextMode || 'pomodoro', timerPrefsRef.current))
    setNow(Date.now())
  }, [])

  const dismissCompleted = useCallback(() => {
    setState((s) => idleState(s, s.nextMode || s.mode, timerPrefsRef.current))
  }, [])

  const setSubject = useCallback((subject, subjectId) => {
    setState((s) => (s.status === 'running' ? s : { ...s, subject, subjectId: subjectId || s.subjectId }))
  }, [])

  const addSubject = useCallback((name) => {
    const clean = name.trim().slice(0, 40)
    if (!clean) return false
    setState((s) => {
      const exists = [...DEFAULT_SUBJECTS, ...s.customSubjects].some(
        (x) => x.toLowerCase() === clean.toLowerCase(),
      )
      return {
        ...s,
        subject: clean,
        customSubjects: exists ? s.customSubjects : [...s.customSubjects, clean],
      }
    })
    return true
  }, [])

  const setCustomDuration = useCallback((minutes) => {
    setState((s) => {
      const next = { ...s, customMinutes: minutes }
      if (s.mode === 'custom' && (s.status === 'idle' || s.status === 'completed')) {
        return idleState(next, 'custom', timerPrefsRef.current)
      }
      return next
    })
  }, [])

  const updateSettings = useCallback((patch) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
  }, [])

  return {
    ...state,
    timerPreferences: timerPrefs,
    modeInfo: MODES[state.mode],
    isFocus: MODES[state.mode].kind === 'focus',
    subjects: [...DEFAULT_SUBJECTS, ...state.customSubjects],
    remainingMs,
    elapsedMs,
    isStopwatch,
    progress: isStopwatch
      ? (elapsedMs % 3600000) / 3600000
      : state.durationMs ? Math.min(1, elapsedMs / state.durationMs) : 0,
    pendingMode,
    start,
    pause,
    reset,
    skip,
    saveStopwatch,
    requestMode,
    confirmModeSwitch,
    cancelModeSwitch: () => setPendingMode(null),
    startNext,
    dismissCompleted,
    setSubject,
    addSubject,
    setCustomDuration,
    updateSettings,
  }
}
