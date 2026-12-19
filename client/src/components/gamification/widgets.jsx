import { Link } from 'react-router-dom'
import {
  Sparkles, Flame, Trophy, Crown, Clock, Timer, Medal, Award, Target, Zap,
  Rocket, Goal, CalendarCheck, Star, Rocket as RocketIcon, Brain, BookOpen,
  Cat, Bird, Bell, CheckCircle2, CalendarRange, ArrowRight,
} from 'lucide-react'
import { Badge, Button, Card, Progress } from '@/components/ui/primitives'
import { SectionTitle } from '@/components/dashboard/widgets'
import { avatarPreset, formatPct, pctValue } from '@/utils/preferences'
import { formatMinutes } from '@/utils/time'
import { cn } from '@/utils/cn'

const ACHIEVEMENT_ICONS = {
  Sparkles, Flame, Trophy, Crown, Clock, Timer, Medal, Award, Target, Zap,
  Rocket, Goal, CalendarCheck, Star,
}
export const AchievementIcon = ({ name, className }) => {
  const Icon = ACHIEVEMENT_ICONS[name] || Award
  return <Icon className={className} />
}

const AVATAR_ICONS = { Rocket: RocketIcon, Brain, Flame, Target, Star, BookOpen, Zap, Cat, Bird }

export function AvatarBadge({ avatar, name, className, iconClassName }) {
  const preset = avatarPreset(avatar)
  const Icon = preset.icon ? AVATAR_ICONS[preset.icon] : null
  const initials = name
    ? name.split(' ').map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
    : 'G'
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-full text-xs font-bold text-white shadow-sm', className || 'h-9 w-9')}
      style={{ background: `linear-gradient(135deg, ${preset.from}, ${preset.to})` }}
      aria-hidden="true"
    >
      {Icon ? <Icon className={iconClassName || 'h-[18px] w-[18px]'} /> : initials}
    </span>
  )
}

export function GuestBadge() {
  return (
    <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-300" title="Guest mode — this data is stored locally in your browser">
      Guest · Local
    </Badge>
  )
}

export const NOTIFICATION_TYPE_LABELS = {
  session: 'Sessions', goal: 'Goals', achievement: 'Achievements', level: 'Level up',
  streak: 'Streaks', task: 'Tasks', weekly: 'Weekly', reminder: 'Reminders', system: 'System',
}
export const notificationIcon = (type) => ({
  session: CheckCircle2, goal: Goal, achievement: Trophy, level: Zap,
  streak: Flame, task: CalendarCheck, weekly: CalendarRange, reminder: Bell,
}[type] || Bell)

export function DeltaText({ changePct }) {
  if (changePct == null) return <span className="font-semibold text-emerald-600 dark:text-emerald-400">New this week</span>
  const rounded = Math.round(changePct)
  if (rounded === 0) return <span className="font-semibold text-muted-foreground">Same as last week</span>
  return (
    <span className={cn('font-semibold', rounded > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500')}>
      {rounded > 0 ? '+' : ''}{rounded}% vs same days last week
    </span>
  )
}

/** Weekly summary card fed by the gamification summary (both modes). */
export function WeeklySummaryCard({ weekly, className, compact = false }) {
  if (!weekly) return null
  const rows = [
    ['Focused time', formatMinutes(weekly.totalMinutes)],
    ['Sessions', String(weekly.sessions)],
    ['Avg per day', formatMinutes(weekly.avgDailyMinutes)],
    ['Top subject', weekly.mostProductiveSubject || '—'],
    ['Current streak', `${weekly.currentStreak} day${weekly.currentStreak === 1 ? '' : 's'}`],
    ['Goal completion', formatPct(weekly.goalCompletionRate)],
    ['XP earned', `${weekly.xpEarned} XP`],
    ['Achievements unlocked', String(weekly.achievementsUnlocked)],
  ]
  return (
    <Card className={cn('p-5', className)} data-testid="weekly-summary-card">
      <SectionTitle
        title="Weekly Summary"
        subtitle={`Week starting ${weekly.weekStart} · Monday to today`}
        action={(
          <Link to="/reports" className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">
            Full report <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      />
      <dl className={cn('grid grid-cols-2 gap-x-4 gap-y-3', compact ? 'sm:grid-cols-4' : 'sm:grid-cols-4')}>
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-muted px-3 py-2.5">
            <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 truncate text-sm font-bold" title={value}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="text-muted-foreground">
          Previous week (same days): {formatMinutes(weekly.previousWeekMinutes)}
        </span>
        <DeltaText changePct={weekly.changePct} />
      </div>
      {pctValue(weekly.goalCompletionRate) != null && (
        <Progress value={pctValue(weekly.goalCompletionRate)} className="mt-3" />
      )}
      <Link to="/reports">
        <Button variant="outline" className="mt-4 w-full" data-testid="weekly-summary-report-link">
          Open Performance Reports
        </Button>
      </Link>
    </Card>
  )
}
