import StudySession from '../models/StudySession.js'
import Subject from '../models/Subject.js'
import { HttpError, asyncHandler, findOwned, resolveSubject, serializeSession } from '../utils/serialize.js'
import { createSessionCompletedNotification, gamificationSummary, syncRewards } from '../utils/rewardSync.js'
import { isCompletedSession } from '../utils/gamification.js'

function sessionFields(body) {
  const status = body.status === 'skipped' ? 'skipped' : 'completed'
  return {
    sessionType: ['Pomodoro', 'Custom', 'Stopwatch'].includes(body.type || body.sessionType)
      ? (body.type || body.sessionType) : 'Pomodoro',
    mode: String(body.mode || 'pomodoro').slice(0, 30),
    plannedDuration: Math.max(0, Number(body.plannedDurationMs ?? body.plannedDuration) || 0),
    actualDuration: Math.max(0, Number(body.actualDurationMs ?? body.actualDuration) || 0),
    startTime: new Date(body.startedAt || body.startTime),
    endTime: new Date(body.endedAt || body.endTime),
    status,
    completed: status === 'completed',
  }
}

export const listSessions = asyncHandler(async (req, res) => {
  const { date, subject, type, start, end } = req.query
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(1000, Math.max(1, Number(req.query.limit) || 200))
  const filter = { user: req.user._id }
  if (type) filter.sessionType = type
  if (subject) {
    const subj = await resolveSubject(Subject, req.user._id, { subjectId: subject, subjectName: subject })
    filter.$or = [
      ...(subj ? [{ subject: subj._id }] : []),
      { subjectClientId: subject },
      { subjectName: subject },
    ]
  }
  if (date || start || end) {
    const from = date || start
    const to = date || end
    filter.endTime = {}
    if (from) filter.endTime.$gte = new Date(`${from}T00:00:00.000Z`)
    if (to) filter.endTime.$lte = new Date(`${to}T23:59:59.999Z`)
  }
  const total = await StudySession.countDocuments(filter)
  const sessions = await StudySession.find(filter)
    .sort({ endTime: -1 }).skip((page - 1) * limit).limit(limit)
  res.json({
    success: true, sessions: sessions.map(serializeSession),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  })
})

export const createSession = asyncHandler(async (req, res) => {
  const clientId = req.body.clientId || req.body.id || null
  if (clientId) {
    const existing = await StudySession.findOne({ user: req.user._id, clientId })
    if (existing) {
      return res.json({ success: true, added: false, session: serializeSession(existing) })
    }
  }
  const subject = await resolveSubject(Subject, req.user._id, {
    subjectId: req.body.subjectId, subjectName: req.body.subjectName || req.body.subject,
  })
  const fields = sessionFields(req.body)
  if (Number.isNaN(fields.startTime.getTime()) || Number.isNaN(fields.endTime.getTime())) {
    throw new HttpError(400, 'Valid startedAt and endedAt timestamps are required.')
  }
  const session = await StudySession.create({
    user: req.user._id,
    clientId,
    subject: subject?._id || null,
    subjectClientId: subject?.clientId || req.body.subjectId || null,
    subjectName: subject?.name || String(req.body.subjectName || req.body.subject || 'Other').slice(0, 40),
    ...fields,
  })
  const sync = await syncRewards(req.user)
  if (isCompletedSession(session)) {
    await createSessionCompletedNotification(req.user, session, sync.preferences)
  }
  res.status(201).json({
    success: true, added: true, session: serializeSession(session),
    gamification: gamificationSummary(sync),
    newlyUnlocked: sync.newlyUnlocked, levelUp: sync.levelUp,
  })
})

export const getSession = asyncHandler(async (req, res) => {
  const session = await findOwned(StudySession, req.params.id, req.user._id)
  if (!session) throw new HttpError(404, 'Session not found.')
  res.json({ success: true, session: serializeSession(session) })
})

export const updateSession = asyncHandler(async (req, res) => {
  const session = await findOwned(StudySession, req.params.id, req.user._id)
  if (!session) throw new HttpError(404, 'Session not found.')
  const subject = await resolveSubject(Subject, req.user._id, {
    subjectId: req.body.subjectId, subjectName: req.body.subjectName || req.body.subject,
  })
  Object.assign(session, sessionFields({ ...serializeSession(session), ...req.body }))
  if (subject) {
    session.subject = subject._id
    session.subjectClientId = subject.clientId || null
    session.subjectName = subject.name
  }
  await session.save()
  const sync = await syncRewards(req.user)
  res.json({
    success: true, session: serializeSession(session),
    gamification: gamificationSummary(sync),
    newlyUnlocked: sync.newlyUnlocked, levelUp: sync.levelUp,
  })
})

export const deleteSession = asyncHandler(async (req, res) => {
  const session = await findOwned(StudySession, req.params.id, req.user._id)
  if (!session) throw new HttpError(404, 'Session not found.')
  await session.deleteOne()
  res.json({ success: true, message: 'Session deleted.' })
})

export const clearSessions = asyncHandler(async (req, res) => {
  const result = await StudySession.deleteMany({ user: req.user._id })
  res.json({ success: true, deleted: result.deletedCount })
})
