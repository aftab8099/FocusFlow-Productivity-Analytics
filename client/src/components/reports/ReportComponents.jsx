import {
  Clock, PlayCircle, CalendarCheck2, Target, PieChart, Flame,
  TrendingUp, TrendingDown, Minus, Trophy, Lock, Lightbulb, Sparkles,
  History, Eye, RefreshCw, Trash2, FileText,
} from 'lucide-react'
import { Button, Card, Progress } from '@/components/ui/primitives'
import { Modal } from '@/components/ui/Modal'
import { SectionTitle } from '@/components/dashboard/widgets'
import { KpiCard, SubjectDonut, SubjectBars, AnalyticsEmpty } from '@/components/analytics/AnalyticsComponents'
import { formatMinutes, formatDateKey } from '@/utils/time'
import { cn } from '@/utils/cn'

const pctText = (v) => (v == null ? '—' : `${Math.round(v)}%`)

export function ReportSummaryCards({ report }) {
  const { summary } = report
  const cards = [
    {
      label: 'Total Focused Study Time', value: formatMinutes(summary.totalMinutes),
      detail: <span className="text-[13px] text-muted-foreground">In {report.period.label.toLowerCase()}</span>,
      icon: Clock, testId: 'report-kpi-total',
    },
    {
      label: 'Completed Focus Sessions', value: String(summary.completedSessions),
      detail: <span className="text-[13px] text-muted-foreground">{summary.skippedSessions} skipped (not counted)</span>,
      icon: PlayCircle, testId: 'report-kpi-sessions',
    },
    {
      label: 'Average Daily Study Time', value: formatMinutes(summary.avgDailyMinutes),
      detail: <span className="text-[13px] text-muted-foreground">Per calendar day in period</span>,
      icon: CalendarCheck2, testId: 'report-kpi-avg-daily',
    },
    {
      label: 'Goals Achieved', value: `${summary.goalsAchieved} of ${summary.goalsDue}`,
      detail: <span className="text-[13px] text-muted-foreground">Goals due in this period</span>,
      icon: Target, testId: 'report-kpi-goals',
    },
    {
      label: 'Goal Completion Rate', value: pctText(summary.goalCompletionRate),
      detail: <span className="text-[13px] text-muted-foreground">{summary.goalsDue ? 'Achieved ÷ goals due' : 'No goals due in period'}</span>,
      icon: PieChart, testId: 'report-kpi-goal-rate',
      children: summary.goalCompletionRate != null
        ? <Progress value={summary.goalCompletionRate} className="mt-2" /> : null,
    },
    {
      label: 'Active Study Days', value: `${summary.activeDays} of ${summary.elapsedDays}`,
      detail: <span className="text-[13px] text-muted-foreground">Days with a completed session</span>,
      icon: Flame, testId: 'report-kpi-active-days',
    },
  ]
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((c) => <KpiCard key={c.label} {...c} />)}
    </div>
  )
}

function metricText(row, value) {
  if (value == null) return '—'
  if (row.format === 'minutes') return formatMinutes(value)
  if (row.format === 'pct') return pctText(value)
  return String(Math.round(value))
}

export function ReportComparison({ report }) {
  return (
    <Card className="p-5 print-card">
      <SectionTitle
        title={report.period.isWeek ? 'Week-over-Week Comparison' : 'Period Comparison'}
        subtitle={report.comparisonNote}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm" data-testid="report-comparison">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-2 py-2.5 pl-0 font-semibold">Metric</th>
              <th className="px-2 py-2.5 font-semibold">Current</th>
              <th className="px-2 py-2.5 font-semibold">Previous</th>
              <th className="px-2 py-2.5 pr-0 font-semibold">Change</th>
            </tr>
          </thead>
          <tbody>
            {report.comparison.map((r) => {
              const Icon = r.direction === 'up' ? TrendingUp : r.direction === 'down' ? TrendingDown : Minus
              return (
                <tr key={r.id} className="border-b border-border/60 last:border-0" data-testid={`compare-${r.id}`}>
                  <td className="px-2 py-3 pl-0 font-medium">{r.label}</td>
                  <td className="px-2 py-3 font-semibold">{metricText(r, r.current)}</td>
                  <td className="px-2 py-3 text-muted-foreground">{metricText(r, r.previous)}</td>
                  <td className="px-2 py-3 pr-0">
                    {r.changePct == null ? (
                      <span className="text-[13px] text-muted-foreground">— No previous data</span>
                    ) : (
                      <span className={cn('inline-flex items-center gap-1 text-[13px] font-semibold',
                        r.direction === 'up' && 'text-emerald-600 dark:text-emerald-400',
                        r.direction === 'down' && 'text-rose-500',
                        r.direction === 'same' && 'text-muted-foreground')}>
                        <Icon className="h-3.5 w-3.5" />
                        {r.changePct > 0 ? '+' : ''}{Math.round(r.changePct)}%
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

export function SubjectReport({ report }) {
  const rows = report.subjectRows.filter((s) => s.minutes > 0 || s.assignedMinutes > 0)
  return (
    <Card className="p-5 print-card">
      <SectionTitle title="Subject-wise Report" subtitle="Focused time and goal completion by subject" />
      {rows.length === 0 ? (
        <AnalyticsEmpty title="No subject activity yet"
          body="Complete a focus session or set a goal in this period and the subject breakdown will appear here." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <SubjectDonut rows={report.subjectRows} />
              <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
                {rows.filter((s) => s.minutes > 0).map((s) => (
                  <span key={s.subjectId} className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                    {s.name} · {Math.round(s.sharePct)}%
                  </span>
                ))}
              </div>
            </div>
            <SubjectBars rows={report.subjectRows} />
          </div>
          {(report.mostStudied || report.leastStudied) && (
            <p className="mt-4 text-sm text-muted-foreground" data-testid="report-subject-extremes">
              {report.mostStudied && <>Most studied: <strong className="text-foreground">{report.mostStudied.name}</strong> ({formatMinutes(report.mostStudied.minutes)})</>}
              {report.leastStudied && <> · Least studied: <strong className="text-foreground">{report.leastStudied.name}</strong> ({formatMinutes(report.leastStudied.minutes)})</>}
            </p>
          )}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm" data-testid="report-subject-table">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                  {['Subject', 'Focused', 'Sessions', 'Avg session', 'Period target', 'Goal completion'].map((h) => (
                    <th key={h} className="px-2 py-2.5 font-semibold first:pl-0 last:pr-0">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.subjectId} className="border-b border-border/60 last:border-0">
                    <td className="px-2 py-3 pl-0 font-medium">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.name}
                      </span>
                    </td>
                    <td className="px-2 py-3 font-semibold">{formatMinutes(s.minutes)}</td>
                    <td className="px-2 py-3">{s.sessions}</td>
                    <td className="px-2 py-3 text-muted-foreground">{s.sessions ? formatMinutes(s.avgSessionMinutes) : '—'}</td>
                    <td className="px-2 py-3 text-muted-foreground">{s.assignedMinutes ? formatMinutes(s.assignedMinutes) : '—'}</td>
                    <td className="px-2 py-3 pr-0">{pctText(s.goalCompletionPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  )
}

export function DailyBreakdown({ report, onSelectDay }) {
  return (
    <Card className="p-5 print-card">
      <SectionTitle title="Daily Performance Breakdown"
        subtitle="Click a day to see its sessions, goals and tasks" />
      <div className="max-h-[480px] overflow-auto print:max-h-none print:overflow-visible">
        <table className="w-full min-w-[680px] text-left text-sm" data-testid="report-daily-table">
          <thead className="sticky top-0 bg-card">
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              {['Date', 'Focused', 'Sessions', 'Goals achieved', 'Tasks completed', 'Goal completion'].map((h) => (
                <th key={h} className="px-2 py-2.5 font-semibold first:pl-0 last:pr-0">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.daily.map((d) => (
              <tr key={d.dateKey}
                className={cn('border-b border-border/60 last:border-0 hover:bg-muted/50 cursor-pointer',
                  d.isToday && 'bg-accent/60')}
                data-testid="report-day-row" data-date={d.dateKey}
                onClick={() => onSelectDay(d)}
                title="View day details">
                <td className="px-2 py-3 pl-0 font-medium">
                  {d.label}{d.isToday && <span className="ml-2 text-[11px] font-bold text-primary">TODAY</span>}
                </td>
                <td className="px-2 py-3 font-semibold">{d.isFuture ? 'Upcoming' : formatMinutes(d.minutes)}</td>
                <td className="px-2 py-3">{d.sessions}</td>
                <td className="px-2 py-3">{d.goalsDue ? `${d.goalsAchieved} of ${d.goalsDue}` : '—'}</td>
                <td className="px-2 py-3">{d.tasksCompleted}</td>
                <td className="px-2 py-3 pr-0">
                  {d.goalCompletionPct == null ? '—' : (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-16"><Progress value={d.goalCompletionPct} /></span>
                      {Math.round(d.goalCompletionPct)}%
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

const LEVEL_CLASSES = {
  none: 'bg-muted border border-dashed border-border',
  low: 'bg-indigo-200 dark:bg-indigo-900',
  medium: 'bg-indigo-400 dark:bg-primary',
  high: 'bg-primary',
}

export function ConsistencyReport({ report }) {
  const c = report.consistency
  const stats = [
    ['Active study days', `${c.activeDays} of ${c.elapsedDays}`],
    ['Missed study days', String(c.missedDays)],
    ['Consistency', pctText(c.consistencyPct)],
    ['Current streak', `${c.currentStreak} day${c.currentStreak === 1 ? '' : 's'}`],
    ['Longest streak (period)', `${c.longestStreak} day${c.longestStreak === 1 ? '' : 's'}`],
    ['Average daily duration', formatMinutes(c.avgDailyMinutes)],
  ]
  return (
    <Card className="p-5 print-card">
      <SectionTitle title="Study Consistency" subtitle="Active days, streaks and rhythm in this period" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-muted px-3 py-3 text-center">
            <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-base font-bold">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-1.5" data-testid="report-consistency-strip">
        {report.daily.map((d) => (
          <span key={d.dateKey}
            title={`${d.dateKey} — ${d.isFuture ? 'future date' : `${formatMinutes(d.minutes)} studied`}`}
            aria-label={`${d.dateKey}: ${d.isFuture ? 'future date' : `${formatMinutes(d.minutes)} studied`}`}
            className={cn('h-6 w-6 rounded-md', d.isFuture ? 'bg-muted/50' : LEVEL_CLASSES[d.level],
              d.isToday && 'ring-2 ring-primary ring-offset-1 ring-offset-card')} />
        ))}
      </div>
      <p className="mt-3 text-[12px] text-muted-foreground">
        Each square is one day — darker means more focused time. Dashed squares are days with no study.
      </p>
    </Card>
  )
}

export function AchievementsSection({ report }) {
  const { earned, upcoming } = report.achievements
  return (
    <Card className="p-5 print-card">
      <SectionTitle title="Achievements" subtitle="Earned from actual activity in this period — never fake data" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Trophy className="h-4 w-4 text-amber-500" /> Earned ({earned.length})
          </h3>
          {earned.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="achievements-none">
              No achievements earned in this period yet — your first completed session unlocks one.
            </p>
          ) : (
            <ul className="space-y-3" data-testid="achievements-earned">
              {earned.map((a) => (
                <li key={a.id} className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <Trophy className="h-4 w-4 shrink-0 text-amber-500" /> {a.title}
                  </p>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{a.description}</p>
                  <p className="mt-1 text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">{a.progressLabel}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Lock className="h-4 w-4 text-muted-foreground" /> Upcoming ({upcoming.length})
          </h3>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">Every achievement earned in this period. Outstanding.</p>
          ) : (
            <ul className="space-y-3" data-testid="achievements-upcoming">
              {upcoming.map((a) => (
                <li key={a.id} className="rounded-xl border border-border px-4 py-3">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <Lock className="h-4 w-4 shrink-0 text-muted-foreground" /> {a.title}
                  </p>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{a.description}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Progress value={a.progressPct} className="flex-1" />
                    <span className="shrink-0 text-[12px] font-medium text-muted-foreground">{a.progressLabel}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  )
}

export function InsightsSection({ report }) {
  return (
    <Card className="p-5 print-card">
      <SectionTitle title="Weekly Insights" subtitle="Calculated from your actual data — suggestions are labelled" />
      {report.insights.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="report-insights-empty">
          Not enough data for insights in this period. Complete a few focus sessions and this section will
          describe your real study patterns — nothing here is invented.
        </p>
      ) : (
        <ul className="space-y-3" data-testid="report-insights">
          {report.insights.map((insight) => (
            <li key={insight.id} className="flex items-start gap-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">
              {insight.kind === 'suggestion'
                ? <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                : <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
              <span>
                {insight.kind === 'suggestion' && <strong>Suggestion: </strong>}
                {insight.text}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function ReportHistorySection({ history, onView, onRegenerate, onDelete, regeneratingId }) {
  return (
    <Card className="p-5 print:hidden">
      <SectionTitle title="Report History"
        subtitle="Only report details are saved here — the PDF/CSV file itself is not stored. Regenerate rebuilds a fresh file from your current data." />
      {history.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="report-history-empty">
          <History className="h-4 w-4" /> No reports generated yet. Download a PDF or CSV and it will be listed here.
        </p>
      ) : (
        <ul className="divide-y divide-border/60" data-testid="report-history">
          {history.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center gap-3 py-3.5 first:pt-1 last:pb-1"
              data-testid="report-history-entry">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {entry.periodLabel} <span className="font-normal text-muted-foreground">· {entry.type.toUpperCase()}</span>
                </p>
                <p className="truncate text-[13px] text-muted-foreground">
                  {entry.start && entry.end ? `${formatDateKey(entry.start, { day: 'numeric', month: 'short' })} – ${formatDateKey(entry.end, { day: 'numeric', month: 'short', year: 'numeric' })} · ` : ''}
                  {formatMinutes(entry.summary.totalMinutes)} studied · {entry.summary.completedSessions} sessions ·{' '}
                  generated {new Date(entry.generatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <Button size="sm" variant="outline" onClick={() => onView(entry)} data-testid="history-view">
                  <Eye /> View
                </Button>
                <Button size="sm" variant="outline" onClick={() => onRegenerate(entry)}
                  disabled={regeneratingId === entry.id} data-testid="history-regenerate">
                  <RefreshCw className={regeneratingId === entry.id ? 'animate-spin' : ''} />
                  {regeneratingId === entry.id ? 'Generating…' : 'Regenerate'}
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Delete history entry for ${entry.periodLabel}`}
                  onClick={() => onDelete(entry)} data-testid="history-delete">
                  <Trash2 className="text-rose-500" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function DayDetailModal({ day, onClose }) {
  if (!day) return null
  const { detail } = day
  return (
    <Modal open onOpenChange={(open) => { if (!open) onClose() }} wide
      title={formatDateKey(day.dateKey, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      description={`${formatMinutes(day.minutes)} focused · ${day.sessions} completed session${day.sessions === 1 ? '' : 's'} · ${day.tasksCompleted} task${day.tasksCompleted === 1 ? '' : 's'} completed`}>
      <div className="mt-4 space-y-5" data-testid="day-detail">
        <section>
          <h3 className="mb-2 text-sm font-bold">Sessions</h3>
          {detail.sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sessions recorded this day.</p>
          ) : (
            <ul className="divide-y divide-border/60 text-sm">
              {detail.sessions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="font-medium">{s.subjectName} <span className="text-muted-foreground">· {s.type}</span></span>
                  <span className="text-muted-foreground">
                    {new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} ·{' '}
                    <strong className="text-foreground">{formatMinutes(s.minutes)}</strong>
                    {s.status === 'skipped' && <span className="ml-2 text-amber-600 dark:text-amber-400">skipped</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold">Goals due</h3>
          {detail.goals.length === 0 ? (
            <p className="text-sm text-muted-foreground">No goals due this day.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {detail.goals.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2.5">
                  <span className="font-medium">{g.title} <span className="text-muted-foreground">· {g.subjectName}</span></span>
                  <span className={g.achieved ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                    {formatMinutes(g.actualMinutes)} / {formatMinutes(g.targetMinutes)}{g.achieved ? ' · Achieved' : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold">Tasks completed</h3>
          {detail.tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tasks completed this day.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {detail.tasks.map((t) => (
                <li key={t.id} className="rounded-lg bg-muted/60 px-3 py-2.5 font-medium">
                  {t.title} <span className="text-muted-foreground">· {t.subjectName}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Modal>
  )
}

export function HistoryDetailModal({ entry, onClose }) {
  if (!entry) return null
  const s = entry.summary
  const rows = [
    ['Report type', entry.type.toUpperCase()],
    ['Period', `${entry.periodLabel}${entry.start && entry.end ? ` (${entry.start} to ${entry.end})` : ''}`],
    ['Generated', new Date(entry.generatedAt).toLocaleString('en-IN')],
    ['File name', entry.filename || '—'],
    ['Total study time', formatMinutes(s.totalMinutes)],
    ['Completed sessions', String(s.completedSessions)],
    ['Average daily study', formatMinutes(s.avgDailyMinutes)],
    ['Goals achieved', `${s.goalsAchieved} of ${s.goalsDue}`],
    ['Goal completion rate', pctText(s.goalCompletionRate)],
    ['Active study days', String(s.activeDays)],
  ]
  return (
    <Modal open onOpenChange={(open) => { if (!open) onClose() }}
      title="Report details"
      description="Saved summary snapshot. The report file itself is not stored — use Regenerate to rebuild it from current data.">
      <dl className="mt-4 divide-y divide-border/60" data-testid="history-detail">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}
