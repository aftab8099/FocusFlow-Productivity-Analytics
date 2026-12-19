import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Play, Pause, RotateCcw, SkipForward, Brain, Coffee, Moon, SlidersHorizontal,
  Plus, Trash2, Volume2, Bell, Zap, CheckCircle2, Clock, Target, History, Repeat, Timer as TimerIcon, Save,
} from 'lucide-react'
import { Button, Card, Select, Badge, Input, Switch } from '@/components/ui/primitives'
import { SectionTitle } from '@/components/dashboard/widgets'
import { useApp } from '@/context/AppContext'
import { usePreferences } from '@/context/PreferencesContext'
import { accentPreset, formatDateTimeWithPrefs, formatTimeWithPrefs } from '@/utils/preferences'
import { useTimer } from '@/hooks/useTimer'
import { MODES } from '@/services/timerStorage'
import {
  listSessions, deleteSession, clearSessions, getTodayStats, getAllTimeFocusMs,
} from '@/services/sessionService'
import { formatClock, formatDuration } from '@/utils/time'
import { listSubjects, saveSubject, PLANNER_EVENT } from '@/services/plannerService'
import { AUTH_EVENT } from '@/services/dataMode'
import { SESSIONS_EVENT } from '@/services/sessionService'
import { findSubjectByName } from '@/utils/subjectUtils'
import { playCompletionTone } from '@/utils/sound'
import { cn } from '@/utils/cn'

const MODE_TABS = [
  { id: 'pomodoro', icon: Brain },
  { id: 'shortBreak', icon: Coffee },
  { id: 'longBreak', icon: Moon },
  { id: 'custom', icon: SlidersHorizontal },
  { id: 'stopwatch', icon: TimerIcon },
]
const CUSTOM_PRESETS = [15, 30, 45, 60, 90]

function MiniStat({ label, value, detail, icon: Icon, testId }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-primary">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-1 text-2xl font-bold tracking-tight" data-testid={testId}>{value}</p>
      <p className="mt-0.5 text-[13px] text-muted-foreground">{detail}</p>
    </Card>
  )
}

function SettingRow({ icon: Icon, title, desc, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-[13px] text-muted-foreground">{desc}</p>
        </div>
      </div>
      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  )
}

export default function Timer() {
  const { toast, resolvedTheme } = useApp()
  const { preferences } = usePreferences()
  const [sessions, setSessions] = useState([])
  const [subjects, setSubjects] = useState([])
  const [confirmClear, setConfirmClear] = useState(false)
  const settingsRef = useRef({ sound: true, notifications: false })

  const refreshSessions = useCallback(async () => { try { setSessions(await listSessions()) } catch { setSessions([]) } }, [])
  useEffect(() => { refreshSessions() }, [refreshSessions])
  const refreshSubjects = useCallback(async () => { try { setSubjects(await listSubjects()) } catch { setSubjects([]) } }, [])
  useEffect(() => {
    refreshSubjects()
    const onAuth = () => { refreshSubjects(); refreshSessions() }
    window.addEventListener(PLANNER_EVENT, refreshSubjects)
    window.addEventListener(SESSIONS_EVENT, refreshSessions)
    window.addEventListener(AUTH_EVENT, onAuth)
    return () => {
      window.removeEventListener(PLANNER_EVENT, refreshSubjects)
      window.removeEventListener(SESSIONS_EVENT, refreshSessions)
      window.removeEventListener(AUTH_EVENT, onAuth)
    }
  }, [refreshSubjects, refreshSessions])

  const notify = useCallback((title, body) => {
    try {
      if (settingsRef.current.notifications && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body })
      }
    } catch { /* notifications are best-effort */ }
  }, [])

  const timer = useTimer({
    onComplete: useCallback((record, nextMode, { live, stopwatch }) => {
      refreshSessions()
      const nextLabel = MODES[nextMode].label
      if (live && settingsRef.current.sound) playCompletionTone()
      if (record && stopwatch) {
        notify('Stopwatch session saved', `${record.subject} · ${formatDuration(record.actualDurationMs)} counts toward your goals.`)
        toast(`Stopwatch saved — ${record.subject}, ${formatDuration(record.actualDurationMs)} now counts toward your goals.`)
      } else if (record) {
        notify('Focus session complete', `${record.subject} · ${formatDuration(record.actualDurationMs)} saved. Next: ${nextLabel}.`)
        toast(live
          ? `${record.subject} session complete — ${formatDuration(record.actualDurationMs)} saved. Next: ${nextLabel}.`
          : `Your ${record.subject} session finished while you were away — ${formatDuration(record.actualDurationMs)} saved. Next: ${nextLabel}.`)
      } else {
        notify('Break over', `Ready for the next focus session.`)
        toast(`Break complete. Next: ${nextLabel}.`)
      }
    }, [refreshSessions, toast, notify]),
    onSkip: useCallback((record, nextMode) => {
      refreshSessions()
      toast(record
        ? `Session skipped — ${formatDuration(record.actualDurationMs)} recorded as skipped (not counted in study time). Next: ${MODES[nextMode].label}.`
        : `Skipped. Next: ${MODES[nextMode].label}.`)
    }, [refreshSessions, toast]),
  })
  settingsRef.current = timer.settings

  const activeSubjects = subjects.filter((sub) => sub.active)
  // Keep timer subject in sync with managed subjects (renames, deletions, inactive).
  useEffect(() => {
    if (subjects.length === 0 || timer.status === 'running') return
    const current = subjects.find((sub) => sub.id === timer.subjectId)
    if (current?.active) {
      if (current.name !== timer.subject) timer.setSubject(current.name, current.id)
      return
    }
    const byName = findSubjectByName(activeSubjects, timer.subject)
    const fallback = byName || activeSubjects[0]
    if (fallback) timer.setSubject(fallback.name, fallback.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjects, timer.subjectId, timer.status])

  const [customHours, setCustomHours] = useState(String(Math.floor(timer.customMinutes / 60)))
  const [customMins, setCustomMins] = useState(String(timer.customMinutes % 60))
  const [customError, setCustomError] = useState('')
  const [newSubject, setNewSubject] = useState('')

  const today = getTodayStats(sessions)
  const allTimeMs = getAllTimeFocusMs(sessions)
  const customLocked = timer.mode === 'custom' && (timer.status === 'running' || timer.status === 'paused')
  const ringColor = !timer.isFocus ? '#059669' : timer.mode === 'custom' || timer.isStopwatch ? '#7c3aed' : (resolvedTheme === 'dark' ? accentPreset(preferences.accentColor).primaryDark : accentPreset(preferences.accentColor).primary)
  const R = 124
  const C = 2 * Math.PI * R
  const statusText =
    timer.status === 'running' ? (timer.isFocus ? 'Focusing' : 'On a break')
    : timer.status === 'paused' ? 'Paused'
    : timer.status === 'completed' ? 'Completed'
    : 'Ready'

  const applyCustom = () => {
    const h = Number(customHours)
    const m = Number(customMins)
    if (customHours === '' || customMins === '' || !Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0) {
      setCustomError('Enter whole numbers for hours and minutes.')
      return
    }
    if (m > 59) { setCustomError('Minutes must be between 0 and 59 — put extra time in hours.'); return }
    const total = h * 60 + m
    if (total === 0) { setCustomError('Duration must be at least 1 minute.'); return }
    if (total > 720) { setCustomError('Maximum custom duration is 12 hours.'); return }
    setCustomError('')
    timer.setCustomDuration(total)
    toast(`Custom timer set to ${formatDuration(total * 60000)}.`)
  }

  const pickPreset = (minutes) => {
    setCustomHours(String(Math.floor(minutes / 60)))
    setCustomMins(String(minutes % 60))
    setCustomError('')
    timer.setCustomDuration(minutes)
    toast(`Custom timer set to ${formatDuration(minutes * 60000)}.`)
  }

  const toggleNotifications = async (on) => {
    if (!on) { timer.updateSettings({ notifications: false }); toast('Browser notifications off.'); return }
    if (!('Notification' in window)) { toast('This browser does not support notifications.'); return }
    let permission = Notification.permission
    if (permission === 'default') permission = await Notification.requestPermission()
    if (permission === 'granted') {
      timer.updateSettings({ notifications: true })
      toast('Browser notifications on — we will ping you when a session finishes.')
    } else {
      timer.updateSettings({ notifications: false })
      toast('Notification permission was denied, so notifications stay off. In-app alerts still work.')
    }
  }

  const handleDelete = async (session) => {
    setSessions(await deleteSession(session.id))
    toast(`Deleted ${session.subject} session.`)
  }

  const handleClearAll = async () => {
    setSessions(await clearSessions())
    setConfirmClear(false)
    toast('All saved sessions cleared.')
  }

  const primaryAction = () => {
    if (timer.status === 'running') { timer.pause(); toast(timer.isStopwatch ? 'Stopwatch paused — elapsed time is kept.' : 'Timer paused — your remaining time is saved.') }
    else if (timer.status === 'paused') { timer.start(); toast('Timer resumed.') }
    else if (timer.status === 'completed') { timer.startNext(); toast(`${MODES[timer.nextMode || 'pomodoro'].label} started.`) }
    else { timer.start(); toast(timer.isStopwatch ? `Stopwatch started — ${timer.subject}. Save it when done to count toward goals.` : timer.isFocus ? `Focus started — ${timer.subject}, ${timer.modeInfo.label}.` : `${timer.modeInfo.label} started. Relax.`) }
  }

  return (
    <div className="fade-up space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Study Timer</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Pomodoro, custom timer and stopwatch with real saved sessions. Completed sessions
            automatically fill your goals on the
            Overview and My Goals pages.
          </p>
        </div>
        <Badge title="Sessions on this page are your real saved records, not demo data">
          <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Real saved sessions
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <MiniStat label="Today's focus" value={formatDuration(today.focusMs)} detail="Completed sessions only" icon={Clock} testId="today-focus" />
        <MiniStat label="Sessions today" value={String(today.count)} detail="Completed focus sessions" icon={Target} testId="today-count" />
        <MiniStat label="Pomodoro cycle" value={`${timer.cycleCompleted} / ${timer.timerPreferences.longBreakInterval}`} detail={`Long break after ${timer.timerPreferences.longBreakInterval} focus sessions`} icon={Repeat} testId="cycle-count" />
        <MiniStat label="All-time focus" value={formatDuration(allTimeMs)} detail={`${sessions.length} saved record${sessions.length === 1 ? '' : 's'}`} icon={History} testId="alltime-focus" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="flex flex-col items-center p-5 sm:p-6 xl:col-span-2">
          <div className="grid w-full max-w-2xl grid-cols-2 gap-2 sm:grid-cols-5" role="tablist" aria-label="Timer mode">
            {MODE_TABS.map(({ id, icon: Icon }) => (
              <button key={id} role="tab" aria-selected={timer.mode === id} data-testid={`mode-${id}`}
                onClick={() => timer.requestMode(id)}
                className={cn('rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer',
                  timer.mode === id
                    ? 'border-primary bg-accent text-primary'
                    : 'border-border text-muted-foreground hover:bg-muted')}>
                <span className="flex items-center justify-center gap-1.5"><Icon className="h-4 w-4" />{MODES[id].label.replace(' Timer', '')}</span>
                <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">
                  {id === 'custom' ? `${formatDuration(timer.customMinutes * 60000)} focus`
                    : id === 'stopwatch' ? 'Count up, save to count'
                    : id === 'pomodoro' ? `${timer.timerPreferences.focusDuration} min focus`
                    : id === 'shortBreak' ? `${timer.timerPreferences.shortBreakDuration} min break`
                    : `${timer.timerPreferences.longBreakDuration} min break`}
                </span>
              </button>
            ))}
          </div>

          {timer.pendingMode && (
            <div className="mt-4 flex w-full max-w-xl flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm dark:border-amber-500/40 dark:bg-amber-500/10" role="alert">
              <p>Timer is in progress. Switching to <strong>{MODES[timer.pendingMode].label}</strong> will reset it without saving.</p>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => { timer.confirmModeSwitch(); toast(`Switched to ${MODES[timer.pendingMode].label}.`) }}>Switch anyway</Button>
                <Button size="sm" variant="outline" onClick={timer.cancelModeSwitch}>Keep current</Button>
              </div>
            </div>
          )}

          {timer.status === 'completed' && (
            <div className="mt-4 flex w-full max-w-xl flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm dark:border-emerald-500/40 dark:bg-emerald-500/10" role="status" data-testid="completed-banner">
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {timer.isFocus
                  ? `${timer.subject} session complete and saved. Time for a ${MODES[timer.nextMode || 'shortBreak'].label.toLowerCase()}.`
                  : `Break over. Ready for your next focus session?`}
              </p>
              <div className="flex gap-2">
                <Button size="sm" data-testid="start-next" onClick={() => { timer.startNext(); toast(`${MODES[timer.nextMode || 'pomodoro'].label} started.`) }}>
                  Start {MODES[timer.nextMode || 'pomodoro'].label}
                </Button>
                <Button size="sm" variant="outline" onClick={timer.dismissCompleted}>Not now</Button>
              </div>
            </div>
          )}

          <div className="relative my-6 h-[272px] w-[272px] max-w-full sm:h-[296px] sm:w-[296px]">
            <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="140" cy="140" r={R} fill="none" stroke="var(--muted)" strokeWidth="12" />
              <circle cx="140" cy="140" r={R} fill="none" stroke={ringColor} strokeWidth="12" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C - timer.progress * C}
                className="transition-[stroke-dashoffset] duration-200 ease-linear" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <Badge className={!timer.isFocus ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : ''}>
                {timer.isFocus ? <Brain className="mr-1 h-3.5 w-3.5" /> : <Coffee className="mr-1 h-3.5 w-3.5" />}
                {timer.modeInfo.label} · {statusText}
              </Badge>
              <p className={cn('mt-2 font-bold tabular-nums tracking-tight',
                  (timer.isStopwatch ? timer.elapsedMs : timer.durationMs) >= 3600000 ? 'text-5xl' : 'text-6xl')}
                data-testid="timer-display"
                aria-label={timer.isStopwatch ? `Elapsed ${formatClock(timer.elapsedMs)}` : `Time remaining ${formatClock(timer.remainingMs)}`}>
                {formatClock(timer.isStopwatch ? timer.elapsedMs : timer.remainingMs)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {timer.isFocus ? timer.subject : 'Step away, breathe, hydrate'}
              </p>
              {timer.isStopwatch && timer.status !== 'idle' && (
                <p className="mt-0.5 text-[13px] text-muted-foreground">Save it to count toward goals — unsaved time does not count</p>
              )}
              {timer.status === 'running' && timer.endAt && (
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  Ends at {formatTimeWithPrefs(timer.endAt, preferences)}
                </p>
              )}
              {timer.status === 'paused' && <p className="mt-0.5 text-[13px] text-muted-foreground">Remaining time is saved — safe to reload</p>}
            </div>
          </div>

          <div className="flex items-center gap-2" aria-label={`Cycle progress: ${timer.cycleCompleted} of ${timer.timerPreferences.longBreakInterval} focus sessions`}>
            {Array.from({ length: timer.timerPreferences.longBreakInterval }).map((_, i) => (
              <span key={i} className={cn('h-2.5 w-2.5 rounded-full transition-colors',
                i < timer.cycleCompleted ? 'bg-primary' : 'bg-muted border border-border')} />
            ))}
            <span className="ml-1.5 text-[13px] text-muted-foreground">
              {timer.cycleCompleted >= timer.timerPreferences.longBreakInterval ? 'Cycle complete — long break time' : `${timer.cycleCompleted} of ${timer.timerPreferences.longBreakInterval} focus sessions this cycle`}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Button className="h-11 px-7 text-[15px]" data-testid="timer-primary" onClick={primaryAction}>
              {timer.status === 'running' ? <><Pause /> Pause</>
                : timer.status === 'paused' ? <><Play className="fill-current" /> Resume</>
                : timer.status === 'completed' ? <><Play className="fill-current" /> Start {MODES[timer.nextMode || 'pomodoro'].label}</>
                : <><Play className="fill-current" /> Start</>}
            </Button>
            <Button variant="outline" className="h-11" data-testid="timer-reset"
              disabled={timer.status === 'idle' && timer.elapsedMs === 0}
              onClick={() => { timer.reset(); toast(timer.isStopwatch ? 'Stopwatch discarded. Nothing was saved, so it does not count toward goals.' : 'Timer reset. Nothing was saved.') }}>
              <RotateCcw /> Reset
            </Button>
            {timer.isStopwatch ? (
              <Button variant="outline" className="h-11" data-testid="stopwatch-save"
                disabled={timer.elapsedMs < 1000}
                onClick={() => { if (!timer.saveStopwatch()) toast('Study for at least a few seconds before saving.') }}>
                <Save /> Save as focus session
              </Button>
            ) : (
              <Button variant="outline" className="h-11" data-testid="timer-skip"
                disabled={timer.status === 'idle' || timer.status === 'completed'}
                onClick={timer.skip}>
                <SkipForward /> Skip
              </Button>
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionTitle title="Session setup" subtitle="Subject and duration for focus time" />
            <div className="space-y-4 text-sm">
              <div>
                <p className="mb-1.5 font-medium">Subject</p>
                <Select className="w-full" value={timer.subjectId || ''} aria-label="Subject selector"
                  data-testid="timer-subject"
                  disabled={timer.status === 'running' || !timer.isFocus || activeSubjects.length === 0}
                  onChange={(e) => {
                    const sub = activeSubjects.find((x) => x.id === e.target.value)
                    if (sub) { timer.setSubject(sub.name, sub.id); toast(`Subject set to ${sub.name}.`) }
                  }}>
                  {activeSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {!timer.isFocus ? 'Breaks have no subject and are not counted as study time.'
                    : timer.status === 'running' ? 'Subject is locked while the timer runs.'
                    : 'Completed sessions are saved under this subject and fill matching goals. Manage subjects on My Goals.'}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <Input value={newSubject} onChange={(e) => setNewSubject(e.target.value)}
                    placeholder="Add your own subject…" aria-label="New subject name" maxLength={40}
                    disabled={timer.status === 'running'}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.nextSibling?.click() }} />
                  <Button variant="outline" disabled={timer.status === 'running' || !newSubject.trim()}
                    onClick={async () => {
                      try {
                        const { subject } = await saveSubject({ name: newSubject.trim(), icon: 'Sparkles', color: '#7c3aed', description: 'Added from the Study Timer', active: true })
                        await refreshSubjects()
                        timer.setSubject(subject.name, subject.id)
                        toast(`Subject “${subject.name}” added and selected. It also appears in My Goals.`)
                        setNewSubject('')
                      } catch (err) { toast(err.message) }
                    }}>
                    <Plus /> Add
                  </Button>
                </div>
              </div>

              {timer.mode === 'custom' ? (
                <div>
                  <p className="mb-1.5 font-medium">Custom duration</p>
                  <div className="flex flex-wrap gap-2">
                    {CUSTOM_PRESETS.map((p) => (
                      <button key={p} data-testid={`preset-${p}`} disabled={customLocked} onClick={() => pickPreset(p)}
                        className={cn('rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors',
                          timer.customMinutes === p ? 'border-primary bg-accent text-primary' : 'border-border text-muted-foreground hover:bg-muted',
                          customLocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer')}>
                        {p}m
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex items-end gap-2">
                    <label className="flex-1 text-[13px] text-muted-foreground">Hours
                      <Input className="mt-1" type="number" min="0" max="12" inputMode="numeric"
                        data-testid="custom-hours" value={customHours} disabled={customLocked}
                        onChange={(e) => setCustomHours(e.target.value)} aria-label="Custom hours" />
                    </label>
                    <label className="flex-1 text-[13px] text-muted-foreground">Minutes
                      <Input className="mt-1" type="number" min="0" max="59" inputMode="numeric"
                        data-testid="custom-minutes" value={customMins} disabled={customLocked}
                        onChange={(e) => setCustomMins(e.target.value)} aria-label="Custom minutes" />
                    </label>
                    <Button data-testid="custom-apply" disabled={customLocked} onClick={applyCustom}>Set</Button>
                  </div>
                  {customError && <p className="mt-2 text-[13px] font-medium text-rose-500" role="alert" data-testid="custom-error">{customError}</p>}
                  <p className="mt-1.5 text-[13px] text-muted-foreground">
                    {customLocked ? 'Reset the timer to change the duration.' : 'Between 1 minute and 12 hours.'}
                  </p>
                </div>
              ) : timer.isStopwatch ? (
                <div className="rounded-xl bg-muted p-4 text-[13px] leading-relaxed text-muted-foreground">
                  <p className="font-semibold text-foreground">How the stopwatch counts</p>
                  It counts up for as long as you study. Press <strong>Save as focus session</strong> and
                  the time is recorded as completed focus — it fills matching goals. Reset discards it,
                  and unsaved stopwatch time never counts.
                </div>
              ) : (
                <div className="rounded-xl bg-muted p-4 text-[13px] leading-relaxed text-muted-foreground">
                  <p className="font-semibold text-foreground">The Pomodoro cycle</p>
                  {timer.timerPreferences.focusDuration} min focus → {timer.timerPreferences.shortBreakDuration} min short break.
                  After every {timer.timerPreferences.longBreakInterval} completed focus sessions you earn a{' '}
                  {timer.timerPreferences.longBreakDuration} min long break. The dots under the timer track your cycle.
                  Change these durations in Settings → Study Preferences.
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle title="Timer settings" subtitle="Saved in this browser" />
            <div className="divide-y divide-border/60">
              <SettingRow icon={Volume2} title="Completion sound" desc="Play a chime when a session ends"
                checked={timer.settings.sound}
                onChange={(on) => { timer.updateSettings({ sound: on }); if (on) playCompletionTone(); toast(`Completion sound ${on ? 'on' : 'off'}.`) }} />
              <SettingRow icon={Bell} title="Browser notifications" desc="Ping you even in another tab"
                checked={timer.settings.notifications} onChange={toggleNotifications} />
              <SettingRow icon={Zap} title="Auto-start next" desc="Start the break/focus automatically"
                checked={timer.settings.autoStartNext}
                onChange={(on) => { timer.updateSettings({ autoStartNext: on }); toast(`Auto-start next ${on ? 'on' : 'off'}.`) }} />
            </div>
            <div className="mt-3 rounded-xl bg-muted p-4 text-[13px] leading-relaxed text-muted-foreground">
              <p className="font-semibold text-foreground">How saving works</p>
              Completed focus sessions are saved below, counted in today&apos;s stats, and fill
              matching goals. Skipped sessions are recorded but not counted. Reset saves nothing,
              breaks never count, and stopwatch time counts only when you save it.
            </div>
          </Card>
        </div>
      </div>

      <Card className="p-5">
        <SectionTitle title="Saved Sessions" subtitle="Your real session records — newest first"
          action={sessions.length > 0 && !confirmClear && (
            <Button variant="outline" size="sm" data-testid="clear-all" onClick={() => setConfirmClear(true)}>
              <Trash2 /> Clear all
            </Button>
          )} />
        {confirmClear && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm dark:border-rose-500/40 dark:bg-rose-500/10" role="alert">
            <p>Delete all {sessions.length} saved sessions? This cannot be undone.</p>
            <div className="flex gap-2">
              <Button size="sm" className="bg-rose-600 hover:bg-rose-500 dark:bg-rose-600 dark:hover:bg-rose-500" data-testid="clear-all-confirm" onClick={handleClearAll}>
                Yes, clear all
              </Button>
              <Button size="sm" variant="outline" onClick={() => setConfirmClear(false)}>Cancel</Button>
            </div>
          </div>
        )}
        {sessions.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-10 text-center" data-testid="empty-sessions">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
              <History className="h-6 w-6" />
            </span>
            <p className="mt-3 font-semibold">No saved sessions yet</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Finish a focus session above and it will appear here with subject, duration and time.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                  {['Subject', 'Date & time', 'Duration', 'Type', 'Status', ''].map((h, i) => (
                    <th key={i} className="px-2 py-2.5 font-semibold first:pl-0 last:pr-0">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} data-testid="session-row" className="border-b border-border/60 last:border-0 hover:bg-muted/50">
                    <td className="px-2 py-3 pl-0 font-medium">{s.subject}</td>
                    <td className="px-2 py-3 text-muted-foreground">{formatDateTimeWithPrefs(s.endedAt, preferences)}</td>
                    <td className="px-2 py-3">
                      {formatDuration(s.actualDurationMs)}
                      {s.actualDurationMs !== s.plannedDurationMs && (
                        <span className="text-muted-foreground"> of {formatDuration(s.plannedDurationMs)}</span>
                      )}
                    </td>
                    <td className="px-2 py-3"><Badge className="bg-muted text-muted-foreground">{s.type}</Badge></td>
                    <td className="px-2 py-3">
                      <span className={cn('inline-flex items-center gap-1 text-[13px] font-medium capitalize',
                        s.status === 'completed' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400')}>
                        {s.status === 'completed' ? <CheckCircle2 className="h-4 w-4" /> : <SkipForward className="h-4 w-4" />}
                        {s.status}
                      </span>
                    </td>
                    <td className="px-2 py-3 pr-0 text-right">
                      <button onClick={() => handleDelete(s)} aria-label={`Delete ${s.subject} session`}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
