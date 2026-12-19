import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  Download, Printer, ChevronLeft, ChevronRight, ChevronDown, FileText, Play,
} from 'lucide-react'
import { Button, Card, Input, Select } from '@/components/ui/primitives'
import { ConfirmDialog, Skeleton } from '@/components/ui/Modal'
import { SectionTitle } from '@/components/dashboard/widgets'
import { StudyTrendChart } from '@/components/analytics/AnalyticsComponents'
import {
  ReportSummaryCards, ReportComparison, SubjectReport, DailyBreakdown,
  ConsistencyReport, AchievementsSection, InsightsSection, ReportHistorySection,
  DayDetailModal, HistoryDetailModal,
} from '@/components/reports/ReportComponents'
import { usePlanner } from '@/hooks/usePlanner'
import { useGamification } from '@/hooks/useGamification'
import { WeeklySummaryCard, GuestBadge } from '@/components/gamification/widgets'
import { useApp } from '@/context/AppContext'
import { formatMinutes } from '@/utils/time'
import {
  REPORT_PERIODS, buildReport, resolveReportPeriod, reportStudentName, validateCustomRange,
} from '@/utils/reports/reportUtils'
import { REPORT_CSV_EXPORTS, downloadReportCsv } from '@/utils/reports/generateCSV'
import { downloadReportPdf } from '@/utils/reports/generatePDF'
import {
  listReportHistory, addReportHistory, deleteReportHistory, REPORT_HISTORY_EVENT,
} from '@/services/reportHistoryService'

const menuItemCls = 'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-muted'

export default function Reports() {
  const planner = usePlanner()
  const { summary: gamificationSummary, guest } = useGamification()
  const { toast } = useApp()
  const { loading, today, sessions, goals, subjects, tasks } = planner

  const [periodId, setPeriodId] = useState('this-week')
  const [weekOffset, setWeekOffset] = useState(0)
  const [customInput, setCustomInput] = useState({ start: '', end: '' })
  const [customApplied, setCustomApplied] = useState({ start: '', end: '' })
  const [customError, setCustomError] = useState('')
  const [selectedDay, setSelectedDay] = useState(null)
  const [history, setHistory] = useState([])
  const [viewEntry, setViewEntry] = useState(null)
  const [deleteEntry, setDeleteEntry] = useState(null)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [regeneratingId, setRegeneratingId] = useState(null)

  const refreshHistory = useCallback(async () => {
    setHistory(await listReportHistory())
  }, [])

  useEffect(() => {
    refreshHistory()
    window.addEventListener(REPORT_HISTORY_EVENT, refreshHistory)
    return () => window.removeEventListener(REPORT_HISTORY_EVENT, refreshHistory)
  }, [refreshHistory])

  const period = useMemo(
    () => resolveReportPeriod(periodId, { weekOffset, custom: customApplied, today }),
    [periodId, weekOffset, customApplied, today],
  )
  const report = useMemo(
    () => buildReport({ sessions, goals, subjects, tasks, period, today }),
    [sessions, goals, subjects, tasks, period, today],
  )

  const choosePeriod = (id) => {
    setPeriodId(id)
    if (id === 'this-week') setWeekOffset(0)
    if (id === 'last-week') setWeekOffset(-1)
    setCustomError('')
  }

  const applyCustom = () => {
    const error = validateCustomRange(customInput, today)
    if (error) {
      setCustomError(error)
      return
    }
    setCustomError('')
    setCustomApplied(customInput)
    toast('Custom report period applied.')
  }

  const recordHistory = async (type, filename, forReport) => {
    const next = await addReportHistory({
      type,
      periodId: forReport.period.periodId,
      periodLabel: forReport.period.label,
      start: forReport.period.start,
      end: forReport.period.end,
      weekOffset: forReport.period.weekOffset,
      filename,
      summary: {
        totalMinutes: forReport.summary.totalMinutes,
        completedSessions: forReport.summary.completedSessions,
        avgDailyMinutes: forReport.summary.avgDailyMinutes,
        goalsAchieved: forReport.summary.goalsAchieved,
        goalsDue: forReport.summary.goalsDue,
        goalCompletionRate: forReport.summary.goalCompletionRate,
        activeDays: forReport.summary.activeDays,
      },
    })
    setHistory(next)
  }

  const handlePdf = async (forReport = report) => {
    setPdfLoading(true)
    try {
      const filename = await downloadReportPdf(forReport, reportStudentName())
      await recordHistory('pdf', filename, forReport)
      toast(`PDF report downloaded: ${filename}`)
      return true
    } catch {
      toast('PDF generation failed in this browser. Please try again.')
      return false
    } finally {
      setPdfLoading(false)
    }
  }

  const handleCsv = async (exportId) => {
    try {
      const filename = downloadReportCsv(exportId, report, subjects)
      await recordHistory('csv', filename, report)
      toast(`CSV downloaded: ${filename}`)
    } catch {
      toast('CSV export failed in this browser. Please try again.')
    }
  }

  const handleRegenerate = async (entry) => {
    setPeriodId(entry.periodId)
    setWeekOffset(entry.weekOffset || 0)
    if (entry.periodId === 'custom' && entry.start && entry.end) {
      setCustomInput({ start: entry.start, end: entry.end })
      setCustomApplied({ start: entry.start, end: entry.end })
    }
    const regenPeriod = resolveReportPeriod(entry.periodId, {
      weekOffset: entry.weekOffset || 0,
      custom: { start: entry.start, end: entry.end },
      today,
    })
    const regenReport = buildReport({ sessions, goals, subjects, tasks, period: regenPeriod, today })
    setRegeneratingId(entry.id)
    try {
      await handlePdf(regenReport)
    } finally {
      setRegeneratingId(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-label="Loading reports">
        <Skeleton className="h-20" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
        <Skeleton className="h-80" />
      </div>
    )
  }

  const isWeek = period.isWeek

  return (
    <div className="fade-up space-y-6 print:space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">Performance Reports</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your progress, visualized. · {period.label} · {period.rangeText}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button variant="outline" onClick={() => window.print()} data-testid="report-print">
            <Printer /> Print Report
          </Button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button variant="outline" data-testid="report-csv-menu">
                <Download /> Export CSV <ChevronDown />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={6}
                className="z-[90] min-w-64 rounded-xl border border-border bg-card p-1.5 shadow-lg">
                {REPORT_CSV_EXPORTS.map((exp) => (
                  <DropdownMenu.Item key={exp.id} className={menuItemCls}
                    data-testid={`csv-${exp.id}`}
                    onSelect={() => handleCsv(exp.id)}>
                    <FileText className="h-4 w-4 text-muted-foreground" /> {exp.label}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <Button onClick={() => handlePdf()} disabled={pdfLoading} data-testid="report-pdf">
            <Download /> {pdfLoading ? 'Generating PDF…' : 'Download Report'}
          </Button>
        </div>
      </div>

      {/* Phase 7: this week's gamification summary (same source as Overview) */}
      <div className="print:hidden">
        {guest && <div className="mb-2"><GuestBadge /></div>}
        <WeeklySummaryCard weekly={gamificationSummary?.weeklySummary} compact />
      </div>

      <Card className="p-4 print:hidden">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-sm font-medium">
            Report period
            <Select className="mt-1.5 w-52" value={periodId} data-testid="report-period"
              onChange={(e) => choosePeriod(e.target.value)} aria-label="Report period">
              {REPORT_PERIODS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </label>
          {isWeek && (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="icon" aria-label="Previous week" data-testid="report-prev-week"
                onClick={() => setWeekOffset((o) => o - 1)}>
                <ChevronLeft />
              </Button>
              <span className="min-w-36 text-center text-sm font-semibold" data-testid="report-week-label">
                {period.label}
              </span>
              <Button variant="outline" size="icon" aria-label="Next week" data-testid="report-next-week"
                disabled={weekOffset >= 0}
                onClick={() => setWeekOffset((o) => Math.min(0, o + 1))}>
                <ChevronRight />
              </Button>
            </div>
          )}
          {periodId === 'custom' && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="block text-sm font-medium">
                Start date
                <Input type="date" className="mt-1.5 w-44" value={customInput.start} max={today}
                  data-testid="report-custom-start"
                  onChange={(e) => setCustomInput({ ...customInput, start: e.target.value })} />
              </label>
              <label className="block text-sm font-medium">
                End date
                <Input type="date" className="mt-1.5 w-44" value={customInput.end}
                  data-testid="report-custom-end"
                  onChange={(e) => setCustomInput({ ...customInput, end: e.target.value })} />
              </label>
              <Button onClick={applyCustom} data-testid="report-custom-apply">Generate report</Button>
            </div>
          )}
        </div>
        {customError && (
          <p className="mt-3 text-sm font-medium text-rose-600 dark:text-rose-400" role="alert" data-testid="report-custom-error">
            {customError}
          </p>
        )}
      </Card>

      {!report.hasData && (
        <Card className="flex flex-col items-center px-6 py-10 text-center print-card" data-testid="report-empty">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
            <FileText className="h-6 w-6" />
          </span>
          <h3 className="mt-4 font-bold">No study data in this period yet</h3>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            This report is calculated from your real sessions and goals — nothing is invented.
            Complete a focus session and every number, chart and achievement below will come alive.
            You can still download an honest empty report.
          </p>
          <Link to="/timer">
            <Button className="mt-5"><Play className="fill-current" /> Start a focus session</Button>
          </Link>
        </Card>
      )}

      <ReportSummaryCards report={report} />

      <Card className="p-5 print-card">
        <SectionTitle
          title={isWeek ? 'Weekly Study Activity' : 'Study Activity'}
          subtitle={`${period.rangeText} · total ${formatMinutes(report.weeklyTotalMinutes)} focused · bars = focused study, amber = goal target, grey = previous period`}
        />
        <StudyTrendChart data={report.chartSeries} chartType="bar" height={300} />
      </Card>

      <ReportComparison report={report} />
      <SubjectReport report={report} />
      <DailyBreakdown report={report} onSelectDay={setSelectedDay} />
      <ConsistencyReport report={report} />
      <AchievementsSection report={report} />
      <InsightsSection report={report} />
      <ReportHistorySection
        history={history}
        onView={setViewEntry}
        onRegenerate={handleRegenerate}
        onDelete={setDeleteEntry}
        regeneratingId={regeneratingId}
      />

      <DayDetailModal day={selectedDay} onClose={() => setSelectedDay(null)} />
      <HistoryDetailModal entry={viewEntry} onClose={() => setViewEntry(null)} />
      <ConfirmDialog
        open={!!deleteEntry}
        onOpenChange={(open) => { if (!open) setDeleteEntry(null) }}
        title="Delete report history entry?"
        body="Only the saved report details will be removed. Downloaded files on your device are not affected."
        confirmLabel="Delete entry"
        testId="history-delete-confirm"
        onConfirm={async () => {
          setHistory(await deleteReportHistory(deleteEntry.id))
          toast('Report history entry deleted.')
        }}
      />
    </div>
  )
}
