/**
 * Report history (Phase 5: localStorage metadata only).
 *
 * IMPORTANT honesty boundary: only the report DETAILS are saved here
 * (period, generation time, summary snapshot). The PDF/CSV file itself is
 * NOT stored — "regenerate" rebuilds a fresh file from current data.
 * Phase 6 can swap this for API calls like the other services.
 */
export const REPORT_HISTORY_KEY = 'focusflow-report-history-v1'
import { getCurrentUser } from './dataMode'
// History metadata is namespaced per account; guest keeps the original key.
const historyKey = () => {
  const user = getCurrentUser()
  return user ? `${REPORT_HISTORY_KEY}-${user.id}` : REPORT_HISTORY_KEY
}
export const REPORT_HISTORY_EVENT = 'focusflow:report-history-changed'
const MAX_ENTRIES = 30

function sanitize(entry) {
  if (!entry || typeof entry !== 'object' || !entry.id) return null
  const s = entry.summary || {}
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)
  return {
    id: String(entry.id),
    type: entry.type === 'csv' ? 'csv' : 'pdf',
    periodId: String(entry.periodId || 'custom'),
    periodLabel: String(entry.periodLabel || 'Report').slice(0, 80),
    start: /^\d{4}-\d{2}-\d{2}$/.test(entry.start || '') ? entry.start : null,
    end: /^\d{4}-\d{2}-\d{2}$/.test(entry.end || '') ? entry.end : null,
    weekOffset: Number.isFinite(Number(entry.weekOffset)) ? Math.min(0, Number(entry.weekOffset)) : 0,
    generatedAt: entry.generatedAt || new Date().toISOString(),
    filename: String(entry.filename || '').slice(0, 120),
    summary: {
      totalMinutes: num(s.totalMinutes),
      completedSessions: num(s.completedSessions),
      avgDailyMinutes: num(s.avgDailyMinutes),
      goalsAchieved: num(s.goalsAchieved),
      goalsDue: num(s.goalsDue),
      goalCompletionRate: s.goalCompletionRate == null ? null : num(s.goalCompletionRate),
      activeDays: num(s.activeDays),
    },
  }
}

function readAll() {
  try {
    const parsed = JSON.parse(localStorage.getItem(historyKey()) || '[]')
    if (!Array.isArray(parsed)) return []
    const seen = new Set()
    return parsed.map(sanitize).filter((e) => {
      if (!e || seen.has(e.id)) return false
      seen.add(e.id)
      return true
    }).sort((a, b) => b.generatedAt.localeCompare(a.generatedAt))
  } catch {
    return []
  }
}

function writeAll(entries) {
  try {
    localStorage.setItem(historyKey(), JSON.stringify(entries.slice(0, MAX_ENTRIES)))
  } catch { /* storage full/blocked — history is best-effort */ }
  try { window.dispatchEvent(new CustomEvent(REPORT_HISTORY_EVENT)) } catch { /* non-browser */ }
}

export async function listReportHistory() {
  return readAll()
}

export async function addReportHistory(entry) {
  const clean = sanitize({
    ...entry,
    id: entry.id || `report-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    generatedAt: entry.generatedAt || new Date().toISOString(),
  })
  if (!clean) throw new Error('Invalid report history entry.')
  const next = [clean, ...readAll().filter((e) => e.id !== clean.id)].slice(0, MAX_ENTRIES)
  writeAll(next)
  return next
}

export async function deleteReportHistory(id) {
  const next = readAll().filter((e) => e.id !== id)
  writeAll(next)
  return next
}

export async function clearReportHistory() {
  writeAll([])
  return []
}
