// Rule-based insights from actual data — no external AI, no invented claims.
// Every insight is generated only when its underlying numbers support it.
// Recommendations are labelled suggestions, not guaranteed outcomes.

const fmtMin = (min) => {
  const total = Math.round(min)
  if (total < 60) return `${total} minutes`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

/**
 * @param data { totals, weekly, subjectStats, productiveHours, consistency, score }
 * Returns [{ id, kind: 'insight'|'suggestion', text }] (max 6, deduplicated).
 */
export function generateInsights({ totals, weekly, subjectStats, productiveHours, consistency, score }) {
  const insights = []
  const push = (id, kind, text) => {
    if (!insights.some((i) => i.id === id || i.text === text)) insights.push({ id, kind, text })
  }

  if (!totals || totals.completedSessions < 3) return insights

  if (weekly?.total?.changePct != null && Math.abs(weekly.total.changePct) >= 5) {
    const pct = Math.abs(Math.round(weekly.total.changePct))
    push('week-change', 'insight',
      `You studied ${pct}% ${weekly.total.changePct > 0 ? 'more' : 'less'} this week than the same days last week.`)
  }

  const top = (subjectStats || []).find((s) => s.minutes > 0)
  if (top) {
    push('top-subject', 'insight',
      `${top.name} is your most studied subject (${fmtMin(top.minutes)}, ${Math.round(top.sharePct)}% of your study time).`)
  }

  if (productiveHours?.bestPeriod && productiveHours.bestPeriod.minutes > 0) {
    push('best-period', 'insight',
      `Your most productive study period is ${productiveHours.bestPeriod.label.toLowerCase()} (${productiveHours.bestPeriod.rangeLabel}).`)
  }

  if (consistency?.goalDaysTotal > 0 && consistency.goalDaysAchieved > 0) {
    push('goal-days', 'insight',
      `You achieved all your daily goals on ${consistency.goalDaysAchieved} of ${consistency.goalDaysTotal} planned days in this period.`)
  }

  if (totals.avgSessionMinutes > 0) {
    push('avg-session', 'insight',
      `Your average focus session is ${Math.round(totals.avgSessionMinutes)} minutes across ${totals.completedSessions} completed sessions.`)
  }

  if (consistency?.currentStreak >= 3) {
    push('streak', 'insight', `You are on a ${consistency.currentStreak}-day study streak. Keep it going.`)
  }

  // --- Suggestions (labelled as such in the UI) ---
  const attempted = totals.completedSessions + totals.skippedSessions
  const skipRate = attempted > 0 ? totals.skippedSessions / attempted : 0
  if (skipRate >= 0.25 && totals.skippedSessions >= 2) {
    push('shorter-sessions', 'suggestion',
      `${totals.skippedSessions} sessions were skipped in this period — shorter focus sessions might be easier to complete.`)
  }

  const weak = (subjectStats || [])
    .filter((s) => s.goalsDue >= 2 && s.goalCompletionPct != null && s.goalCompletionPct < 50)
    .sort((a, b) => a.goalCompletionPct - b.goalCompletionPct)[0]
  if (weak) {
    push('weak-subject', 'suggestion',
      `${weak.name} goal completion is ${Math.round(weak.goalCompletionPct)}% — consider smaller daily targets or more sessions for it.`)
  }

  if (consistency && consistency.elapsedDays >= 7 && consistency.consistencyPct < 50) {
    push('consistency', 'suggestion',
      `You studied on ${consistency.activeDays} of ${consistency.elapsedDays} days — a small daily session can improve consistency.`)
  } else if (score?.score != null && score.score >= 70) {
    push('maintain', 'suggestion',
      `Your productivity score is ${Math.round(score.score)}/100 — your current study schedule is working, maintain it.`)
  }

  return insights.slice(0, 6)
}
