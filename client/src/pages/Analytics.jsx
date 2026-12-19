import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Clock, CalendarDays, CheckCircle2, Timer, Target, Brain, Download,
  ChevronLeft, ChevronRight, Lightbulb, Sparkles, Flame, Play, Info,
} from 'lucide-react'
import { Button, Card, Input, Progress, Select } from '@/components/ui/primitives'
import { Skeleton } from '@/components/ui/Modal'
import { SectionTitle } from '@/components/dashboard/widgets'
import { SubjectIcon } from '@/components/subjects/SubjectIcon'
import {
  KpiCard, DeltaBadge, AnalyticsEmpty, StudyTrendChart, SubjectDonut,
  SubjectBars, HeatmapGrid, HourChart,
} from '@/components/analytics/AnalyticsComponents'
import { usePlanner } from '@/hooks/usePlanner'
import { useApp } from '@/context/AppContext'
import { cn } from '@/utils/cn'
import { formatMinutes, formatDateKey } from '@/utils/time'
import {
  RANGE_PRESETS, SESSION_TYPES, resolveRange, validateCustomRange,
  normalizeSessions, filterSessions, calculateStudyTime,
} from '@/utils/analytics/calculateStudyTime'
import { dailySeries, aggregateSeries } from '@/utils/analytics/calculateStudyTrends'
import { calculateSubjectStats } from '@/utils/analytics/calculateSubjectStats'
import { calculateConsistency, heatmapMonth } from '@/utils/analytics/calculateConsistency'
import { calculateProductiveHours, formatHour } from '@/utils/analytics/calculateProductiveHours'
import { calculateWeeklyComparison } from '@/utils/analytics/calculateWeeklyComparison'
import { calculateProductivityScore } from '@/utils/analytics/calculateProductivityScore'
import { generateInsights } from '@/utils/analytics/generateInsights'
import { summaryCsv, subjectCsv, dailyCsv, downloadCsv } from '@/utils/analytics/exportCsv'

const pct = (v) => (v == null ? '—' : `${Math.round(v)}%`)

export default function Analytics() {
  const planner = usePlanner()
  const { loading, today, subjects, goals, sessions } = planner
  const { toast } = useApp()

  const [preset, setPreset] = useState('7d')
  const [customDraft, setCustomDraft] = useState({ start: '', end: '' })
  const [customApplied, setCustomApplied] = useState({ start: '', end: '' })
  const [customError, setCustomError] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [view, setView] = useState('daily')
  const [chartType, setChartType] = useState('bar')
  const [selectedSubjectId, setSelectedSubjectId] = useState(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [heatCursor, setHeatCursor] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })

  useEffect(() => {
    if (!loading) setLastUpdated(new Date())
  }, [loading, sessions, goals])

  const filters = useMemo(
    () => ({ subjectId: subjectFilter, type: typeFilter }),
    [subjectFilter, typeFilter],
  )
  const range = useMemo(
    () => resolveRange(preset, customApplied, today),
    [preset, customApplied, today],
  )
  const normalized = useMemo(() => normalizeSessions(sessions, subjects), [sessions, subjects])
  const filtered = useMemo(() => filterSessions(normalized, filters), [normalized, filters])

  const totals = useMemo(
    () => calculateStudyTime(filtered, goals, range, filters),
    [filtered, goals, range, filters],
  )
  const daily = useMemo(
    () => dailySeries(filtered, goals, range, filters),
    [filtered, goals, range, filters],
  )
  const trendData = useMemo(() => aggregateSeries(daily, view), [daily, view])
  const subjectStats = useMemo(
    () => calculateSubjectStats(filtered, goals, subjects, range, filters),
    [filtered, goals, subjects, range, filters],
  )
  const consistency = useMemo(
    () => calculateConsistency(filtered, goals, range, filters),
    [filtered, goals, range, filters],
  )
  const productive = useMemo(
    () => calculateProductiveHours(filtered, range),
    [filtered, range],
  )
  const weekly = useMemo(
    () => calculateWeeklyComparison(filtered, goals, today, filters),
    [filtered, goals, today, filters],
  )
  const score = useMemo(
    () => calculateProductivityScore(filtered, goals, range, filters),
    [filtered, goals, range, filters],
  )
  const insights = useMemo(
    () => generateInsights({ totals, weekly, subjectStats, productiveHours: productive, consistency, score }),
    [totals, weekly, subjectStats, productive, consistency, score],
  )
  const heatmap = useMemo(
    () => heatmapMonth(filtered, heatCursor.year, heatCursor.month, today),
    [filtered, heatCursor, today],
  )

  const allTimeCompleted = normalized.filter((s) => s.status === 'completed').length
  const selectedSubject = subjectStats.find((s) => s.subjectId === selectedSubjectId)
    || subjectStats.find((s) => s.minutes > 0) || null
  const subjectLabel = subjectFilter === 'all'
    ? 'All subjects'
    : subjects.find((s) => s.id === subjectFilter)?.name || 'Selected subject'
  const now = new Date()
  const isCurrentHeatMonth = heatCursor.year === now.getFullYear() && heatCursor.month === now.getMonth()
  const heatLabel = new Date(heatCursor.year, heatCursor.month, 1)
    .toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  const applyCustom = () => {
    const error = validateCustomRange(customDraft, today)
    setCustomError(error || '')
    if (!error) setCustomApplied(customDraft)
  }

  const moveHeatMonth = (delta) => {
    setHeatCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  const exportFile = (kind) => {
    const suffix = `${range.start}_${range.end}`
    const exportFilters = { ...filters, subjectLabel }
    if (kind === 'summary') {
      downloadCsv(`focusflow-analytics-summary_${suffix}.csv`,
        summaryCsv({ range, totals, score, consistency, filters: exportFilters }))
    } else if (kind === 'subjects') {
      downloadCsv(`focusflow-subject-statistics_${suffix}.csv`, subjectCsv(subjectStats, range))
    } else {
      downloadCsv(`focusflow-daily-activity_${suffix}.csv`, dailyCsv(daily, range))
    }
    setExportOpen(false)
    toast('Analytics CSV downloaded — it matches your current filters.')
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-label="Loading analytics">
        <Skeleton className="h-20" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-36" />)}
        </div>
        <Skeleton className="h-80" />
      </div>
    )
  }

  return (
    <div className="fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">Productivity Analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">Understand your habits. Improve your performance.</p>
          <p className="mt-1 text-[12px] text-muted-foreground" data-testid="analytics-range-label">
            {range.label}: {formatDateKey(range.start)} – {formatDateKey(range.end)}
            {lastUpdated && <> · Last updated {lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</>}
          </p>
        </div>
        <div className="relative">
          <Button variant="outline" onClick={() => setExportOpen((o) => !o)}
            aria-haspopup="menu" aria-expanded={exportOpen} data-testid="export-button">
            <Download /> Export report
          </Button>
          {exportOpen && (
            <>
              <button type="button" aria-label="Close export menu"
                className="fixed inset-0 z-10 cursor-default" onClick={() => setExportOpen(false)} />
              <div role="menu" className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-border bg-card p-1.5 shadow-lg">
                {[
                  ['summary', 'Analytics summary (CSV)'],
                  ['subjects', 'Subject-wise statistics (CSV)'],
                  ['daily', 'Daily study activity (CSV)'],
                ].map(([kind, label]) => (
                  <button key={kind} type="button" role="menuitem" onClick={() => exportFile(kind)}
                    data-testid={`export-${kind}`}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted cursor-pointer">
                    <Download className="h-4 w-4 text-muted-foreground" /> {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1" role="tablist" aria-label="Date range">
            {RANGE_PRESETS.map((p) => (
              <button key={p.id} type="button" role="tab" aria-selected={preset === p.id}
                data-testid={`range-${p.id}`} onClick={() => setPreset(p.id)}
                className={cn('rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                  preset === p.id ? 'bg-accent text-primary' : 'text-muted-foreground hover:text-foreground')}>
                {p.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Subject</span>
            <Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject" data-testid="subject-filter">
              <option value="all">All subjects</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Session type</span>
            <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by session type" data-testid="type-filter">
              <option value="all">All types</option>
              {SESSION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">View</span>
            <Select value={view} onChange={(e) => setView(e.target.value)}
              aria-label="Aggregation view" data-testid="view-filter">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </Select>
          </label>
        </div>
        {preset === 'custom' && (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="mb-1 block text-muted-foreground">Start date</span>
              <Input type="date" value={customDraft.start} max={today} data-testid="custom-start"
                onChange={(e) => setCustomDraft((d) => ({ ...d, start: e.target.value }))} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-muted-foreground">End date</span>
              <Input type="date" value={customDraft.end} data-testid="custom-end"
                onChange={(e) => setCustomDraft((d) => ({ ...d, end: e.target.value }))} />
            </label>
            <Button size="sm" onClick={applyCustom} data-testid="custom-apply">Apply range</Button>
            {customError && <p className="text-sm text-rose-500" role="alert">{customError}</p>}
          </div>
        )}
      </Card>

      {allTimeCompleted === 0 ? (
        <Card>
          <AnalyticsEmpty
            title="Your analytics will appear here"
            body="No completed study sessions yet — finish a focus session on the Study Timer and this page will build your real productivity charts, streaks and insights from it. No demo numbers, only your actual study."
            action={(
              <Link to="/timer">
                <Button className="mt-5"><Play className="fill-current" /> Start your first session</Button>
              </Link>
            )}
          />
        </Card>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <KpiCard label="Total Study Time" value={formatMinutes(totals.totalMinutes)} icon={Clock}
              testId="kpi-total"
              detail={<DeltaBadge changePct={totals.totalChangePct} />} />
            <KpiCard label="Average Daily Study Time" value={formatMinutes(totals.avgDailyMinutes)}
              icon={CalendarDays} testId="kpi-avg-daily"
              detail={<span className="text-[13px] text-muted-foreground"
                title="Total study time divided by calendar days in the selected range up to today — rest days count too">
                Per calendar day in range ({range.elapsedDays} days)</span>} />
            <KpiCard label="Completed Sessions" value={String(totals.completedSessions)}
              icon={CheckCircle2} testId="kpi-sessions"
              detail={<span className="text-[13px] text-muted-foreground">
                {totals.skippedSessions} skipped · previous period {totals.prevCompletedSessions}</span>} />
            <KpiCard label="Average Session Duration" value={formatMinutes(totals.avgSessionMinutes)}
              icon={Timer} testId="kpi-avg-session"
              detail={<span className="text-[13px] text-muted-foreground">Per completed focus session</span>} />
            <KpiCard label="Goal Completion Rate" value={pct(totals.goalCompletionRate)}
              icon={Target} testId="kpi-goal-rate"
              detail={<span className="text-[13px] text-muted-foreground"
                title="Achieved goals divided by goals due in the selected range; future-dated goals are excluded">
                {totals.goalsDue > 0
                  ? `${totals.goalsAchieved} of ${totals.goalsDue} goals due achieved`
                  : 'No goals due in this period'}</span>} />
            <KpiCard label="Productivity Score"
              value={score.score == null ? 'Not enough data' : `${Math.round(score.score)} / 100`}
              icon={Brain} testId="kpi-score"
              detail={score.score == null
                ? <span className="text-[13px] text-muted-foreground">
                    Needs at least 3 completed sessions in range (you have {score.completedSessions})</span>
                : <span className="text-[13px] text-muted-foreground">
                    {score.change == null
                      ? 'No previous-period score to compare'
                      : `${score.change >= 0 ? '+' : ''}${Math.round(score.change)} points vs previous period`}
                  </span>} />
          </div>

          {/* Trend */}
          <Card className="p-5">
            <SectionTitle
              title="Study Activity Trends"
              subtitle="Focused study, goal target, previous period and completed sessions"
              action={(
                <div className="flex gap-1 rounded-lg border border-border bg-card p-1" role="tablist" aria-label="Chart type">
                  {['bar', 'line', 'area'].map((t) => (
                    <button key={t} type="button" role="tab" aria-selected={chartType === t}
                      data-testid={`chart-${t}`} onClick={() => setChartType(t)}
                      className={cn('rounded-md px-3 py-1 text-[13px] font-medium capitalize transition-colors cursor-pointer',
                        chartType === t ? 'bg-accent text-primary' : 'text-muted-foreground hover:text-foreground')}>
                      {t}
                    </button>
                  ))}
                </div>
              )}
            />
            {totals.completedSessions === 0 ? (
              <AnalyticsEmpty title="No study sessions in this period"
                body="Try a wider date range or clear the subject/type filters — your sessions outside this selection are safe." />
            ) : (
              <StudyTrendChart data={trendData} chartType={chartType} />
            )}
          </Card>

          {/* Subjects */}
          <Card className="p-5">
            <SectionTitle title="Subject-wise Analytics"
              subtitle="Where your study time goes — click a subject for details" />
            {subjectStats.every((s) => s.minutes === 0) ? (
              <AnalyticsEmpty title="No subject activity in this period"
                body="Completed sessions in the selected range will appear here, subject by subject." />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <SubjectDonut rows={subjectStats} onSelect={setSelectedSubjectId}
                    selectedId={selectedSubject?.subjectId} />
                  <SubjectBars rows={subjectStats} onSelect={setSelectedSubjectId}
                    selectedId={selectedSubject?.subjectId} />
                </div>
                {selectedSubject && (
                  <div className="mt-4 rounded-xl border border-border bg-muted/40 p-4" data-testid="subject-detail">
                    <div className="flex flex-wrap items-center gap-3">
                      <SubjectIcon subject={selectedSubject.subject || { color: selectedSubject.color }} />
                      <div>
                        <p className="font-bold">{selectedSubject.name}</p>
                        <p className="text-[13px] text-muted-foreground">
                          {formatMinutes(selectedSubject.minutes)} studied · {Math.round(selectedSubject.sharePct)}% of total
                          {selectedSubject.lastSessionAt
                            ? ` · last session ${formatDateKey(selectedSubject.lastSessionAt.slice(0, 10), { day: 'numeric', month: 'short' })}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
                      {[
                        ['Total focused', formatMinutes(selectedSubject.minutes)],
                        ['Sessions', String(selectedSubject.sessions)],
                        ['Avg session', formatMinutes(selectedSubject.avgSessionMinutes)],
                        ['Assigned goal time', formatMinutes(selectedSubject.assignedMinutes)],
                        ['Goal completion', pct(selectedSubject.goalCompletionPct)],
                        ['Best day', formatMinutes(selectedSubject.bestDayMinutes)],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-lg bg-card px-3 py-2.5">
                          <dt className="text-[11px] text-muted-foreground">{label}</dt>
                          <dd className="font-bold">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </>
            )}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {subjectStats.map((s) => (
                <button key={s.subjectId} type="button" onClick={() => setSelectedSubjectId(s.subjectId)}
                  data-testid="subject-card" data-subject={s.name}
                  className={cn('rounded-xl border p-4 text-left transition-colors cursor-pointer hover:bg-muted/50',
                    selectedSubject?.subjectId === s.subjectId ? 'border-primary bg-accent/50' : 'border-border')}>
                  <span className="flex items-center gap-2.5">
                    <SubjectIcon subject={s.subject || { color: s.color }} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">{s.name}</span>
                    <span className="text-sm font-bold">{formatMinutes(s.minutes)}</span>
                  </span>
                  <span className="mt-2 block text-[12px] text-muted-foreground">
                    {s.sessions} sessions · avg {formatMinutes(s.avgSessionMinutes)} · {Math.round(s.sharePct)}% of total
                  </span>
                  <span className="mt-1 block text-[12px] text-muted-foreground">
                    Goal time {formatMinutes(s.assignedMinutes)} · completion {pct(s.goalCompletionPct)}
                  </span>
                  <Progress value={s.sharePct} color={s.color} className="mt-2.5" />
                </button>
              ))}
            </div>
          </Card>

          {/* Heatmap + consistency */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="p-5">
              <SectionTitle
                title="Productivity Heatmap"
                subtitle="Daily focused minutes — subject/type filters apply; month navigation is independent of the date range"
                action={(
                  <span className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" onClick={() => moveHeatMonth(-1)}
                      aria-label="Previous month" data-testid="heatmap-prev"><ChevronLeft /></Button>
                    <span className="min-w-32 text-center text-sm font-semibold" data-testid="heatmap-label">{heatLabel}</span>
                    <Button size="icon" variant="ghost" onClick={() => moveHeatMonth(1)}
                      disabled={isCurrentHeatMonth} aria-label="Next month" data-testid="heatmap-next"><ChevronRight /></Button>
                  </span>
                )}
              />
              <HeatmapGrid cells={heatmap.cells} />
            </Card>

            <Card className="p-5">
              <SectionTitle title="Study Consistency" subtitle="Active days and streaks in the selected range" />
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                {[
                  ['Active study days', String(consistency.activeDays)],
                  ['Days with no study', String(consistency.noStudyDays)],
                  ['Consistency', pct(consistency.consistencyPct)],
                  ['Current streak', `${consistency.currentStreak} days`],
                  ['Longest streak', `${consistency.longestStreak} days`],
                  ['Avg weekly study', formatMinutes(consistency.avgWeeklyMinutes)],
                  ['Goal days achieved', `${consistency.goalDaysAchieved} / ${consistency.goalDaysTotal}`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg bg-muted px-3 py-2.5">
                    <dt className="text-[11px] text-muted-foreground">{label}</dt>
                    <dd className="text-base font-bold">{value}</dd>
                  </div>
                ))}
                <div className="rounded-lg bg-muted px-3 py-2.5">
                  <dt className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Flame className="h-3.5 w-3.5 text-orange-500" /> Streak rule
                  </dt>
                  <dd className="text-[12px] font-medium">Today not studied yet does not break your streak</dd>
                </div>
              </dl>
              <p className="mt-4 text-[12px] font-semibold text-muted-foreground">Last 28 days</p>
              <div className="mt-1.5 flex flex-wrap gap-1" data-testid="consistency-strip">
                {consistency.last28.map((d) => (
                  <span key={d.dateKey} title={`${d.dateKey} — ${d.active ? 'studied' : 'no study'}`}
                    className={cn('h-4 w-4 rounded', d.active ? 'bg-primary' : 'bg-muted border border-border')} />
                ))}
              </div>
            </Card>
          </div>

          {/* Productive hours */}
          <Card className="p-5">
            <SectionTitle title="When You're Most Productive"
              subtitle="Focused minutes by the hour each session started" />
            {!productive.enoughData ? (
              <AnalyticsEmpty title="Not enough data yet"
                body={`Complete at least 3 focus sessions in this period to reveal your productive hours (you have ${productive.sessionCount}). We never invent patterns from thin data.`} />
            ) : (
              <>
                <HourChart byHour={productive.byHour} />
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {productive.periods.map((p) => (
                    <div key={p.id} data-testid="period-card" data-period={p.label}
                      className={cn('rounded-xl border p-3.5',
                        productive.bestPeriod?.id === p.id ? 'border-primary bg-accent/50' : 'border-border')}>
                      <p className="text-sm font-bold">{p.label}</p>
                      <p className="text-[11px] text-muted-foreground">{p.rangeLabel}</p>
                      <p className="mt-2 text-lg font-bold">{formatMinutes(p.minutes)}</p>
                      <p className="text-[12px] text-muted-foreground">
                        {p.sessions} sessions · avg {formatMinutes(p.avgSessionMinutes)}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-sm text-muted-foreground" data-testid="best-hour">
                  Most productive hour: <strong className="text-foreground">{formatHour(productive.bestHour.hour)}</strong>
                  {' '}({formatMinutes(productive.bestHour.minutes)}) · Best period:{' '}
                  <strong className="text-foreground">{productive.bestPeriod.label}</strong>
                </p>
              </>
            )}
          </Card>

          {/* Weekly comparison */}
          <Card className="p-5">
            <SectionTitle title="Weekly Productivity Comparison"
              subtitle="This week (Monday–today) vs the same days last week" />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-2 py-2.5 pl-0 font-semibold">Metric</th>
                    <th className="px-2 py-2.5 font-semibold">This week</th>
                    <th className="px-2 py-2.5 font-semibold">Last week</th>
                    <th className="px-2 py-2.5 pr-0 font-semibold">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Total focused time', formatMinutes(weekly.current.totalMinutes), formatMinutes(weekly.previous.totalMinutes), weekly.total.changePct],
                    ['Completed sessions', String(weekly.current.sessions), String(weekly.previous.sessions), weekly.sessions.changePct],
                    ['Average daily study', formatMinutes(weekly.current.avgDailyMinutes), formatMinutes(weekly.previous.avgDailyMinutes), weekly.avgDaily.changePct],
                    ['Goal completion rate', pct(weekly.current.goalCompletionRate), pct(weekly.previous.goalCompletionRate), weekly.goalRate.changePct],
                  ].map(([label, cur, prev, change]) => (
                    <tr key={label} className="border-b border-border/60 last:border-0" data-testid="weekly-row">
                      <td className="px-2 py-3 pl-0 font-medium">{label}</td>
                      <td className="px-2 py-3 font-semibold">{cur}</td>
                      <td className="px-2 py-3 text-muted-foreground">{prev}</td>
                      <td className="px-2 py-3 pr-0"><DeltaBadge changePct={change} suffix="" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Score + insights */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="p-5">
              <SectionTitle title="Productivity Score"
                subtitle="Transparent weighted score — goal completion 40%, consistency 30%, session completion 20%, weekly target 10%" />
              {score.score == null ? (
                <AnalyticsEmpty title="Not enough data"
                  body={`The score needs at least 3 completed sessions in the selected range (you have ${score.completedSessions}). A score from thin data would be misleading.`} />
              ) : (
                <>
                  <p className="text-4xl font-bold tracking-tight" data-testid="score-value">
                    {Math.round(score.score)}<span className="text-lg text-muted-foreground"> / 100</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {score.change == null
                      ? 'No previous-period score to compare yet.'
                      : `${score.change >= 0 ? '+' : ''}${Math.round(score.change)} points vs previous period (${Math.round(score.previousScore)}/100).`}
                    {score.renormalized && ' Some factors had no basis in this period, so their weight was redistributed across the rest.'}
                  </p>
                  <div className="mt-4 space-y-3.5">
                    {score.factors.map((f) => (
                      <div key={f.id} data-testid="score-factor" data-factor={f.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                          <span className="font-semibold">
                            {f.label}
                            <span className="ml-2 text-[12px] font-normal text-muted-foreground">
                              weight {Math.round(f.effectiveWeight)}%
                            </span>
                          </span>
                          <span className="text-muted-foreground">
                            {f.included
                              ? `${Math.round(f.value)}% → ${f.contribution.toFixed(1)} pts`
                              : 'No basis in this period'}
                          </span>
                        </div>
                        <Progress value={f.included ? f.value : 0} className="mt-1.5" />
                        <p className="mt-1 text-[12px] text-muted-foreground">{f.detail}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>

            <Card className="p-5">
              <SectionTitle title="Smart Productivity Insights"
                subtitle="Rule-based insights from your actual data — suggestions are labelled"
                action={<Sparkles className="h-5 w-5 text-primary" />} />
              {insights.length === 0 ? (
                <AnalyticsEmpty title="Insights need a little more data"
                  body="Complete a few more focus sessions and patterns about your subjects, timing and consistency will appear here." />
              ) : (
                <ul className="space-y-3">
                  {insights.map((insight) => (
                    <li key={insight.id} data-testid="insight" data-kind={insight.kind}
                      className="flex items-start gap-3 rounded-xl border border-border p-3.5">
                      {insight.kind === 'suggestion'
                        ? <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        : <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
                      <span className="text-sm">
                        {insight.text}
                        {insight.kind === 'suggestion' && (
                          <span className="ml-2 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            Suggestion
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
