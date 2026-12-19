import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Clock, Target, Hourglass, PieChart, Play, ArrowRight, Sparkles,
  CheckCircle2, ListTodo, AlertTriangle, Flame, Zap, Trophy, Bell, AlarmClock,
} from 'lucide-react'
import { Button, Card, Progress } from '@/components/ui/primitives'
import { Skeleton } from '@/components/ui/Modal'
import { StatCard, SectionTitle } from '@/components/dashboard/widgets'
import { SubjectIcon } from '@/components/subjects/SubjectIcon'
import { StudyTrendChart, DeltaBadge } from '@/components/analytics/AnalyticsComponents'
import { useAuth } from '@/context/AuthContext'
import { usePreferences } from '@/context/PreferencesContext'
import { useGamification } from '@/hooks/useGamification'
import {
  GuestBadge, WeeklySummaryCard, notificationIcon,
} from '@/components/gamification/widgets'
import { upcomingReminders } from '@/services/gamificationService'
import {
  formatDateWithPrefs, formatDateTimeWithPrefs, formatTimeWithPrefs, formatPct, pctValue,
} from '@/utils/preferences'
import { usePlanner } from '@/hooks/usePlanner'
import { subjectProgressForDate, completedFocusSessions } from '@/utils/goalUtils'
import { taskCounts } from '@/utils/taskUtils'
import { formatMinutes, formatDuration } from '@/utils/time'
import { cn } from '@/utils/cn'
import {
  addDays, normalizeSessions, resolveRange, weekStartKey,
} from '@/utils/analytics/calculateStudyTime'
import { dailySeries } from '@/utils/analytics/calculateStudyTrends'
import { calculateSubjectStats } from '@/utils/analytics/calculateSubjectStats'
import { calculateProductiveHours } from '@/utils/analytics/calculateProductiveHours'
import { calculateWeeklyComparison } from '@/utils/analytics/calculateWeeklyComparison'
import { weeklyReportSummary } from '@/utils/reports/reportUtils'

export default function Overview() {
  const { user } = useAuth()
  const { preferences } = usePreferences()
  const gamification = useGamification()
  const planner = usePlanner()
  const { loading, today, todayStats, derivedGoals, tasks, sessions, subjects } = planner

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const date = formatDateWithPrefs(new Date(), preferences, { weekday: true, longMonth: true })

  const todaysGoals = useMemo(
    () => derivedGoals.filter((g) => g.date === today),
    [derivedGoals, today],
  )
  const subjectRows = useMemo(
    () => subjectProgressForDate(planner.goals, sessions, subjects, today),
    [planner.goals, sessions, subjects, today],
  )
  const counts = useMemo(() => taskCounts(tasks, today), [tasks, today])
  const pendingTasks = counts.pending + counts.inProgress
  const recentRealSessions = useMemo(
    () => completedFocusSessions(sessions).slice(0, 5),
    [sessions],
  )
  const hasTarget = todayStats.targetMinutes > 0

  // Phase 4: real analytics from the same calculation engine as /analytics.
  const analytics = useMemo(() => {
    const normalized = normalizeSessions(sessions, subjects)
    const monday = weekStartKey(today)
    const weekRange = resolveRange('custom', { start: monday, end: addDays(monday, 6) }, today)
    const monthRange = resolveRange('30d', {}, today)
    const weekly = calculateWeeklyComparison(normalized, planner.goals, today, {})
    const weekSubjects = calculateSubjectStats(normalized, planner.goals, subjects, weekRange, {})
    const productive = calculateProductiveHours(normalized, monthRange)
    return {
      weekly,
      weekSeries: dailySeries(normalized, planner.goals, weekRange, {}),
      topSubject: weekSubjects.find((s) => s.minutes > 0) || null,
      bestPeriod: productive.bestPeriod,
      // Phase 5: latest weekly report summary, same engine as /reports.
      report: weeklyReportSummary({ sessions, goals: planner.goals, subjects, tasks, today }),
    }
  }, [sessions, subjects, planner.goals, tasks, today])

  const summary = gamification.summary
  const unlockedCount = summary?.achievements.filter((a) => a.unlocked).length || 0
  const nextAchievement = summary?.achievements
    .filter((a) => !a.unlocked)
    .sort((a, b) => (pctValue(b.progressPct) || 0) - (pctValue(a.progressPct) || 0))[0]
  const upcoming = upcomingReminders(gamification.reminders).slice(0, 3)
  const recentNotifications = gamification.notifications.slice(0, 3)

  if (loading) {
    return (
      <div className="space-y-6" aria-label="Loading overview">
        <Skeleton className="h-20" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}
        </div>
        <Skeleton className="h-72" />
      </div>
    )
  }

  return (
    <div className="fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">{date}</p>
          <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight sm:text-[28px]">
            {greeting}, {user ? user.name.split(' ')[0] : 'Guest'} 👋 {!user && <GuestBadge />}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasTarget
              ? todayStats.remainingMinutes > 0
                ? `${formatMinutes(todayStats.remainingMinutes)} left to reach today's ${formatMinutes(todayStats.targetMinutes)} target. One focused session at a time.`
                : `Today's ${formatMinutes(todayStats.targetMinutes)} target is complete. Study Smarter. Stay Focused. Grow Better.`
              : 'No study target set for today yet — create a goal and let the timer fill it automatically.'}
          </p>
        </div>
        <Link to="/timer" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-white shadow-sm transition-colors hover:opacity-90">
          <Play className="h-4 w-4 fill-current" /> Start Studying
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today's Study Target" value={formatMinutes(todayStats.targetMinutes)}
          detail={hasTarget ? `${todayStats.goalCount} goal${todayStats.goalCount === 1 ? '' : 's'} planned today` : 'No goals for today yet'}
          icon={Target} />
        <StatCard label="Actual Focused Time" value={formatMinutes(todayStats.completedMinutes)}
          detail="From completed timer sessions" icon={Clock} />
        <StatCard label="Daily Goal Completion" value={`${Math.round(todayStats.completionPct)}%`}
          detail={hasTarget ? `${formatMinutes(todayStats.completedMinutes)} of ${formatMinutes(todayStats.targetMinutes)}` : 'Set a goal to track completion'}
          icon={PieChart}>
          <Progress value={todayStats.completionPct} className="mt-2" />
        </StatCard>
        <StatCard label="Remaining Study Time" value={formatMinutes(todayStats.remainingMinutes)}
          detail={hasTarget && todayStats.remainingMinutes === 0 ? 'Target reached — great work' : 'Still to study today'}
          icon={Hourglass} />
      </div>


      {/* Phase 7 gamification widgets */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link to="/achievements" className="block" data-testid="overview-streak-widget">
          <Card className="h-full p-5 transition-shadow hover:shadow-md">
            <p className="flex items-center justify-between text-[13px] font-medium text-muted-foreground">
              Study streak
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-primary"><Flame className="h-[18px] w-[18px]" /></span>
            </p>
            <p className="mt-1 text-[28px] font-bold leading-tight tracking-tight">
              {summary?.streak.current ?? 0} day{(summary?.streak.current ?? 0) === 1 ? '' : 's'}
            </p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              Longest {summary?.streak.longest ?? 0} days · {formatPct(summary?.streak.weeklyConsistency)} this week
            </p>
            <div className="mt-3 flex gap-1" aria-hidden="true">
              {(summary?.streak.calendar || []).slice(-7).map((day) => (
                <span key={day.date} title={day.date}
                  className={day.active ? 'h-2.5 flex-1 rounded-full bg-primary' : 'h-2.5 flex-1 rounded-full bg-muted'} />
              ))}
            </div>
          </Card>
        </Link>
        <Link to="/achievements" className="block" data-testid="overview-xp-widget">
          <Card className="h-full p-5 transition-shadow hover:shadow-md">
            <p className="flex items-center justify-between text-[13px] font-medium text-muted-foreground">
              XP &amp; level
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-primary"><Zap className="h-[18px] w-[18px]" /></span>
            </p>
            <p className="mt-1 text-[28px] font-bold leading-tight tracking-tight">{summary?.xp.total ?? 0} XP</p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              Level {summary?.xp.level ?? 1} · {summary?.xp.levelName || 'Beginner'}
              {summary?.xp.nextLevelName ? ` · ${summary.xp.xpToNext} XP to ${summary.xp.nextLevelName}` : ''}
            </p>
            <Progress value={pctValue(summary?.xp.progressPct) ?? 0} className="mt-3" />
          </Card>
        </Link>
        <Link to="/achievements" className="block" data-testid="overview-achievements-widget">
          <Card className="h-full p-5 transition-shadow hover:shadow-md">
            <p className="flex items-center justify-between text-[13px] font-medium text-muted-foreground">
              Achievements
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-primary"><Trophy className="h-[18px] w-[18px]" /></span>
            </p>
            <p className="mt-1 text-[28px] font-bold leading-tight tracking-tight">
              {unlockedCount} / {summary?.achievements.length ?? 14}
            </p>
            <p className="mt-1.5 truncate text-[13px] text-muted-foreground">
              {nextAchievement
                ? `Next: ${nextAchievement.title} · ${Math.round(pctValue(nextAchievement.progressPct) || 0)}%`
                : 'All achievements unlocked'}
            </p>
            <Progress value={summary?.achievements.length ? (unlockedCount / summary.achievements.length) * 100 : 0} className="mt-3" />
          </Card>
        </Link>
        <Link to="/notifications" className="block" data-testid="overview-reminders-widget">
          <Card className="h-full p-5 transition-shadow hover:shadow-md">
            <p className="flex items-center justify-between text-[13px] font-medium text-muted-foreground">
              Upcoming reminders
              <span className="relative grid h-9 w-9 place-items-center rounded-lg bg-accent text-primary">
                <AlarmClock className="h-[18px] w-[18px]" />
                {gamification.unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {gamification.unreadCount}
                  </span>
                )}
              </span>
            </p>
            {upcoming.length === 0 ? (
              <>
                <p className="mt-1 text-[28px] font-bold leading-tight tracking-tight">None set</p>
                <p className="mt-1.5 text-[13px] text-muted-foreground">Create a reminder so study time finds you.</p>
              </>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {upcoming.map(({ reminder, date: rDate, daysAhead, time }) => (
                  <li key={reminder.id} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="min-w-0 truncate font-medium">{reminder.title}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {daysAhead === 0 ? 'Today' : daysAhead === 1 ? 'Tomorrow' : formatDateWithPrefs(rDate, preferences)}
                      {' '}{formatTimeWithPrefs(time, preferences)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Link>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <WeeklySummaryCard weekly={summary?.weeklySummary} className="xl:col-span-2" />
        <Card className="p-5" data-testid="overview-notifications-widget">
          <SectionTitle title="Recent notifications"
            subtitle={gamification.unreadCount ? `${gamification.unreadCount} unread` : 'All caught up'}
            action={<Link to="/notifications" className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">View all <ArrowRight className="h-3.5 w-3.5" /></Link>} />
          {recentNotifications.length === 0 ? (
            <div className="py-6 text-center">
              <Bell className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">No notifications yet. Complete a session to earn XP.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {recentNotifications.map((n) => {
                const Icon = notificationIcon(n.type)
                return (
                  <li key={n.id}>
                    <Link to="/notifications" className="flex items-start gap-3 py-3 first:pt-1 last:pb-1">
                      <span className={n.read
                        ? 'grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground'
                        : 'grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-primary'}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={n.read ? 'block truncate text-sm' : 'block truncate text-sm font-semibold'}>{n.title}</span>
                        <span className="block truncate text-[13px] text-muted-foreground">{n.message}</span>
                        <span className="block text-[11px] text-muted-foreground">{formatDateTimeWithPrefs(n.createdAt, preferences)}</span>
                      </span>
                      {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-label="Unread" />}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      {!hasTarget && (
        <Card className="flex flex-col items-center px-6 py-10 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
            <Target className="h-6 w-6" />
          </span>
          <h3 className="mt-4 font-bold">Create your first goal</h3>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Your dashboard numbers are real now — they come from your goals and completed
            timer sessions, not demo data. Set today's target to see them move.
          </p>
          <Link to="/goals">
            <Button className="mt-5"><Target /> Go to My Goals</Button>
          </Link>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionTitle title="Weekly Activity" subtitle="Real focused study this week (Monday–Sunday) vs goal target"
            action={<Link to="/analytics" className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">Analytics <ArrowRight className="h-3.5 w-3.5" /></Link>} />
          <StudyTrendChart data={analytics.weekSeries} chartType="bar" height={260} />
        </Card>
        <Card className="p-5">
          <SectionTitle title="Today's Goals" subtitle="Real progress from your sessions"
            action={<Link to="/goals" className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">View all <ArrowRight className="h-3.5 w-3.5" /></Link>} />
          {todaysGoals.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm text-muted-foreground">No goals planned for today.</p>
              <Link to="/goals"><Button size="sm" className="mt-3">Create a goal</Button></Link>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {todaysGoals.map((g) => (
                <div key={g.id} className="flex items-center gap-3.5 py-3.5 first:pt-1 last:pb-1" data-testid="overview-goal">
                  <SubjectIcon subject={g.subject} size="sm" className="h-10 w-10 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{g.title}</p>
                      <p className="shrink-0 text-[13px] text-muted-foreground">
                        {formatMinutes(g.actualMinutes)} / {formatMinutes(g.targetMinutes)} ·{' '}
                        <span className="font-semibold text-foreground">{Math.round(g.progress)}%</span>
                      </p>
                    </div>
                    <Progress value={g.progress} color={g.subject?.color} className="mt-2" />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/60 pt-4 text-center">
            <div className="rounded-lg bg-muted px-1 py-2.5">
              <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground"><ListTodo className="h-3.5 w-3.5" /> Pending tasks</p>
              <p className="text-base font-bold" data-testid="overview-pending-tasks">{pendingTasks}</p>
            </div>
            <div className="rounded-lg bg-muted px-1 py-2.5">
              <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground"><CheckCircle2 className="h-3.5 w-3.5" /> Completed</p>
              <p className="text-base font-bold" data-testid="overview-completed-tasks">{counts.completed}</p>
            </div>
            <div className={cn('rounded-lg px-1 py-2.5', counts.overdue > 0 ? 'bg-rose-500/10' : 'bg-muted')}>
              <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground"><AlertTriangle className="h-3.5 w-3.5" /> Overdue</p>
              <p className={cn('text-base font-bold', counts.overdue > 0 && 'text-rose-600 dark:text-rose-400')}>{counts.overdue}</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionTitle title="Recent Study Sessions" subtitle={user ? "Your real saved sessions, synced to your account" : "Your real saved sessions from this browser"} />
          {recentRealSessions.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-muted-foreground">No completed sessions yet. Finish a focus session and it will appear here.</p>
              <Link to="/timer"><Button size="sm" className="mt-3"><Play className="fill-current" /> Start a session</Button></Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                    {['Subject', 'Date', 'Duration', 'Session Type', 'Status'].map((h) => (
                      <th key={h} className="px-2 py-2.5 font-semibold first:pl-0 last:pr-0">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentRealSessions.map((s) => (
                    <tr key={s.id} className="border-b border-border/60 last:border-0 hover:bg-muted/50" data-testid="overview-session">
                      <td className="px-2 py-3 pl-0 font-medium">{s.subjectName || s.subject}</td>
                      <td className="px-2 py-3 text-muted-foreground">{formatDateTimeWithPrefs(s.endedAt, preferences)}</td>
                      <td className="px-2 py-3">{formatDuration(s.actualDurationMs)}</td>
                      <td className="px-2 py-3 text-muted-foreground">{s.type}</td>
                      <td className="px-2 py-3 pr-0">
                        <span className="inline-flex items-center gap-1 text-[13px] font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" /> Completed
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionTitle title="Subject Progress Today" subtitle="Target vs actual focused time" />
            {subjectRows.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                No subject targets or sessions today yet.
              </p>
            ) : (
              <div className="space-y-4">
                {subjectRows.map((row) => (
                  <div key={row.subject.id} data-testid="overview-subject-row">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-semibold">
                        <SubjectIcon subject={row.subject} size="sm" />
                        <span className="truncate">{row.subject.name}</span>
                      </span>
                      <span className="shrink-0 text-[13px] text-muted-foreground">
                        {formatMinutes(row.actualMinutes)}
                        {row.targetMinutes > 0 ? ` / ${formatMinutes(row.targetMinutes)} · ${Math.round(row.progress)}%` : ' · no target'}
                      </span>
                    </div>
                    <Progress value={row.progress} color={row.subject.color} className="mt-2" />
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <SectionTitle title="This Week at a Glance" subtitle="Real analytics from your sessions"
              action={<Sparkles className="h-5 w-5 text-primary" />} />
            <dl className="space-y-4" data-testid="overview-analytics">
              {[
                ['Weekly focused time', formatMinutes(analytics.weekly.current.totalMinutes), 'Monday to today'],
                ['Average daily study', formatMinutes(analytics.weekly.current.avgDailyMinutes), 'Per day this week'],
                ['Top subject', analytics.topSubject ? analytics.topSubject.name : '—', analytics.topSubject ? formatMinutes(analytics.topSubject.minutes) : 'No sessions this week'],
                ['Weekly goal completion', analytics.weekly.current.goalCompletionRate == null ? '—' : `${Math.round(analytics.weekly.current.goalCompletionRate)}%`, `${analytics.weekly.current.goalsAchieved} of ${analytics.weekly.current.goalsDue} goals due`],
                ['Most productive time', analytics.bestPeriod ? analytics.bestPeriod.label : 'Not enough data', analytics.bestPeriod ? analytics.bestPeriod.rangeLabel : 'Last 30 days'],
              ].map(([label, value, detail]) => (
                <div key={label} className="flex items-start justify-between gap-3 border-b border-border/60 pb-3.5">
                  <div><dt className="text-[13px] text-muted-foreground">{label}</dt><dd className="text-[11px] text-muted-foreground">{detail}</dd></div>
                  <dd className="shrink-0 text-sm font-bold">{value}</dd>
                </div>
              ))}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <dt className="text-[13px] text-muted-foreground">Productivity trend</dt>
                  <dd className="text-[11px] text-muted-foreground">Vs same days last week</dd>
                </div>
                <dd className="shrink-0"><DeltaBadge changePct={analytics.weekly.total.changePct} suffix="" /></dd>
              </div>
            </dl>
          </Card>
          <Card className="p-5">
            <SectionTitle title="Latest Weekly Report" subtitle="This week, from the reporting engine"
              action={<Link to="/reports" className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">Full report <ArrowRight className="h-3.5 w-3.5" /></Link>} />
            <dl className="space-y-4" data-testid="overview-report">
              <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-3.5">
                <div><dt className="text-[13px] text-muted-foreground">Total study hours</dt><dd className="text-[11px] text-muted-foreground">Monday to today</dd></div>
                <dd className="shrink-0 text-sm font-bold">{formatMinutes(analytics.report.totalMinutes)}</dd>
              </div>
              <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-3.5">
                <div><dt className="text-[13px] text-muted-foreground">Weekly goal achievement</dt><dd className="text-[11px] text-muted-foreground">{analytics.report.goalsAchieved} of {analytics.report.goalsDue} goals due</dd></div>
                <dd className="shrink-0 text-sm font-bold">{analytics.report.goalCompletionRate == null ? '—' : `${Math.round(analytics.report.goalCompletionRate)}%`}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <div><dt className="text-[13px] text-muted-foreground">Performance comparison</dt><dd className="text-[11px] text-muted-foreground">Vs same days last week · {analytics.report.activeDays} active day{analytics.report.activeDays === 1 ? '' : 's'}</dd></div>
                <dd className="shrink-0"><DeltaBadge changePct={analytics.report.changePct} suffix="" /></dd>
              </div>
            </dl>
            <Link to="/reports">
              <Button variant="outline" className="mt-4 w-full" data-testid="overview-report-shortcut">
                Open Performance Reports
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  )
}
