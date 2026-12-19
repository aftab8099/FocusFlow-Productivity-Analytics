import Subject from '../models/Subject.js'
import Goal from '../models/Goal.js'
import Task from '../models/Task.js'
import {
  HttpError, asyncHandler, findOwned, normalizeName, serializeSubject,
} from '../utils/serialize.js'

export const listSubjects = asyncHandler(async (req, res) => {
  const subjects = await Subject.find({ user: req.user._id }).sort({ createdAt: 1 })
  res.json({ success: true, subjects: subjects.map(serializeSubject) })
})

export const createSubject = asyncHandler(async (req, res) => {
  const name = req.body.name.trim()
  const duplicate = await Subject.findOne({ user: req.user._id, nameNormalized: normalizeName(name) })
  if (duplicate) throw new HttpError(409, `A subject named “${duplicate.name}” already exists.`)
  const subject = await Subject.create({
    user: req.user._id,
    clientId: req.body.clientId || req.body.id || null,
    name,
    nameNormalized: normalizeName(name),
    icon: req.body.icon || 'Target',
    color: req.body.color || '#4f46e5',
    description: req.body.description || '',
    active: req.body.active !== false,
  })
  res.status(201).json({ success: true, subject: serializeSubject(subject) })
})

export const updateSubject = asyncHandler(async (req, res) => {
  const subject = await findOwned(Subject, req.params.id, req.user._id)
  if (!subject) throw new HttpError(404, 'Subject not found.')
  if (typeof req.body.name === 'string' && req.body.name.trim()) {
    const name = req.body.name.trim()
    const duplicate = await Subject.findOne({
      user: req.user._id, nameNormalized: normalizeName(name), _id: { $ne: subject._id },
    })
    if (duplicate) throw new HttpError(409, `A subject named “${duplicate.name}” already exists.`)
    subject.name = name
    subject.nameNormalized = normalizeName(name)
  }
  for (const field of ['icon', 'color', 'description']) {
    if (typeof req.body[field] === 'string') subject[field] = req.body[field]
  }
  if (typeof req.body.active === 'boolean') subject.active = req.body.active
  await subject.save()
  res.json({ success: true, subject: serializeSubject(subject) })
})

/**
 * Safe deletion (same strategy as guest mode): goals/tasks referencing the
 * subject move to "Other" (recreated if needed); deleting "Other" while it
 * is referenced is blocked. Session history is never touched — sessions
 * keep their subjectName snapshot.
 */
export const deleteSubject = asyncHandler(async (req, res) => {
  const subject = await findOwned(Subject, req.params.id, req.user._id)
  if (!subject) throw new HttpError(404, 'Subject not found.')
  const [goalCount, taskCount] = await Promise.all([
    Goal.countDocuments({ user: req.user._id, subject: subject._id }),
    Task.countDocuments({ user: req.user._id, subject: subject._id }),
  ])
  const referencing = goalCount + taskCount
  const isOther = subject.clientId === 'subj-other' || normalizeName(subject.name) === 'other'
  if (isOther && referencing > 0) {
    throw new HttpError(400, '“Other” cannot be deleted while goals or tasks use it. Reassign them first, or deactivate it.')
  }
  let reassigned = 0
  if (referencing > 0) {
    let other = await Subject.findOne({ user: req.user._id, nameNormalized: 'other' })
    if (!other) {
      other = await Subject.create({
        user: req.user._id, clientId: 'subj-other', name: 'Other', nameNormalized: 'other',
        icon: 'Target', color: '#6b7280', description: 'Everything else', active: true,
      })
    }
    const patch = { subject: other._id, subjectClientId: other.clientId || 'subj-other' }
    const g = await Goal.updateMany({ user: req.user._id, subject: subject._id }, patch)
    const t = await Task.updateMany({ user: req.user._id, subject: subject._id }, patch)
    reassigned = g.modifiedCount + t.modifiedCount
  }
  await subject.deleteOne()
  const subjects = await Subject.find({ user: req.user._id }).sort({ createdAt: 1 })
  res.json({ success: true, reassigned, subjects: subjects.map(serializeSubject) })
})
