import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Sun, Moon, Monitor, Save, LogOut, Lock, Check,
} from 'lucide-react'
import { Button, Card, Input, Select, Switch, Badge } from '@/components/ui/primitives'
import { SectionTitle } from '@/components/dashboard/widgets'
import { AvatarBadge, GuestBadge } from '@/components/gamification/widgets'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { usePreferences } from '@/context/PreferencesContext'
import { usePlanner } from '@/hooks/usePlanner'
import { updateProfile, changePassword } from '@/services/authService'
import {
  requestBrowserNotificationPermission, browserNotificationPermission,
} from '@/services/gamificationService'
import {
  ACCENT_PRESETS, AVATAR_PRESETS, COMMON_TIMEZONES, DATE_FORMATS,
  formatDateWithPrefs, formatTimeWithPrefs, isValidTimezone, browserTimezone,
} from '@/utils/preferences'
import { cn } from '@/utils/cn'

function ToggleRow({ label, desc, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-[13px] text-muted-foreground">{desc}</p>
      </div>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  )
}

export default function Settings() {
  const { user, updateUser, logout } = useAuth()
  const { toast } = useApp()
  const { preferences, savePreferences } = usePreferences()
  const { subjects } = usePlanner()

  const [profile, setProfile] = useState({ name: '', email: '' })
  const [study, setStudy] = useState(null)
  const [regional, setRegional] = useState(null)
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' })
  const [passwordError, setPasswordError] = useState('')
  const [permission, setPermission] = useState(browserNotificationPermission)

  // Seed editable forms from the account / guest profile + saved preferences.
  useEffect(() => {
    let guestProfile = {}
    try { guestProfile = JSON.parse(localStorage.getItem('focusflow-profile') || '{}') } catch { /* ignore */ }
    setProfile({
      name: user?.name || guestProfile.name || '',
      email: user?.email || guestProfile.email || '',
    })
  }, [user])
  // Re-seed editable forms when preferences load/change (e.g. restored after
  // login), but never wipe unsaved edits the user is typing.
  const studyDirty = useRef(false)
  const regionalDirty = useRef(false)
  useEffect(() => {
    if (!studyDirty.current) {
      setStudy({
        focusDuration: preferences.timerPreferences.focusDuration,
        shortBreakDuration: preferences.timerPreferences.shortBreakDuration,
        longBreakDuration: preferences.timerPreferences.longBreakDuration,
        longBreakInterval: preferences.timerPreferences.longBreakInterval,
        dailyStudyTarget: preferences.dailyStudyTarget,
        preferredSubjects: preferences.preferredSubjects,
      })
    }
    if (!regionalDirty.current) {
      setRegional({
        timezone: preferences.timezone,
        dateFormat: preferences.dateFormat,
        clockFormat: preferences.clockFormat,
      })
    }
  }, [preferences])
  const editStudy = (patch) => { studyDirty.current = true; setStudy((prev) => ({ ...prev, ...patch })) }
  const editRegional = (patch) => { regionalDirty.current = true; setRegional((prev) => ({ ...prev, ...patch })) }

  const save = async (patch, successMessage) => {
    try {
      await savePreferences(patch)
      toast(successMessage)
      return true
    } catch {
      toast('Saved on this device — syncing to your account failed. Check the server and save again.')
      return false
    }
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    const name = profile.name.trim()
    const email = profile.email.trim()
    if (!name) { toast('Name cannot be empty.'); return }
    if (user) {
      try {
        const result = await updateProfile({ name, email, avatar: preferences.avatar })
        if (result.user) updateUser(result.user)
        toast('Profile saved to your account.')
      } catch (err) { toast(err.message) }
    } else {
      try {
        const raw = JSON.parse(localStorage.getItem('focusflow-profile') || '{}')
        localStorage.setItem('focusflow-profile', JSON.stringify({ ...raw, name, email }))
      } catch { /* ignore */ }
      toast('Guest profile saved in this browser (local only).')
    }
  }

  const pickAvatar = async (avatar) => {
    await save({ avatar }, 'Avatar updated.')
    if (user) {
      try {
        const result = await updateProfile({
          name: profile.name.trim() || user.name, email: profile.email.trim() || user.email, avatar,
        })
        if (result.user) updateUser(result.user)
      } catch { /* preference already saved; profile sync is best-effort */ }
    }
  }

  const saveStudy = async (e) => {
    e.preventDefault()
    const num = (v, min, max) => Math.min(max, Math.max(min, Math.round(Number(v) || min)))
    await save({
      dailyStudyTarget: num(study.dailyStudyTarget, 5, 1440),
      preferredSubjects: study.preferredSubjects,
      timerPreferences: {
        focusDuration: num(study.focusDuration, 1, 720),
        shortBreakDuration: num(study.shortBreakDuration, 1, 180),
        longBreakDuration: num(study.longBreakDuration, 1, 360),
        longBreakInterval: num(study.longBreakInterval, 1, 12),
      },
    }, 'Study preferences saved — the timer uses these durations.')
    studyDirty.current = false
  }

  const saveRegional = async (e) => {
    e.preventDefault()
    if (!isValidTimezone(regional.timezone)) {
      toast('That timezone is not a valid IANA timezone.')
      return
    }
    await save(regional, 'Regional preferences saved.')
    regionalDirty.current = false
  }

  const toggleNotificationPref = async (key, value, label) => {
    if (key === 'enabled' && value) {
      // Enabling the master toggle may request browser permission (explicit action).
      const result = await requestBrowserNotificationPermission()
      setPermission(result)
      if (result === 'granted') {
        await save(
          { notificationPreferences: { enabled: true, browserNotifications: true } },
          'Notifications on, including browser pings for reminders.',
        )
        return
      }
      await save({ notificationPreferences: { enabled: true } },
        result === 'unsupported'
          ? 'In-app notifications on. This browser does not support browser notifications.'
          : 'In-app notifications on. Browser permission was denied, so no browser pings.')
      return
    }
    if (key === 'browserNotifications' && value) {
      const result = await requestBrowserNotificationPermission()
      setPermission(result)
      if (result !== 'granted') {
        toast(result === 'unsupported'
          ? 'This browser does not support notifications. In-app notifications still work.'
          : 'Notification permission was denied, so browser notifications stay off. In-app notifications still work.')
        return
      }
    }
    await save({ notificationPreferences: { [key]: value } }, `${label} ${value ? 'on' : 'off'} — preference saved.`)
  }

  const submitPassword = async (e) => {
    e.preventDefault()
    setPasswordError('')
    if (!passwords.current) { setPasswordError('Enter your current password.'); return }
    if (passwords.next.length < 6) { setPasswordError('New password must be at least 6 characters.'); return }
    if (passwords.next !== passwords.confirm) { setPasswordError('New passwords do not match.'); return }
    try {
      await changePassword({ currentPassword: passwords.current, newPassword: passwords.next })
      setPasswords({ current: '', next: '', confirm: '' })
      toast('Password changed.')
    } catch (err) { setPasswordError(err.message) }
  }

  const notif = preferences.notificationPreferences
  const timezones = [...new Set([preferences.timezone, browserTimezone(), ...COMMON_TIMEZONES])]
  const previewDate = new Date()

  return (
    <div className="fade-up space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
          {!user && <GuestBadge />}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {user
            ? 'Profile, appearance, study, notification and regional preferences — saved to your account and restored on login.'
            : 'Guest mode: every preference below saves locally in this browser. Log in to sync across devices.'}
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Card className="p-6">
            <SectionTitle
              title="Profile"
              subtitle={user ? 'Your FocusFlow account' : 'Guest profile (local to this browser)'}
              action={<AvatarBadge avatar={preferences.avatar} name={profile.name || user?.name} className="h-11 w-11" iconClassName="h-5 w-5" />}
            />
            <form className="space-y-4" onSubmit={saveProfile}>
              <label className="block text-sm font-medium">Name
                <Input className="mt-1.5" value={profile.name} data-testid="settings-name"
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
              </label>
              <label className="block text-sm font-medium">Email
                <Input className="mt-1.5" type="email" value={profile.email} data-testid="settings-email"
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
              </label>
              <div>
                <p className="text-sm font-medium">Avatar</p>
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar preset">
                  {AVATAR_PRESETS.map((preset) => (
                    <button key={preset.id} type="button" role="radio"
                      aria-checked={preferences.avatar === preset.id}
                      aria-label={`${preset.label} avatar`} title={preset.label}
                      data-testid={`avatar-${preset.id}`}
                      onClick={() => pickAvatar(preset.id)}
                      className={cn('relative rounded-full transition-transform cursor-pointer',
                        preferences.avatar === preset.id && 'ring-2 ring-primary ring-offset-2 ring-offset-card')}>
                      <AvatarBadge avatar={preset.id} name={profile.name || user?.name} className="h-10 w-10" iconClassName="h-5 w-5" />
                      {preferences.avatar === preset.id && (
                        <span className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-primary text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[13px] text-muted-foreground">
                {user
                  ? user.createdAt
                    ? `Account created ${formatDateWithPrefs(user.createdAt, preferences)}`
                    : 'Account creation date is not available.'
                  : 'Local guest profile — no account. Your data stays in this browser until you log in and import it.'}
              </p>
              <Button type="submit" data-testid="settings-save-profile"><Save /> Save profile</Button>
            </form>
          </Card>

          <Card className="p-6">
            <SectionTitle title="Appearance" subtitle="Theme and accent colour, applied instantly" />
            <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Theme">
              {[['light', Sun, 'Light'], ['dark', Moon, 'Dark'], ['system', Monitor, 'System']].map(([value, Icon, label]) => (
                <button key={value} role="radio" aria-checked={preferences.theme === value}
                  data-testid={`theme-${value}`}
                  onClick={() => save({ theme: value }, `${label} theme applied and saved.`)}
                  className={cn('flex items-center justify-center gap-2 rounded-xl border px-4 py-3.5 text-sm font-semibold transition-colors cursor-pointer',
                    preferences.theme === value
                      ? 'border-primary bg-accent text-primary'
                      : 'border-border text-muted-foreground hover:bg-muted')}>
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
            <p className="mt-5 text-sm font-medium">Accent colour</p>
            <div className="mt-2 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Accent colour">
              {ACCENT_PRESETS.map((preset) => (
                <button key={preset.id} role="radio" aria-checked={preferences.accentColor === preset.id}
                  aria-label={`${preset.label} accent`} title={preset.label}
                  data-testid={`accent-${preset.id}`}
                  onClick={() => save({ accentColor: preset.id }, `${preset.label} accent applied and saved.`)}
                  className={cn('grid h-10 w-10 place-items-center rounded-full text-white transition-transform cursor-pointer',
                    preferences.accentColor === preset.id && 'ring-2 ring-primary ring-offset-2 ring-offset-card')}
                  style={{ background: preset.primary }}>
                  {preferences.accentColor === preset.id && <Check className="h-4 w-4" />}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[13px] text-muted-foreground">
              Current accent: {ACCENT_PRESETS.find((a) => a.id === preferences.accentColor)?.label}
            </p>
          </Card>

          <Card className="p-6">
            <SectionTitle title="Regional" subtitle="Timezone drives streaks, reminders and timestamps" />
            {regional && (
              <form className="space-y-4" onSubmit={saveRegional}>
                <label className="block text-sm font-medium">Timezone
                  <Select className="mt-1.5 w-full" value={regional.timezone} data-testid="settings-timezone"
                    onChange={(e) => editRegional({ timezone: e.target.value })}>
                    {timezones.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                  </Select>
                </label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium">Date format
                    <Select className="mt-1.5 w-full" value={regional.dateFormat} data-testid="settings-date-format"
                      onChange={(e) => editRegional({ dateFormat: e.target.value })}>
                      {DATE_FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </Select>
                  </label>
                  <label className="block text-sm font-medium">Clock format
                    <Select className="mt-1.5 w-full" value={regional.clockFormat} data-testid="settings-clock-format"
                      onChange={(e) => editRegional({ clockFormat: e.target.value })}>
                      <option value="12h">12-hour (6:30 PM)</option>
                      <option value="24h">24-hour (18:30)</option>
                    </Select>
                  </label>
                </div>
                <p className="rounded-lg bg-muted px-3 py-2.5 text-[13px] text-muted-foreground">
                  Preview: {formatDateWithPrefs(previewDate, { ...preferences, ...regional })}
                  {' · '}{formatTimeWithPrefs(previewDate, { ...preferences, ...regional })}
                  {' · '}{regional.timezone}
                </p>
                <Button type="submit" data-testid="settings-save-regional"><Save /> Save regional preferences</Button>
              </form>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-6">
            <SectionTitle title="Study Preferences" subtitle="Timer durations, daily target and preferred subjects" />
            {study && (
              <form className="space-y-4" onSubmit={saveStudy}>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    ['focusDuration', 'Focus duration (min)', 1, 720],
                    ['shortBreakDuration', 'Short break (min)', 1, 180],
                    ['longBreakDuration', 'Long break (min)', 1, 360],
                    ['longBreakInterval', 'Sessions before long break', 1, 12],
                  ].map(([key, label, min, max]) => (
                    <label key={key} className="block text-sm font-medium">{label}
                      <Input className="mt-1.5" type="number" min={min} max={max} inputMode="numeric"
                        data-testid={`settings-${key}`} value={study[key]}
                        onChange={(e) => editStudy({ [key]: e.target.value })} />
                    </label>
                  ))}
                </div>
                <label className="block text-sm font-medium">Daily study target (minutes)
                  <Input className="mt-1.5" type="number" min="5" max="1440" inputMode="numeric"
                    data-testid="settings-daily-target" value={study.dailyStudyTarget}
                    onChange={(e) => editStudy({ dailyStudyTarget: e.target.value })} />
                  <span className="mt-1 block text-[13px] font-normal text-muted-foreground">
                    Used for the Perfect Week target when a week has no goals ({study.dailyStudyTarget || 0} × 7 minutes).
                  </span>
                </label>
                <div>
                  <p className="text-sm font-medium">Preferred subjects</p>
                  {subjects.length === 0 ? (
                    <p className="mt-1.5 text-[13px] text-muted-foreground">Subjects load from My Goals.</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {subjects.filter((s) => s.active).map((subject) => {
                        const selected = study.preferredSubjects.includes(subject.id)
                        return (
                          <button key={subject.id} type="button" aria-pressed={selected}
                            data-testid={`preferred-subject-${subject.id}`}
                            onClick={() => editStudy({
                              preferredSubjects: selected
                                ? study.preferredSubjects.filter((id) => id !== subject.id)
                                : [...study.preferredSubjects, subject.id],
                            })}
                            className={cn('rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
                              selected ? 'border-primary bg-primary text-white' : 'border-border text-muted-foreground hover:bg-muted')}>
                            {subject.name}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
                <Button type="submit" data-testid="settings-save-study"><Save /> Save study preferences</Button>
              </form>
            )}
          </Card>

          <Card className="p-6">
            <SectionTitle
              title="Notification Preferences"
              subtitle="Reminders fire while FocusFlow is open in your browser."
              action={permission === 'denied' && <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400">Browser permission denied</Badge>}
            />
            <div className="divide-y divide-border/60">
              <ToggleRow label="Notifications" desc="Master switch for in-app notifications"
                checked={notif.enabled}
                onChange={(v) => toggleNotificationPref('enabled', v, 'Notifications')} />
              <ToggleRow label="Browser notifications" desc="Ping me in the browser when a reminder fires"
                checked={notif.browserNotifications && permission === 'granted'}
                onChange={(v) => toggleNotificationPref('browserNotifications', v, 'Browser notifications')} />
              <ToggleRow label="Reminders" desc="Study reminders you create on the Notifications page"
                checked={notif.reminders}
                onChange={(v) => toggleNotificationPref('reminders', v, 'Reminder notifications')} />
              <ToggleRow label="Achievements" desc="Achievement unlocks and level-ups"
                checked={notif.achievements}
                onChange={(v) => toggleNotificationPref('achievements', v, 'Achievement notifications')} />
              <ToggleRow label="Goals" desc="Goal achievements and tasks due"
                checked={notif.goals}
                onChange={(v) => toggleNotificationPref('goals', v, 'Goal notifications')} />
              <ToggleRow label="Weekly report" desc="Weekly summary and perfect-week alerts"
                checked={notif.weeklyReport}
                onChange={(v) => toggleNotificationPref('weeklyReport', v, 'Weekly report notifications')} />
            </div>
            <Link to="/notifications" className="mt-4 inline-block text-[13px] font-semibold text-primary hover:underline">
              Manage reminders →
            </Link>
          </Card>

          <Card className="p-6">
            <SectionTitle title="Security" subtitle={user ? 'Password and session' : 'Guest mode'} />
            {user ? (
              <>
                <form className="space-y-4" onSubmit={submitPassword}>
                  <label className="block text-sm font-medium">Current password
                    <Input className="mt-1.5" type="password" autoComplete="current-password"
                      data-testid="settings-current-password" value={passwords.current}
                      onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} />
                  </label>
                  <label className="block text-sm font-medium">New password
                    <Input className="mt-1.5" type="password" autoComplete="new-password"
                      data-testid="settings-new-password" value={passwords.next}
                      placeholder="At least 6 characters"
                      onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} />
                  </label>
                  <label className="block text-sm font-medium">Confirm new password
                    <Input className="mt-1.5" type="password" autoComplete="new-password"
                      data-testid="settings-confirm-password" value={passwords.confirm}
                      onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
                  </label>
                  {passwordError && (
                    <p className="text-sm font-medium text-rose-500" role="alert">{passwordError}</p>
                  )}
                  <Button type="submit" data-testid="settings-change-password"><Lock /> Change password</Button>
                </form>
                <div className="mt-5 border-t border-border/60 pt-4">
                  <Button variant="outline" data-testid="settings-logout"
                    onClick={async () => { await logout(); toast('Logged out. Guest data in this browser is untouched.') }}>
                    <LogOut /> Log out
                  </Button>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Password and account security need a FocusFlow account. As a guest, your
                  sessions, goals, XP and preferences live only in this browser.
                </p>
                <Link to="/login"><Button><Lock /> Log in / Create account</Button></Link>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
