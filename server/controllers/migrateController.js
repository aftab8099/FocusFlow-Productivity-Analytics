import Subject from '../models/Subject.js'
import Goal from '../models/Goal.js'
import Task from '../models/Task.js'
import StudySession from '../models/StudySession.js'
import { asyncHandler, canonicalName, normalizeName } from '../utils/serialize.js'
import { gamificationSummary, syncRewards } from '../utils/rewardSync.js'

const cap = (arr) => (Array.isArray(arr) ? arr.slice(0, 5000) : [])
const dateKey = (v, fallback) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : fallback)

/**
 * One-time localStorage -> MongoDB import. Idempotent by clientId, so
 * re-running imports nothing twice. Local data is never deleted here.
 */
export const migrate = asyncHandler(async (req, res) => {
  const userId = req.user._id
  const counts = {
    subjects: { imported: 0, skipped: 0 },
    goals: { imported: 0, skipped: 0 },
    tasks: { imported: 0, skipped: 0 },
    sessions: { imported: 0, skipped: 0 },
  }

  // Subjects first so goals/tasks/sessions can map to them.
  const subjectByLocalId = new Map()
  const existingSubjects = await Subject.find({ user: userId })
  for (const s of existingSubjects) if (s.clientId) subjectByLocalId.set(s.clientId, s)
  const byCanonical = new Map(existingSubjects.map((s) => [canonicalName(s.name), s]))

  for (const raw of cap(req.body.subjects)) {
    if (!raw?.name) { counts.subjects.skipped += 1; continue }
    const existing = (raw.id && subjectByLocalId.get(raw.id)) || byCanonical.get(canonicalName(raw.name))
    if (existing) {
      if (raw.id) subjectByLocalId.set(raw.id, existing)
      counts.subjects.skipped += 1
      continue
    }
    const created = await Subject.create({
      user: userId,
      clientId: raw.id || null,
      name: String(raw.name).slice(0, 40),
      nameNormalized: normalizeName(raw.name),
      icon: raw.icon || 'Target',
      color: raw.color || '#4f46e5',
      description: String(raw.description || '').slice(0, 160),
      active: raw.active !== false,
    })
    if (raw.id) subjectByLocalId.set(raw.id, created)
    byCanonical.set(canonicalName(created.name), created)
    counts.subjects.imported += 1
  }

  const resolveLocalSubject = (subjectId, subjectName) =>
    (subjectId && subjectByLocalId.get(subjectId)) ||
    (subjectName && byCanonical.get(canonicalName(subjectName))) || null

  for (const raw of cap(req.body.goals)) {
    if (!raw?.title || !raw?.id) { counts.goals.skipped += 1; continue }
    if (await Goal.exists({ user: userId, clientId: raw.id })) { counts.goals.skipped += 1; continue }
    const subject = resolveLocalSubject(raw.subjectId)
    await Goal.create({
      user: userId, clientId: raw.id, title: String(raw.title).slice(0, 90),
      subject: subject?._id || null,
      subjectClientId: subject?.clientId || raw.subjectId || 'subj-other',
      targetMinutes: Math.min(1440, Math.max(1, Math.round(Number(raw.targetMinutes) || 60))),
      date: dateKey(raw.date, new Date().toISOString().slice(0, 10)),
      priority: ['Low', 'Medium', 'High'].includes(raw.priority) ? raw.priority : 'Medium',
      description: String(raw.description || '').slice(0, 300),
      createdAt: raw.createdAt ? new Date(raw.createdAt) : undefined,
    })
    counts.goals.imported += 1
  }

  for (const raw of cap(req.body.tasks)) {
    if (!raw?.title || !raw?.id) { counts.tasks.skipped += 1; continue }
    if (await Task.exists({ user: userId, clientId: raw.id })) { counts.tasks.skipped += 1; continue }
    const subject = resolveLocalSubject(raw.subjectId)
    const status = ['Pending', 'In Progress', 'Completed'].includes(raw.status) ? raw.status : 'Pending'
    await Task.create({
      user: userId, clientId: raw.id, title: String(raw.title).slice(0, 90),
      description: String(raw.description || '').slice(0, 300),
      subject: subject?._id || null,
      subjectClientId: subject?.clientId || raw.subjectId || 'subj-other',
      status,
      priority: ['Low', 'Medium', 'High'].includes(raw.priority) ? raw.priority : 'Medium',
      dueDate: dateKey(raw.dueDate, new Date().toISOString().slice(0, 10)),
      completedAt: status === 'Completed' && raw.completedAt ? new Date(raw.completedAt) : null,
      createdAt: raw.createdAt ? new Date(raw.createdAt) : undefined,
    })
    counts.tasks.imported += 1
  }

  for (const raw of cap(req.body.sessions)) {
    if (!raw?.id || !raw?.endedAt) { counts.sessions.skipped += 1; continue }
    if (await StudySession.exists({ user: userId, clientId: raw.id })) { counts.sessions.skipped += 1; continue }
    const subject = resolveLocalSubject(raw.subjectId, raw.subjectName || raw.subject)
    const status = raw.status === 'skipped' ? 'skipped' : 'completed'
    await StudySession.create({
      user: userId, clientId: raw.id,
      subject: subject?._id || null,
      subjectClientId: subject?.clientId || raw.subjectId || null,
      subjectName: subject?.name || String(raw.subjectName || raw.subject || 'Other').slice(0, 40),
      sessionType: ['Pomodoro', 'Custom', 'Stopwatch'].includes(raw.type) ? raw.type : 'Pomodoro',
      mode: String(raw.mode || 'pomodoro').slice(0, 30),
      plannedDuration: Math.max(0, Number(raw.plannedDurationMs) || 0),
      actualDuration: Math.max(0, Number(raw.actualDurationMs) || 0),
      startTime: new Date(raw.startedAt || raw.endedAt),
      endTime: new Date(raw.endedAt),
      status, completed: status === 'completed',
      createdAt: raw.createdAt ? new Date(raw.createdAt) : undefined,
    })
    counts.sessions.imported += 1
  }

  const sync = await syncRewards(req.user)
  res.json({
    success: true, counts,
    gamification: gamificationSummary(sync),
    newlyUnlocked: sync.newlyUnlocked, levelUp: sync.levelUp,
  })
})
