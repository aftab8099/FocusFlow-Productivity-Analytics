// Professional PDF report (Phase 5), generated entirely in the browser.
//
// jsPDF + jsPDF-AutoTable are lazy-loaded (dynamic import) so they stay out
// of the main bundle until the user actually downloads a report. Charts are
// drawn as native vector shapes from the report data — the DOM is never
// screenshotted, so the PDF looks identical in light/dark mode.

import { formatDateKey, formatMinutes } from '../time.js'
import { reportFilename } from './reportUtils.js'

const INDIGO = [79, 70, 229]
const INDIGO_DARK = [55, 48, 163]
const SLATE = [71, 85, 105]
const LIGHT = [238, 240, 255]
const AMBER = [217, 119, 6]
const EMERALD = [5, 150, 105]
const ROSE = [225, 29, 72]

const pct = (v) => (v == null ? '-' : `${Math.round(v)}%`)
const changeText = (r) => (r.changePct == null
  ? 'No previous data'
  : `${r.changePct > 0 ? '+' : ''}${Math.round(r.changePct)}%`)
const metricText = (r, value) => {
  if (value == null) return '-'
  if (r.format === 'minutes') return formatMinutes(value)
  if (r.format === 'pct') return pct(value)
  return String(Math.round(value))
}

export async function buildReportPdf(report, studentName = 'FocusFlow Student') {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])
  const autoTable = autoTableModule.default
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 16
  const contentW = pageW - margin * 2
  let y = margin

  const ensureSpace = (needed) => {
    if (y + needed > pageH - 18) {
      doc.addPage()
      y = margin + 6
    }
  }
  const heading = (text) => {
    ensureSpace(14)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.setTextColor(...INDIGO_DARK)
    doc.text(text, margin, y)
    y += 2.5
    doc.setDrawColor(...INDIGO)
    doc.setLineWidth(0.6)
    doc.line(margin, y, margin + 18, y)
    y += 6
  }
  const bodyText = (text, size = 10) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...SLATE)
    for (const line of doc.splitTextToSize(text, contentW)) {
      ensureSpace(6)
      doc.text(line, margin, y)
      y += 5
    }
  }
  const table = (head, body, columnStyles) => {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, top: margin + 8, bottom: 18 },
      head: [head],
      body: body.length ? body : [[{ content: 'No data recorded in this period.', colSpan: head.length }]],
      theme: 'striped',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.2, textColor: [30, 41, 59] },
      headStyles: { fillColor: INDIGO, textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 246, 255] },
      columnStyles,
    })
    y = doc.lastAutoTable.finalY + 8
  }

  // ---- Cover / header band ----
  doc.setFillColor(...INDIGO)
  doc.roundedRect(margin, y, contentW, 34, 3, 3, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('FocusFlow', margin + 6, y + 11)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text('Study Smarter. Stay Focused. Grow Better.', margin + 6, y + 17.5)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('Performance Report', margin + 6, y + 26)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const generated = new Date(report.generatedAt)
  const rightLines = [
    studentName,
    report.period.label,
    report.period.rangeText,
    `Generated ${generated.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`,
  ]
  rightLines.forEach((line, i) => {
    doc.text(line, pageW - margin - 6, y + 10 + i * 5.5, { align: 'right' })
  })
  y += 42

  // ---- Executive summary cards ----
  heading('Executive Summary')
  const { summary, consistency } = report
  const cards = [
    ['Total study time', formatMinutes(summary.totalMinutes)],
    ['Completed sessions', String(summary.completedSessions)],
    ['Average daily study', formatMinutes(summary.avgDailyMinutes)],
    ['Goal completion', summary.goalCompletionRate == null ? '-' : pct(summary.goalCompletionRate)],
    ['Goals achieved', `${summary.goalsAchieved} of ${summary.goalsDue}`],
    ['Active study days', `${summary.activeDays} of ${summary.elapsedDays}`],
  ]
  const cardW = (contentW - 8) / 3
  cards.forEach(([label, value], i) => {
    const col = i % 3
    const row = Math.floor(i / 3)
    const x = margin + col * (cardW + 4)
    const cy = y + row * 22
    doc.setFillColor(...LIGHT)
    doc.roundedRect(x, cy, cardW, 18, 2, 2, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...SLATE)
    doc.text(label.toUpperCase(), x + 4, cy + 6)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    doc.setTextColor(...INDIGO_DARK)
    doc.text(value, x + 4, cy + 14)
  })
  y += 50
  if (!report.hasData) {
    bodyText('No study sessions or goals were recorded in this period yet. Complete a focus session in FocusFlow and regenerate this report to see your progress here.')
    y += 2
  }

  // ---- Activity chart (native vector bars + target line) ----
  heading(report.chartView === 'weekly' ? 'Study Activity (weekly)' : 'Study Activity')
  ensureSpace(72)
  const series = report.chartSeries
  const chartH = 48
  const chartY = y
  const baseline = chartY + chartH
  const maxHours = Math.max(1, ...series.map((d) => Math.max(d.hours, d.targetHours, d.prevHours || 0)))
  doc.setFontSize(8)
  for (let i = 0; i <= 4; i += 1) {
    const gy = baseline - (chartH * i) / 4
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.25)
    doc.line(margin + 10, gy, pageW - margin, gy)
    doc.setTextColor(...SLATE)
    doc.text(`${Math.round(((maxHours * i) / 4) * 10) / 10}h`, margin + 8, gy + 1, { align: 'right' })
  }
  const plotW = contentW - 10
  const slot = plotW / Math.max(1, series.length)
  const barW = Math.min(12, slot * 0.55)
  const labelEvery = Math.ceil(series.length / 14)
  series.forEach((d, i) => {
    const cx = margin + 10 + slot * i + slot / 2
    const h = (d.hours / maxHours) * chartH
    if (h > 0) {
      doc.setFillColor(...INDIGO)
      doc.roundedRect(cx - barW / 2, baseline - h, barW, h, 0.8, 0.8, 'F')
    }
    if (i % labelEvery === 0) {
      doc.setFontSize(7.5)
      doc.setTextColor(...SLATE)
      doc.text(d.label, cx, baseline + 4.5, { align: 'center' })
    }
  })
  // Goal target line (amber) + previous period line (grey).
  const drawLine = (key, color, width) => {
    doc.setDrawColor(...color)
    doc.setLineWidth(width)
    let prev = null
    series.forEach((d, i) => {
      const cx = margin + 10 + slot * i + slot / 2
      const cy = baseline - ((d[key] || 0) / maxHours) * chartH
      if (prev) doc.line(prev[0], prev[1], cx, cy)
      prev = [cx, cy]
    })
  }
  drawLine('prevHours', [156, 163, 175], 0.35)
  drawLine('targetHours', AMBER, 0.5)
  y = baseline + 9
  doc.setFontSize(8.5)
  doc.setTextColor(...SLATE)
  doc.text('Bars: focused study   Amber line: goal target   Grey line: previous period', margin + 10, y)
  y += 8

  // ---- Comparison ----
  heading('Comparison with Previous Period')
  bodyText(report.comparisonNote, 9)
  y += 2
  table(
    ['Metric', 'Current', 'Previous', 'Change'],
    report.comparison.map((r) => [
      r.label, metricText(r, r.current), metricText(r, r.previous), changeText(r),
    ]),
  )

  // ---- Subject-wise ----
  heading('Subject-wise Performance')
  if (report.mostStudied) {
    bodyText(`Most studied: ${report.mostStudied.name} (${formatMinutes(report.mostStudied.minutes)})${report.leastStudied ? `  |  Least studied: ${report.leastStudied.name} (${formatMinutes(report.leastStudied.minutes)})` : ''}`, 9)
    y += 2
  }
  table(
    ['Subject', 'Focused', 'Sessions', 'Avg session', 'Target', 'Goal completion'],
    report.subjectRows
      .filter((s) => s.minutes > 0 || s.assignedMinutes > 0)
      .map((s) => [
        s.name, formatMinutes(s.minutes), String(s.sessions),
        s.sessions ? formatMinutes(s.avgSessionMinutes) : '-',
        s.assignedMinutes ? formatMinutes(s.assignedMinutes) : '-',
        pct(s.goalCompletionPct),
      ]),
  )

  // ---- Daily breakdown ----
  heading('Daily Performance Breakdown')
  table(
    ['Date', 'Focused', 'Sessions', 'Target', 'Goals', 'Tasks done', 'Completion'],
    report.daily.map((d) => [
      formatDateKey(d.dateKey, { weekday: 'short', day: 'numeric', month: 'short' }),
      d.isFuture ? 'Upcoming' : formatMinutes(d.minutes),
      String(d.sessions),
      d.targetMinutes ? formatMinutes(d.targetMinutes) : '-',
      d.goalsDue ? `${d.goalsAchieved}/${d.goalsDue}` : '-',
      String(d.tasksCompleted),
      pct(d.goalCompletionPct),
    ]),
  )

  // ---- Consistency ----
  heading('Study Consistency')
  table(
    ['Measure', 'Value'],
    [
      ['Active study days', `${consistency.activeDays} of ${consistency.elapsedDays} days`],
      ['Missed study days', String(consistency.missedDays)],
      ['Consistency', pct(consistency.consistencyPct)],
      ['Current streak', `${consistency.currentStreak} day${consistency.currentStreak === 1 ? '' : 's'}`],
      ['Longest streak in period', `${consistency.longestStreak} day${consistency.longestStreak === 1 ? '' : 's'}`],
      ['Average daily duration', formatMinutes(consistency.avgDailyMinutes)],
      ['Days all daily goals achieved', `${consistency.goalDaysAchieved} of ${consistency.goalDaysTotal} planned days`],
    ],
  )

  // ---- Achievements ----
  heading('Achievements')
  if (report.achievements.earned.length === 0) {
    bodyText('No achievements earned in this period yet.')
  } else {
    for (const a of report.achievements.earned) {
      ensureSpace(7)
      doc.setFillColor(...EMERALD)
      doc.circle(margin + 2, y - 1.2, 1.6, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(30, 41, 59)
      doc.text(a.title, margin + 6, y)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...SLATE)
      doc.text(`- ${a.progressLabel}`, margin + 6 + doc.getTextWidth(a.title) + 2, y)
      y += 6
    }
  }
  if (report.achievements.upcoming.length > 0) {
    y += 2
    bodyText(`Upcoming: ${report.achievements.upcoming.map((a) => `${a.title} (${a.progressLabel})`).join('; ')}`, 9)
  }
  y += 4

  // ---- Insights ----
  heading('Productivity Insights')
  if (report.insights.length === 0) {
    bodyText('Not enough data for insights in this period. Complete a few focus sessions and regenerate the report.')
  } else {
    for (const insight of report.insights) {
      const prefix = insight.kind === 'suggestion' ? 'Suggestion: ' : ''
      ensureSpace(10)
      doc.setFillColor(...(insight.kind === 'suggestion' ? AMBER : INDIGO))
      doc.circle(margin + 2, y - 1.2, 1.4, 'F')
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.setTextColor(30, 41, 59)
      const lines = doc.splitTextToSize(prefix + insight.text, contentW - 8)
      lines.forEach((line, i) => {
        if (i > 0) ensureSpace(6)
        doc.text(line, margin + 6, y)
        y += 5
      })
      y += 1.5
    }
  }

  // ---- Header/footer + page numbers on every page ----
  const pages = doc.internal.getNumberOfPages()
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p)
    if (p > 1) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(...INDIGO_DARK)
      doc.text('FocusFlow Performance Report', margin, 10)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...SLATE)
      doc.text(report.period.rangeText, pageW - margin, 10, { align: 'right' })
    }
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.3)
    doc.line(margin, pageH - 14, pageW - margin, pageH - 14)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...SLATE)
    doc.text('FocusFlow - Study Smarter. Stay Focused. Grow Better.', margin, pageH - 9)
    doc.text(`Page ${p} of ${pages}`, pageW - margin, pageH - 9, { align: 'right' })
  }

  return doc
}

/** Build + download the PDF; returns the filename used. */
export async function downloadReportPdf(report, studentName) {
  const doc = await buildReportPdf(report, studentName)
  const filename = reportFilename(report, 'pdf')
  doc.save(filename)
  return filename
}
