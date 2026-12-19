import Goal from '../models/Goal.js'
import Subject from '../models/Subject.js'
import StudySession from '../models/StudySession.js'
import { HttpError, asyncHandler, findOwned, resolveSubject, serializeGoal } from '../utils/serialize.js'
import { goalProgress } from '../utils/analytics.js'
import { gamificationSummary, syncRewards } from '../utils/rewardSync.js'

async function withProgress(req, goals) {
  const tz = Number(req.query.tzOffsetMinutes) || 0
  const sessions = await StudySession.find({ user: req.user._id, status: 'completed' })
  return goals.map((g) => serializeGoal(g, goalProgress(g, sessions, tz)))
}

export const listGoals = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id }
  if (req.query.date) filter.date = req.query.date
  if (req.query.start || req.query.end) {
    filter.date = {}
    if (req.query.start) filter.date.$gte = req.query.start
    if (req.query.end) filter.date.$lte = req.query.end
  }
  if (req.query.subject) filter.subjectClientId = req.query.subject
  const goals = await Goal.find(filter).sort({ createdAt: -1 })
  res.json({ success: true, goals: await withProgress(req, goals) })
})

async function goalFields(req, body) {
  const subject = await resolveSubject(Subject, req.user._id, { subjectId: body.subjectId })
  return {
    title: String(body.title).trim(),
    subject: subject?._id || null,
    subjectClientId: subject?.clientId || body.subjectId || 'subj-other',
    targetMinutes: Math.min(1440, Math.max(1, Math.round(Number(body.targetMinutes) || 60))),
    date: body.date,
    priority: ['Low', 'Medium', 'High'].includes(body.priority) ? body.priority : 'Medium',
    description: String(body.description || '').slice(0, 300),
  }
}

export const createGoal = asyncHandler(async (req, res) => {
  const clientId = req.body.clientId || req.body.id || null
  if (clientId) {
    const existing = await Goal.findOne({ user: req.user._id, clientId })
    if (existing) return res.json({ success: true, added: false, goal: (await withProgress(req, [existing]))[0] })
  }
  const goal = await Goal.create({ user: req.user._id, clientId, ...(await goalFields(req, req.body)) })
  const sync = await syncRewards(req.user)
  res.status(201).json({
    success: true, added: true, goal: (await withProgress(req, [goal]))[0],
    gamification: gamificationSummary(sync),
    newlyUnlocked: sync.newlyUnlocked, levelUp: sync.levelUp,
  })
})

export const updateGoal = asyncHandler(async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user._id)
  if (!goal) throw new HttpError(404, 'Goal not found.')
  Object.assign(goal, await goalFields(req, { ...serializeGoal(goal), ...req.body }))
  await goal.save()
  const sync = await syncRewards(req.user)
  res.json({
    success: true, goal: (await withProgress(req, [goal]))[0],
    gamification: gamificationSummary(sync),
    newlyUnlocked: sync.newlyUnlocked, levelUp: sync.levelUp,
  })
})

export const deleteGoal = asyncHandler(async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user._id)
  if (!goal) throw new HttpError(404, 'Goal not found.')
  await goal.deleteOne()
  res.json({ success: true, message: 'Goal deleted.' })
})
