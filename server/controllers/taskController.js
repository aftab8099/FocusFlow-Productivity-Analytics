import Task from '../models/Task.js'
import Subject from '../models/Subject.js'
import { HttpError, asyncHandler, findOwned, resolveSubject, serializeTask } from '../utils/serialize.js'

export const listTasks = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id }
  if (req.query.status) filter.status = req.query.status
  if (req.query.subject) filter.subjectClientId = req.query.subject
  if (req.query.priority) filter.priority = req.query.priority
  if (req.query.dueDate) filter.dueDate = req.query.dueDate
  const sort = req.query.sort === 'priority'
    ? { priority: 1, dueDate: 1 }
    : req.query.sort === 'newest' ? { createdAt: -1 } : { dueDate: 1, createdAt: -1 }
  const tasks = await Task.find(filter).sort(sort)
  res.json({ success: true, tasks: tasks.map(serializeTask) })
})

async function taskFields(req, body) {
  const subject = await resolveSubject(Subject, req.user._id, { subjectId: body.subjectId })
  const status = ['Pending', 'In Progress', 'Completed'].includes(body.status) ? body.status : 'Pending'
  return {
    title: String(body.title).trim(),
    description: String(body.description || '').slice(0, 300),
    subject: subject?._id || null,
    subjectClientId: subject?.clientId || body.subjectId || 'subj-other',
    status,
    priority: ['Low', 'Medium', 'High'].includes(body.priority) ? body.priority : 'Medium',
    dueDate: body.dueDate,
    completedAt: status === 'Completed' ? (body.completedAt ? new Date(body.completedAt) : new Date()) : null,
  }
}

export const createTask = asyncHandler(async (req, res) => {
  const clientId = req.body.clientId || req.body.id || null
  if (clientId) {
    const existing = await Task.findOne({ user: req.user._id, clientId })
    if (existing) return res.json({ success: true, added: false, task: serializeTask(existing) })
  }
  const task = await Task.create({ user: req.user._id, clientId, ...(await taskFields(req, req.body)) })
  res.status(201).json({ success: true, added: true, task: serializeTask(task) })
})

export const updateTask = asyncHandler(async (req, res) => {
  const task = await findOwned(Task, req.params.id, req.user._id)
  if (!task) throw new HttpError(404, 'Task not found.')
  Object.assign(task, await taskFields(req, { ...serializeTask(task), ...req.body }))
  await task.save()
  res.json({ success: true, task: serializeTask(task) })
})

export const deleteTask = asyncHandler(async (req, res) => {
  const task = await findOwned(Task, req.params.id, req.user._id)
  if (!task) throw new HttpError(404, 'Task not found.')
  await task.deleteOne()
  res.json({ success: true, message: 'Task deleted.' })
})
