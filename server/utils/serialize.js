import mongoose from 'mongoose'

export const normalizeName = (n) => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ')
const ALIASES = { 'english literature': 'english' }
export const canonicalName = (n) => ALIASES[normalizeName(n)] || normalizeName(n)

export const DEFAULT_SUBJECTS = [
  { clientId: 'subj-mathematics', name: 'Mathematics', icon: 'Sigma', color: '#4f46e5', description: 'Algebra, calculus and problem solving' },
  { clientId: 'subj-physics', name: 'Physics', icon: 'Atom', color: '#7c3aed', description: 'Mechanics, optics and modern physics' },
  { clientId: 'subj-chemistry', name: 'Chemistry', icon: 'FlaskConical', color: '#059669', description: 'Organic, inorganic and physical chemistry' },
  { clientId: 'subj-programming', name: 'Programming', icon: 'Code2', color: '#0891b2', description: 'Coding practice and computer science' },
  { clientId: 'subj-english', name: 'English', icon: 'BookOpen', color: '#db2777', description: 'Reading, writing and literature' },
  { clientId: 'subj-other', name: 'Other', icon: 'Target', color: '#6b7280', description: 'Everything else' },
]

export function publicUser(u) {
  return {
    id: String(u._id), name: u.name, email: u.email,
    avatar: u.avatar || 'default', createdAt: u.createdAt,
  }
}
export function serializeSubject(s) {
  return {
    id: s.clientId || String(s._id), _id: String(s._id), name: s.name, icon: s.icon,
    color: s.color, description: s.description || '', active: s.active !== false,
    createdAt: s.createdAt,
  }
}
export function serializeSession(s) {
  return {
    id: s.clientId || String(s._id), _id: String(s._id),
    subject: s.subjectName, subjectId: s.subjectClientId || null, subjectName: s.subjectName,
    type: s.sessionType, mode: s.mode,
    plannedDurationMs: s.plannedDuration, actualDurationMs: s.actualDuration,
    startedAt: new Date(s.startTime).toISOString(), endedAt: new Date(s.endTime).toISOString(),
    createdAt: s.createdAt, status: s.status,
  }
}
export function serializeGoal(g, progress = null) {
  return {
    id: g.clientId || String(g._id), _id: String(g._id), title: g.title,
    subjectId: g.subjectClientId || 'subj-other', targetMinutes: g.targetMinutes,
    date: g.date, priority: g.priority, description: g.description || '',
    status: 'active', createdAt: g.createdAt, ...(progress || {}),
  }
}
export function serializeTask(t) {
  return {
    id: t.clientId || String(t._id), _id: String(t._id), title: t.title,
    description: t.description || '', subjectId: t.subjectClientId || 'subj-other',
    dueDate: t.dueDate, priority: t.priority, status: t.status,
    createdAt: t.createdAt,
    completedAt: t.completedAt ? new Date(t.completedAt).toISOString() : null,
  }
}

/** Find a user-owned doc by clientId or ObjectId. Other users' docs -> null (404). */
export async function findOwned(Model, id, userId) {
  if (!id) return null
  const or = [{ clientId: String(id) }]
  if (mongoose.isValidObjectId(id)) or.push({ _id: id })
  return Model.findOne({ user: userId, $or: or })
}

export async function resolveSubject(Subject, userId, { subjectId, subjectName } = {}) {
  if (subjectId) {
    const byId = await findOwned(Subject, subjectId, userId)
    if (byId) return byId
  }
  if (subjectName) {
    const all = await Subject.find({ user: userId })
    return all.find((s) => canonicalName(s.name) === canonicalName(subjectName)) || null
  }
  return null
}

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
