import mongoose from 'mongoose'
import Reminder from '../models/Reminder.js'
import { HttpError, asyncHandler } from '../utils/serialize.js'
import { getOrCreatePreferences, serializeReminder } from '../utils/rewardSync.js'

async function findOwnedReminder(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null
  return Reminder.findOne({ _id: req.params.id, user: req.user._id })
}

async function reminderFields(req, existing = {}) {
  const body = req.body
  const prefs = await getOrCreatePreferences(req.user)
  const activeDays = body.activeDays ?? existing.activeDays ?? [0, 1, 2, 3, 4, 5, 6]
  return {
    title: String(body.title ?? existing.title).trim().slice(0, 120),
    message: String(body.message ?? existing.message ?? '').slice(0, 500),
    reminderType: body.reminderType ?? existing.reminderType ?? 'daily-study',
    reminderTime: body.reminderTime ?? existing.reminderTime,
    activeDays: [...new Set(activeDays.map(Number))].sort((a, b) => a - b),
    enabled: typeof body.enabled === 'boolean' ? body.enabled : (existing.enabled ?? true),
    timezone: body.timezone ?? existing.timezone ?? prefs.timezone ?? 'Asia/Kolkata',
  }
}

export const listReminders = asyncHandler(async (req, res) => {
  const reminders = await Reminder.find({ user: req.user._id }).sort({ createdAt: 1 })
  res.json({ success: true, reminders: reminders.map(serializeReminder) })
})

export const createReminder = asyncHandler(async (req, res) => {
  const reminder = await Reminder.create({ user: req.user._id, ...(await reminderFields(req)) })
  res.status(201).json({ success: true, reminder: serializeReminder(reminder) })
})

export const updateReminder = asyncHandler(async (req, res) => {
  const reminder = await findOwnedReminder(req)
  if (!reminder) throw new HttpError(404, 'Reminder not found.')
  Object.assign(reminder, await reminderFields(req, reminder.toObject()))
  // A changed schedule may legitimately fire again today.
  if (req.body.reminderTime || req.body.activeDays || req.body.timezone) {
    reminder.lastFiredDate = null
  }
  await reminder.save()
  res.json({ success: true, reminder: serializeReminder(reminder) })
})

export const deleteReminder = asyncHandler(async (req, res) => {
  const reminder = await findOwnedReminder(req)
  if (!reminder) throw new HttpError(404, 'Reminder not found.')
  await reminder.deleteOne()
  res.json({ success: true, message: 'Reminder deleted.' })
})
