import { useMemo, useState } from 'react'
import { Flame, Lock, CheckCircle2, Zap, CalendarDays } from 'lucide-react'
import { Card, Progress, Badge } from '@/components/ui/primitives'
import { Skeleton } from '@/components/ui/Modal'
import { SectionTitle } from '@/components/dashboard/widgets'
import { AchievementIcon, GuestBadge } from '@/components/gamification/widgets'
import { useGamification } from '@/hooks/useGamification'
import { usePreferences } from '@/context/PreferencesContext'
import { formatDateWithPrefs, formatPct, pctValue } from '@/utils/preferences'
import { formatMinutes } from '@/utils/time'
import { cn } from '@/utils/cn'

const FILTERS = ['All', 'Unlocked', 'Locked']

function progressLabel(a) {
  if (a.category === 'time' || a.id === 'perfect-week') {
    return `${formatMinutes(a.current)} / ${formatMinutes(a.target)}`
  }
  if (a.category === 'streak') return `${a.current} / ${a.target} days`
  if (a.id === 'consistent-learner') return `${a.current} / ${a.target} goal days`
  if (a.id === 'goal-getter') return `${a.current} / ${a.target} goals`
  return `${a.current} / ${a.target} sessions`
}

function StreakCalendar({ calendar, prefs }) {
  // Group into week columns (Mon–Sun) for a GitHub-style heatmap.
  const weeks = useMemo(() => {
    if (!calendar?.length) return []
    const first = calendar[0]
    const dow = (new Date(`${first.date}T00:00:00Z`).getUTCDay() + 6) % 7
    const padded = [...Array(dow).fill(null), ...calendar]
    const cols = []
    for (let i = 0; i < padded.length; i += 7) cols.push(padded.slice(i, i + 7))
    return cols
  }, [calendar])
  if (!weeks.length) return <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
  const intensity = (day) => {
    if (!day) return 'bg-transparent'
    if (!day.active) return 'bg-muted'
    if (day.minutes >= 120) return 'bg-primary'
    if (day.minutes >= 60) return 'bg-primary/70'
    if (day.minutes >= 25) return 'bg-primary/45'
    return 'bg-primary/25'
  }
  return (
    <div>
      <div className="flex gap-1 overflow-x-auto pb-1" data-testid="streak-calendar" role="img"
        aria-label="Study activity calendar for the last 12 weeks">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {week.map((day, di) => (
              <span
                key={di}
                title={day ? `${formatDateWithPrefs(day.date, prefs)} · ${day.active ? `${formatMinutes(day.minutes)}, ${day.sessions} session${day.sessions === 1 ? '' : 's'}` : 'No study'}` : ''}
                className={cn('h-3.5 w-3.5 rounded-[4px]', intensity(day))}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span>Missed</span>
        <span className="h-3 w-3 rounded-[3px] bg-muted" />
        <span className="h-3 w-3 rounded-[3px] bg-primary/25" />
        <span className="h-3 w-3 rounded-[3px] bg-primary/45" />
        <span className="h-3 w-3 rounded-[3px] bg-primary/70" />
        <span className="h-3 w-3 rounded-[3px] bg-primary" />
        <span>Active · last 12 weeks</span>
      </div>
    </div>
  )
}

export default function Achievements() {
  const { summary, loading, error, guest } = useGamification()
  const { preferences } = usePreferences()
  const [filter, setFilter] = useState('All')

  if (loading && !summary) {
    return (
      <div className="space-y-6" aria-label="Loading achievements">
        <Skeleton className="h-20" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-44" />)}
        </div>
      </div>
    )
  }

  const achievements = summary?.achievements || []
  const unlocked = achievements.filter((a) => a.unlocked).length
  const visible = achievements.filter(
    (a) => filter === 'All' || (filter === 'Unlocked') === a.unlocked,
  )
  const xp = summary?.xp
  const streak = summary?.streak

  return (
    <div className="fade-up space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-2xl font-bold tracking-tight">Achievements</h2>
          {guest && <GuestBadge />}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {unlocked} of {achievements.length} unlocked
          {guest ? ' · computed locally from your sessions, goals and streaks in this browser.' : ' · synced with your account.'}
        </p>
        {error && (
          <p className="mt-2 rounded-lg bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5" data-testid="xp-header">
          <SectionTitle title="Experience Points" subtitle="Earned from sessions, goals, streaks and perfect weeks" />
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[28px] font-bold leading-tight tracking-tight">
                <Zap className="h-6 w-6 text-primary" /> {xp?.total ?? 0} XP
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Level {xp?.level ?? 1} · {xp?.levelName || 'Beginner'}
              </p>
            </div>
            {xp?.nextLevelName && <Badge>Next: {xp.nextLevelName}</Badge>}
          </div>
          <Progress value={pctValue(xp?.progressPct) ?? 0} className="mt-4" />
          <p className="mt-2 text-[13px] text-muted-foreground">
            {xp?.nextLevelName
              ? `${xp.xpToNext} XP to Level ${xp.nextLevel} (${xp.nextLevelName}) · ${formatPct(xp.progressPct)} of this level`
              : 'Highest level reached — Productivity Champion.'}
          </p>
          {xp?.ledger?.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-border/60 pt-3" data-testid="xp-ledger">
              {xp.ledger.slice(0, 5).map((entry) => (
                <li key={entry.key || entry.id} className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate text-muted-foreground">{entry.description || entry.type}</span>
                  <span className="shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
                    +{entry.amount ?? entry.xp} XP
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 xl:col-span-2" data-testid="streak-card">
          <SectionTitle title="Study Streak" subtitle="A day counts with at least one completed focus session" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Current streak', `${streak?.current ?? 0} days`, Flame],
              ['Longest streak', `${streak?.longest ?? 0} days`, Flame],
              ['Total active days', String(streak?.totalActiveDays ?? 0), CalendarDays],
              ['This week', formatPct(streak?.weeklyConsistency), CalendarDays],
            ].map(([label, value, Icon]) => (
              <div key={label} className="rounded-lg bg-muted px-3 py-2.5">
                <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                  <Icon className="h-3.5 w-3.5" /> {label}
                </p>
                <p className="mt-0.5 text-base font-bold">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <StreakCalendar calendar={streak?.calendar || []} prefs={preferences} />
          </div>
        </Card>
      </div>

      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="tablist" aria-label="Achievement filter">
            {FILTERS.map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                data-testid={`achievement-filter-${f.toLowerCase()}`}
                className={cn('rounded-full border px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                  filter === f ? 'border-primary bg-primary text-white' : 'border-border bg-card text-muted-foreground hover:bg-muted')}>
                {f}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-muted-foreground">
            {unlocked}/{achievements.length} unlocked · {achievements.length ? Math.round((unlocked / achievements.length) * 100) : 0}%
          </p>
        </div>
        <Progress value={achievements.length ? (unlocked / achievements.length) * 100 : 0} className="mb-4 max-w-md" />
        {visible.length === 0 ? (
          <Card className="px-6 py-10 text-center">
            <p className="font-semibold">Nothing here yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {filter === 'Unlocked'
                ? 'Complete a focus session to unlock your first achievement.'
                : 'Every achievement is unlocked. Outstanding.'}
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((a) => (
              <Card key={a.id} data-testid={`achievement-${a.id}`}
                className={cn('p-5 transition-shadow hover:shadow-md', !a.unlocked && 'opacity-80')}>
                <div className="flex items-start justify-between">
                  <span className={cn('grid h-12 w-12 place-items-center rounded-2xl',
                    a.unlocked ? 'bg-primary text-white' : 'bg-muted text-muted-foreground')}>
                    <AchievementIcon name={a.icon} className="h-6 w-6" />
                  </span>
                  {a.unlocked
                    ? <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" /> Unlocked</span>
                    : <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-muted-foreground"><Lock className="h-4 w-4" /> Locked</span>}
                </div>
                <h3 className="mt-4 font-bold">{a.title}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{a.description}</p>
                <Progress value={pctValue(a.progressPct) ?? 0} className="mt-3" />
                <p className="mt-2 flex items-center justify-between text-[13px]">
                  <span className="font-medium text-primary">{progressLabel(a)}</span>
                  <span className="text-muted-foreground">
                    {a.unlocked && a.unlockedAt
                      ? `Unlocked ${formatDateWithPrefs(a.unlockedAt, preferences)}`
                      : `${Math.round(pctValue(a.progressPct) ?? 0)}%`}
                  </span>
                </p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
