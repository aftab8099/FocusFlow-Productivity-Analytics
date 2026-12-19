import { useMemo, useState } from 'react'
import {
  Bell, BellRing, Check, CheckCheck, Trash2, Plus, Pencil, Clock, Info,
} from 'lucide-react'
import { Button, Card, Input, Select, Switch, Badge } from '@/components/ui/primitives'
import { Modal, ConfirmDialog, Skeleton } from '@/components/ui/Modal'
import { SectionTitle } from '@/components/dashboard/widgets'
import {
  GuestBadge, NOTIFICATION_TYPE_LABELS, notificationIcon,
} from '@/components/gamification/widgets'
import { useGamification } from '@/hooks/useGamification'
import { usePreferences } from '@/context/PreferencesContext'
import { useApp } from '@/context/AppContext'
import {
  upcomingReminders, requestBrowserNotificationPermission,
  browserNotificationPermission,
} from '@/services/gamificationService'
import {
  COMMON_TIMEZONES, formatDateTimeWithPrefs, formatDateWithPrefs,
  formatTimeWithPrefs, isValidTimezone,
} from '@/utils/preferences'
import { cn } from '@/utils/cn'

const DAY_LABELS = [
  { value: 1, label: 'Mon' }, { value: 2, label: 'Tue' }, { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' }, { value: 5, label: 'Fri' }, { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
]
const REMINDER_TYPES = [
  ['study', 'Study session'], ['goal', 'Goal check-in'], ['task', 'Task review'],
  ['break', 'Take a break'], ['custom', 'Custom'],
]
const typeLabel = (t) => REMINDER_TYPES.find(([v]) => v === t)?.[1] || 'Study session'
const daysLabel = (days) => (days.length === 7
  ? 'Every day'
  : DAY_LABELS.filter((d) => days.includes(d.value)).map((d) => d.label).join(', ') || 'No days')

function ReminderForm({ initial, preferences, onSave, onCancel }) {
  const [form, setForm] = useState(() => ({
    title: initial?.title || '',
    message: initial?.message || '',
    reminderType: initial?.reminderType || 'study',
    reminderTime: initial?.reminderTime || '18:00',
    activeDays: initial?.activeDays || [1, 2, 3, 4, 5],
    enabled: initial ? initial.enabled : true,
    timezone: initial?.timezone || preferences.timezone,
  }))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const toggleDay = (day) => set({
    activeDays: form.activeDays.includes(day)
      ? form.activeDays.filter((d) => d !== day)
      : [...form.activeDays, day].sort(),
  })
  const timezones = [...new Set([form.timezone, preferences.timezone, ...COMMON_TIMEZONES])]

  const submit = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) { setError('Give the reminder a title.'); return }
    if (!/^\d{2}:\d{2}$/.test(form.reminderTime)) { setError('Pick a reminder time.'); return }
    if (!form.activeDays.length) { setError('Choose at least one active day.'); return }
    if (!isValidTimezone(form.timezone)) { setError('That timezone is not valid.'); return }
    setSaving(true)
    try {
      await onSave({ ...form, title: form.title.trim(), message: form.message.trim() })
    } catch (err) {
      setError(err.message || 'Could not save the reminder.')
      setSaving(false)
    }
  }

  return (
    <form className="mt-4 space-y-4" onSubmit={submit}>
      <label className="block text-sm font-medium">Title
        <Input className="mt-1.5" value={form.title} maxLength={80} data-testid="reminder-title"
          placeholder="Evening study session" onChange={(e) => set({ title: e.target.value })} />
      </label>
      <label className="block text-sm font-medium">Message
        <Input className="mt-1.5" value={form.message} maxLength={160} data-testid="reminder-message"
          placeholder="Time to focus — one Pomodoro to start" onChange={(e) => set({ message: e.target.value })} />
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">Type
          <Select className="mt-1.5 w-full" value={form.reminderType} data-testid="reminder-type"
            onChange={(e) => set({ reminderType: e.target.value })}>
            {REMINDER_TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </Select>
        </label>
        <label className="block text-sm font-medium">Time
          <Input className="mt-1.5" type="time" value={form.reminderTime} data-testid="reminder-time"
            onChange={(e) => set({ reminderTime: e.target.value })} />
        </label>
      </div>
      <div>
        <p className="text-sm font-medium">Active days</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DAY_LABELS.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={form.activeDays.includes(value)}
              data-testid={`reminder-day-${label.toLowerCase()}`}
              onClick={() => toggleDay(value)}
              className={cn('rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
                form.activeDays.includes(value)
                  ? 'border-primary bg-primary text-white'
                  : 'border-border text-muted-foreground hover:bg-muted')}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <label className="block text-sm font-medium">Timezone
        <Select className="mt-1.5 w-full" value={form.timezone} data-testid="reminder-timezone"
          onChange={(e) => set({ timezone: e.target.value })}>
          {timezones.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
        </Select>
      </label>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Enabled</p>
          <p className="text-[13px] text-muted-foreground">Fire this reminder while FocusFlow is open</p>
        </div>
        <Switch label="Reminder enabled" checked={form.enabled} onChange={(v) => set({ enabled: v })} />
      </div>
      {error && <p className="text-sm font-medium text-rose-500" role="alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving} data-testid="reminder-save">
          {saving ? 'Saving…' : initial ? 'Save reminder' : 'Create reminder'}
        </Button>
      </div>
    </form>
  )
}

export default function Notifications() {
  const {
    notifications, unreadCount, reminders, loading, error, guest,
    markRead, markAllRead, removeNotification, addReminder, editReminder, removeReminder,
  } = useGamification()
  const { preferences, savePreferences } = usePreferences()
  const { toast } = useApp()
  const [filter, setFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [permission, setPermission] = useState(browserNotificationPermission)

  const typesPresent = useMemo(
    () => [...new Set(notifications.map((n) => n.type))],
    [notifications],
  )
  const visible = filter === 'all' ? notifications : notifications.filter((n) => n.type === filter)
  const upcoming = useMemo(() => upcomingReminders(reminders), [reminders])
  const browserEnabled = preferences.notificationPreferences.browserNotifications

  const toggleBrowserNotifications = async (on) => {
    if (!on) {
      try {
        await savePreferences({ notificationPreferences: { browserNotifications: false } })
        toast('Browser notifications off. In-app notifications still work.')
      } catch { toast('Browser notifications off on this device.') }
      return
    }
    // Permission is requested only here, on this explicit toggle.
    const result = await requestBrowserNotificationPermission()
    setPermission(result)
    if (result === 'granted') {
      try {
        await savePreferences({ notificationPreferences: { enabled: true, browserNotifications: true } })
        toast('Browser notifications on — reminders will ping you while FocusFlow is open.')
      } catch { toast('Browser notifications on for this device.') }
    } else if (result === 'unsupported') {
      toast('This browser does not support notifications. In-app notifications still work.')
    } else {
      toast('Notification permission was denied, so browser notifications stay off. In-app notifications still work.')
    }
  }

  const saveReminder = async (payload) => {
    if (editing) {
      await editReminder(editing.id, payload)
      toast('Reminder updated.')
    } else {
      await addReminder(payload)
      toast('Reminder created.')
    }
    setFormOpen(false)
    setEditing(null)
  }

  if (loading && !notifications.length && !reminders.length) {
    return (
      <div className="space-y-6" aria-label="Loading notifications">
        <Skeleton className="h-20" /><Skeleton className="h-72" /><Skeleton className="h-72" />
      </div>
    )
  }

  return (
    <div className="fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight">Notifications</h2>
            {guest && <GuestBadge />}
            {unreadCount > 0 && <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400">{unreadCount} unread</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {guest
              ? 'Generated locally from your sessions, goals, streaks and reminders in this browser.'
              : 'Sessions, goals, achievements, streaks and reminders from your account.'}
          </p>
          {error && (
            <p className="mt-2 rounded-lg bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-600 dark:text-rose-400" role="alert">{error}</p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" onClick={markAllRead} data-testid="mark-all-read">
            <CheckCheck /> Mark all as read
          </Button>
        )}
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
              <BellRing className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">Browser notifications</p>
              <p className="max-w-md text-[13px] text-muted-foreground">
                {permission === 'denied'
                  ? 'Permission is denied in this browser, so reminders arrive as in-app notifications only. You can re-allow notifications in your browser site settings.'
                  : 'Get a browser ping when a reminder fires. Permission is asked only when you turn this on.'}
              </p>
            </div>
          </div>
          <Switch label="Browser notifications" checked={browserEnabled && permission === 'granted'}
            onChange={toggleBrowserNotifications} />
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-[13px] text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          Reminders fire while FocusFlow is open in your browser.
        </p>
      </Card>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-5">
        <Card className="p-5 xl:col-span-3">
          <SectionTitle title="All notifications" subtitle="Newest first" />
          <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Notification filter">
            {['all', ...typesPresent].map((t) => (
              <button key={t} role="tab" aria-selected={filter === t} onClick={() => setFilter(t)}
                data-testid={`notification-filter-${t}`}
                className={cn('rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
                  filter === t ? 'border-primary bg-primary text-white' : 'border-border text-muted-foreground hover:bg-muted')}>
                {t === 'all' ? 'All' : NOTIFICATION_TYPE_LABELS[t] || t}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-10 text-center" data-testid="notifications-empty">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
                <Bell className="h-6 w-6" />
              </span>
              <p className="mt-3 font-semibold">No notifications</p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {filter === 'all'
                  ? 'Complete a focus session, achieve a goal or create a reminder and it will show up here.'
                  : 'Nothing of this type yet.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {visible.map((n) => {
                const Icon = notificationIcon(n.type)
                return (
                  <li key={n.id} data-testid="notification-row"
                    className={cn('flex items-start gap-3.5 py-3.5 first:pt-1 last:pb-1', !n.read && 'rounded-lg bg-accent/40 px-2 -mx-2')}>
                    <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                      n.read ? 'bg-muted text-muted-foreground' : 'bg-accent text-primary')}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cn('flex items-center gap-1.5 text-sm', !n.read && 'font-semibold')}>
                        <span className="truncate">{n.title}</span>
                        {!n.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" aria-label="Unread" />}
                        <Badge className="shrink-0 bg-muted text-muted-foreground">
                          {NOTIFICATION_TYPE_LABELS[n.type] || n.type}
                        </Badge>
                      </p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{n.message}</p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {formatDateTimeWithPrefs(n.createdAt, preferences)}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {!n.read && (
                        <button onClick={() => markRead(n.id)} aria-label={`Mark “${n.title}” as read`}
                          data-testid="notification-mark-read"
                          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer">
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      <button onClick={() => removeNotification(n.id)} aria-label={`Delete “${n.title}”`}
                        data-testid="notification-delete"
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-4 xl:col-span-2">
          <Card className="p-5" data-testid="reminders-section">
            <SectionTitle
              title="Reminders"
              subtitle="Reminders fire while FocusFlow is open in your browser."
              action={(
                <Button size="sm" data-testid="reminder-create"
                  onClick={() => { setEditing(null); setFormOpen(true) }}>
                  <Plus /> New
                </Button>
              )}
            />
            {reminders.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-muted-foreground">No reminders yet.</p>
                <Button size="sm" className="mt-3" onClick={() => { setEditing(null); setFormOpen(true) }}>
                  Create your first reminder
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-border/60">
                {reminders.map((r) => (
                  <li key={r.id} data-testid="reminder-row" className="py-3.5 first:pt-1 last:pb-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{r.title}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted-foreground">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          {formatTimeWithPrefs(r.reminderTime, preferences)} · {daysLabel(r.activeDays)}
                        </p>
                        <p className="text-[12px] text-muted-foreground">
                          {typeLabel(r.reminderType)} · {r.timezone}
                          {r.message ? ` · ${r.message}` : ''}
                        </p>
                      </div>
                      <Switch label={`Enable ${r.title}`} checked={r.enabled}
                        onChange={async (v) => {
                          try {
                            await editReminder(r.id, { enabled: v })
                            toast(`Reminder “${r.title}” ${v ? 'enabled' : 'disabled'}.`)
                          } catch (err) { toast(err.message) }
                        }} />
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      <Button size="sm" variant="outline" data-testid="reminder-edit"
                        onClick={() => { setEditing(r); setFormOpen(true) }}>
                        <Pencil /> Edit
                      </Button>
                      <Button size="sm" variant="ghost" data-testid="reminder-delete"
                        className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-500"
                        onClick={() => setDeleting(r)}>
                        <Trash2 /> Delete
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5" data-testid="upcoming-reminders">
            <SectionTitle title="Upcoming" subtitle="Next occurrence of each enabled reminder" />
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">No upcoming reminders. Enable one above.</p>
            ) : (
              <ul className="space-y-2.5">
                {upcoming.map(({ reminder, date, daysAhead, time }) => (
                  <li key={reminder.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium">{reminder.title}</span>
                    <span className="shrink-0 text-[13px] text-muted-foreground">
                      {daysAhead === 0 ? 'Today' : daysAhead === 1 ? 'Tomorrow' : formatDateWithPrefs(date, preferences)}
                      {' · '}{formatTimeWithPrefs(time, preferences)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={formOpen}
        onOpenChange={(open) => { setFormOpen(open); if (!open) setEditing(null) }}
        title={editing ? 'Edit reminder' : 'New reminder'}
        description="Reminders fire while FocusFlow is open in your browser."
        wide
      >
        {formOpen && (
          <ReminderForm
            key={editing?.id || 'new'}
            initial={editing}
            preferences={preferences}
            onSave={saveReminder}
            onCancel={() => { setFormOpen(false); setEditing(null) }}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => { if (!open) setDeleting(null) }}
        title="Delete reminder?"
        body={deleting ? `“${deleting.title}” will no longer fire.` : ''}
        confirmLabel="Delete reminder"
        testId="reminder-delete-confirm"
        onConfirm={async () => {
          await removeReminder(deleting.id)
          toast('Reminder deleted.')
        }}
      />
    </div>
  )
}
