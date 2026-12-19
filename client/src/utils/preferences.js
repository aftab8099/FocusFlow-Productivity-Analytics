// Phase 7 preferences: canonical shape, tolerant normalization (backend may
// use alias field names), accent/avatar presets and date/clock formatting.
//
// Canonical preferences:
// {
//   theme: 'light' | 'dark' | 'system',
//   accentColor: preset id,
//   dateFormat: 'DD MMM YYYY' | 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MMM D, YYYY',
//   clockFormat: '12h' | '24h',
//   timezone: IANA name,
//   dailyStudyTarget: minutes per day,
//   timerPreferences: { focusDuration, shortBreakDuration, longBreakDuration, longBreakInterval },
//   notificationPreferences: { enabled, reminders, achievements, goals, weeklyReport, browserNotifications },
//   preferredSubjects: [subjectId],
//   avatar: preset id,
// }

export const ACCENT_PRESETS = [
  { id: 'indigo', label: 'Indigo', primary: '#4f46e5', primaryDark: '#818cf8', accent: '#eef0ff', accentDark: '#23233a' },
  { id: 'violet', label: 'Violet', primary: '#7c3aed', primaryDark: '#a78bfa', accent: '#f1eafd', accentDark: '#2a2140' },
  { id: 'emerald', label: 'Emerald', primary: '#059669', primaryDark: '#34d399', accent: '#e6f6f0', accentDark: '#123129' },
  { id: 'teal', label: 'Teal', primary: '#0d9488', primaryDark: '#2dd4bf', accent: '#e6f7f5', accentDark: '#10302d' },
  { id: 'sky', label: 'Sky', primary: '#0284c7', primaryDark: '#38bdf8', accent: '#e8f4fc', accentDark: '#122c3d' },
  { id: 'rose', label: 'Rose', primary: '#e11d48', primaryDark: '#fb7185', accent: '#fdeef1', accentDark: '#3a1a22' },
  { id: 'amber', label: 'Amber', primary: '#d97706', primaryDark: '#fbbf24', accent: '#fdf3e3', accentDark: '#382a12' },
  { id: 'slate', label: 'Slate', primary: '#475569', primaryDark: '#94a3b8', accent: '#eef1f5', accentDark: '#232a33' },
]
export const accentPreset = (id) => ACCENT_PRESETS.find((a) => a.id === id) || ACCENT_PRESETS[0]

export const AVATAR_PRESETS = [
  { id: 'initials', label: 'Initials', icon: null, from: '#4f46e5', to: '#7c3aed' },
  { id: 'rocket', label: 'Rocket', icon: 'Rocket', from: '#0284c7', to: '#4f46e5' },
  { id: 'brain', label: 'Brain', icon: 'Brain', from: '#7c3aed', to: '#db2777' },
  { id: 'flame', label: 'Flame', icon: 'Flame', from: '#ea580c', to: '#e11d48' },
  { id: 'target', label: 'Target', icon: 'Target', from: '#059669', to: '#0d9488' },
  { id: 'star', label: 'Star', icon: 'Star', from: '#d97706', to: '#eab308' },
  { id: 'book', label: 'Book', icon: 'BookOpen', from: '#0891b2', to: '#2563eb' },
  { id: 'zap', label: 'Zap', icon: 'Zap', from: '#ca8a04', to: '#ea580c' },
  { id: 'cat', label: 'Cat', icon: 'Cat', from: '#db2777', to: '#9333ea' },
  { id: 'bird', label: 'Bird', icon: 'Bird', from: '#0d9488', to: '#65a30d' },
]
export const avatarPreset = (id) => AVATAR_PRESETS.find((a) => a.id === id) || AVATAR_PRESETS[0]

export const DATE_FORMATS = ['DD MMM YYYY', 'MMM D, YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']
export const COMMON_TIMEZONES = [
  'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Shanghai',
  'Europe/London', 'Europe/Berlin', 'Europe/Paris', 'America/New_York',
  'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Toronto',
  'Australia/Sydney', 'Pacific/Auckland', 'Africa/Cairo', 'America/Sao_Paulo', 'UTC',
]

export function browserTimezone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { return 'UTC' }
}
export function isValidTimezone(tz) {
  if (!tz || typeof tz !== 'string') return false
  try { Intl.DateTimeFormat('en-US', { timeZone: tz }); return true } catch { return false }
}

const clampInt = (v, min, max, fallback) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}
const bool = (v, fallback) => (typeof v === 'boolean' ? v : fallback)

export function defaultPreferences() {
  return {
    theme: 'system',
    accentColor: 'indigo',
    dateFormat: 'DD MMM YYYY',
    clockFormat: '12h',
    timezone: browserTimezone(),
    dailyStudyTarget: 120,
    timerPreferences: { focusDuration: 25, shortBreakDuration: 5, longBreakDuration: 15, longBreakInterval: 4 },
    notificationPreferences: {
      enabled: true, reminders: true, achievements: true, goals: true,
      weeklyReport: true, browserNotifications: false,
    },
    preferredSubjects: [],
    avatar: 'initials',
  }
}

/** Accept canonical + common alias shapes from the API / older local stores. */
export function normalizePreferences(raw) {
  const d = defaultPreferences()
  if (!raw || typeof raw !== 'object') return d
  const timer = raw.timerPreferences || raw.timer || {}
  const notif = raw.notificationPreferences || raw.notifications || {}
  const theme = ['light', 'dark', 'system'].includes(raw.theme) ? raw.theme : d.theme
  const accentRaw = raw.accentColor || raw.accent || raw.accentPreset
  const dailyRaw = raw.dailyStudyTarget ?? raw.dailyStudyTargetMinutes ?? raw.dailyTargetMinutes
    ?? (raw.dailyGoalHours != null ? Number(raw.dailyGoalHours) * 60 : undefined)
  return {
    theme,
    accentColor: ACCENT_PRESETS.some((a) => a.id === accentRaw) ? accentRaw
      : (ACCENT_PRESETS.find((a) => a.primary === accentRaw)?.id || d.accentColor),
    dateFormat: DATE_FORMATS.includes(raw.dateFormat) ? raw.dateFormat : d.dateFormat,
    clockFormat: ['12h', '24h'].includes(raw.clockFormat) ? raw.clockFormat
      : raw.clockFormat === '12' || raw.hour12 === true ? '12h'
        : raw.clockFormat === '24' || raw.hour12 === false ? '24h' : d.clockFormat,
    timezone: isValidTimezone(raw.timezone) ? raw.timezone : d.timezone,
    dailyStudyTarget: clampInt(dailyRaw, 5, 1440, d.dailyStudyTarget),
    timerPreferences: {
      focusDuration: clampInt(timer.focusDuration ?? timer.focusMinutes ?? timer.pomodoroDuration ?? timer.focus, 1, 720, 25),
      shortBreakDuration: clampInt(timer.shortBreakDuration ?? timer.shortBreakMinutes ?? timer.shortBreak, 1, 180, 5),
      longBreakDuration: clampInt(timer.longBreakDuration ?? timer.longBreakMinutes ?? timer.longBreak, 1, 360, 15),
      longBreakInterval: clampInt(timer.longBreakInterval ?? timer.cycleLength ?? timer.sessionsBeforeLongBreak, 1, 12, 4),
    },
    notificationPreferences: {
      enabled: bool(notif.enabled ?? notif.master, true),
      reminders: bool(notif.reminders ?? notif.studyReminders, true),
      achievements: bool(notif.achievements, true),
      goals: bool(notif.goals, true),
      weeklyReport: bool(notif.weeklyReport ?? notif.weekly, true),
      browserNotifications: bool(notif.browserNotifications ?? notif.browser, false),
    },
    preferredSubjects: Array.isArray(raw.preferredSubjects)
      ? [...new Set(raw.preferredSubjects.filter((s) => typeof s === 'string'))].slice(0, 50)
      : [],
    avatar: AVATAR_PRESETS.some((a) => a.id === raw.avatar) ? raw.avatar
      : AVATAR_PRESETS.some((a) => a.id === raw.avatarPreset) ? raw.avatarPreset : d.avatar,
  }
}

/** Apply accent preset through CSS variables (light/dark aware). */
export function applyAccent(accentId, resolvedTheme) {
  const preset = accentPreset(accentId)
  try {
    const root = document.documentElement
    root.style.setProperty('--primary', resolvedTheme === 'dark' ? preset.primaryDark : preset.primary)
    root.style.setProperty('--accent', resolvedTheme === 'dark' ? preset.accentDark : preset.accent)
    root.dataset.accent = preset.id
  } catch { /* non-browser */ }
  return preset
}

// --- Date / clock formatting honouring preferences --------------------------

function partsInTimezone(date, timezone) {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || undefined, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
    })
    const out = {}
    for (const p of fmt.formatToParts(date)) out[p.type] = p.value
    return out
  } catch {
    return {
      year: String(date.getFullYear()), month: String(date.getMonth() + 1).padStart(2, '0'),
      day: String(date.getDate()).padStart(2, '0'), hour: String(date.getHours()).padStart(2, '0'),
      minute: String(date.getMinutes()).padStart(2, '0'),
      weekday: date.toLocaleDateString('en-GB', { weekday: 'short' }),
    }
  }
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Format an ISO/date value with the user's dateFormat + timezone. */
export function formatDateWithPrefs(value, prefs, { weekday = false, longMonth = false } = {}) {
  if (!value) return '—'
  // Date-only keys (YYYY-MM-DD) are calendar dates: never timezone-shift them.
  const keyMatch = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  let y; let m; let d; let wd = ''
  if (keyMatch) {
    [, y, m, d] = keyMatch
    wd = new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString('en-GB', { weekday: 'long' })
  } else {
    const date = value instanceof Date ? value : new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    const p = partsInTimezone(date, prefs?.timezone)
    y = p.year; m = p.month; d = p.day
    try {
      wd = new Intl.DateTimeFormat('en-GB', { timeZone: prefs?.timezone || undefined, weekday: 'long' }).format(date)
    } catch { wd = date.toLocaleDateString('en-GB', { weekday: 'long' }) }
  }
  const monthShort = MONTHS_SHORT[Number(m) - 1] || m
  const monthLong = MONTHS_LONG[Number(m) - 1] || m
  let out
  switch (prefs?.dateFormat) {
    case 'MM/DD/YYYY': out = `${m}/${d}/${y}`; break
    case 'DD/MM/YYYY': out = `${d}/${m}/${y}`; break
    case 'YYYY-MM-DD': out = `${y}-${m}-${d}`; break
    case 'MMM D, YYYY': out = `${longMonth ? monthLong : monthShort} ${Number(d)}, ${y}`; break
    default: out = `${Number(d)} ${longMonth ? monthLong : monthShort} ${y}`
  }
  return weekday ? `${wd}, ${out}` : out
}

/** Format a time (ISO/date or "HH:MM") with the user's clockFormat + timezone. */
export function formatTimeWithPrefs(value, prefs) {
  if (!value) return '—'
  let h; let min
  const hm = typeof value === 'string' && value.match(/^(\d{1,2}):(\d{2})/)
  if (hm) { h = Number(hm[1]); min = hm[2] } else {
    const date = value instanceof Date ? value : new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    const p = partsInTimezone(date, prefs?.timezone)
    h = Number(p.hour) % 24; min = p.minute
  }
  if (prefs?.clockFormat === '24h') return `${String(h).padStart(2, '0')}:${min}`
  const suffix = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${min} ${suffix}`
}

export function formatDateTimeWithPrefs(value, prefs) {
  if (!value) return '—'
  return `${formatDateWithPrefs(value, prefs)}, ${formatTimeWithPrefs(value, prefs)}`
}

/** Percent values from the API may be 0–100 or a 0–1 fraction; normalize. */
export function pctValue(v) {
  if (v == null || !Number.isFinite(Number(v))) return null
  const n = Number(v)
  return n > 0 && n <= 1 ? n * 100 : n
}
export const formatPct = (v) => {
  const p = pctValue(v)
  return p == null ? '—' : `${Math.round(p)}%`
}
