import StudySession from '../models/StudySession.js'
import Goal from '../models/Goal.js'
import Subject from '../models/Subject.js'
import { asyncHandler, serializeSubject } from '../utils/serialize.js'
import {
  addDaysKey, completedIn, diffDays, enumerateDays, goalOutcomes, normalize,
  pctChange, productivityScore, resolveRange, sumMinutes,
} from '../utils/analytics.js'

async function load(req) {
  const tz = Number(req.query.tzOffsetMinutes) || 0
  const range = resolveRange(req.query, tz)
  const [rawSessions, rawGoals, subjects] = await Promise.all([
    StudySession.find({ user: req.user._id }),
    Goal.find({ user: req.user._id }),
    Subject.find({ user: req.user._id }).sort({ createdAt: 1 }),
  ])
  const subjectName = new Map(subjects.map((s) => [s.clientId, s.name]))
  const goals = rawGoals.map((g) => ({
    ...g.toObject(), subjectName: subjectName.get(g.subjectClientId) || null,
  }))
  let sessions = normalize(rawSessions, tz)
  if (req.query.subject && req.query.subject !== 'all') {
    sessions = sessions.filter((s) => s.subjectId === req.query.subject)
  }
  if (req.query.type && req.query.type !== 'all') {
    sessions = sessions.filter((s) => s.type === req.query.type)
  }
  return { tz, range, sessions, goals, subjects }
}

function overviewData({ sessions, goals, range }) {
  const { start, end, today } = range
  const completed = completedIn(sessions, start, end)
  const totalMinutes = sumMinutes(completed)
  const days = Math.max(1, diffDays(start, end > today ? today : end))
  const len = diffDays(start, end)
  const prevEnd = addDaysKey(start, -1)
  const prevStart = addDaysKey(prevEnd, -(len - 1))
  const prevMinutes = sumMinutes(completedIn(sessions, prevStart, prevEnd))
  const goalResult = goalOutcomes(goals, sessions, { start, end, today })
  return {
    start, end, totalMinutes: Math.round(totalMinutes * 100) / 100,
    avgDailyMinutes: Math.round((totalMinutes / days) * 100) / 100,
    completedSessions: completed.length,
    avgSessionMinutes: completed.length ? Math.round((totalMinutes / completed.length) * 100) / 100 : 0,
    activeDays: new Set(completed.map((s) => s.dateKey)).size,
    goalsAchieved: goalResult.achieved, goalsDue: goalResult.due,
    goalCompletionRate: goalResult.rate,
    previousPeriod: { start: prevStart, end: prevEnd, totalMinutes: Math.round(prevMinutes * 100) / 100 },
    totalChangePct: pctChange(totalMinutes, prevMinutes),
  }
}

export const overview = asyncHandler(async (req, res) => {
  const data = await load(req)
  res.json({ success: true, overview: overviewData(data) })
})

export const trends = asyncHandler(async (req, res) => {
  const { sessions, goals, range } = await load(req)
  const days = enumerateDays(range.start, range.end).map((date) => {
    const daySessions = completedIn(sessions, date, date)
    return {
      date,
      minutes: Math.round(sumMinutes(daySessions) * 100) / 100,
      sessions: daySessions.length,
      targetMinutes: goals.filter((g) => g.date === date).reduce((s, g) => s + g.targetMinutes, 0),
    }
  })
  res.json({ success: true, start: range.start, end: range.end, days })
})

export const subjectsAnalytics = asyncHandler(async (req, res) => {
  const { sessions, goals, subjects, range } = await load(req)
  const completed = completedIn(sessions, range.start, range.end)
  const total = sumMinutes(completed)
  const stats = subjects.map((subject) => {
    const mine = completed.filter((s) => s.subjectId === subject.clientId ||
      (!s.subjectId && s.subjectName === subject.name))
    const minutes = sumMinutes(mine)
    const subjectGoals = goals.filter((g) => g.subjectClientId === subject.clientId &&
      g.date >= range.start && g.date <= range.end)
    const outcome = goalOutcomes(subjectGoals, sessions, range)
    return {
      subject: serializeSubject(subject),
      totalMinutes: Math.round(minutes * 100) / 100,
      sessions: mine.length,
      avgSessionMinutes: mine.length ? Math.round((minutes / mine.length) * 100) / 100 : 0,
      assignedGoalMinutes: outcome.targetMinutes,
      goalCompletionRate: outcome.rate,
      sharePct: total ? Math.round((minutes / total) * 10000) / 100 : 0,
    }
  })
  res.json({ success: true, start: range.start, end: range.end, subjects: stats })
})

export const heatmap = asyncHandler(async (req, res) => {
  const { sessions, range } = await load(req)
  const level = (m) => (m <= 0 ? 'none' : m < 30 ? 'low' : m < 90 ? 'medium' : 'high')
  const days = enumerateDays(range.start, range.end).map((date) => {
    const daySessions = completedIn(sessions, date, date)
    const minutes = Math.round(sumMinutes(daySessions) * 100) / 100
    return { date, minutes, sessions: daySessions.length, level: level(minutes) }
  })
  res.json({ success: true, start: range.start, end: range.end, days })
})

export const productivity = asyncHandler(async (req, res) => {
  const { sessions, goals, range } = await load(req)
  const score = productivityScore(sessions, goals, range)
  const len = diffDays(range.start, range.end)
  const prevEnd = addDaysKey(range.start, -1)
  const prevStart = addDaysKey(prevEnd, -(len - 1))
  const previous = productivityScore(sessions, goals, { start: prevStart, end: prevEnd, today: range.today })
  res.json({
    success: true, start: range.start, end: range.end,
    productivity: { ...score, previousScore: previous.score },
  })
})
