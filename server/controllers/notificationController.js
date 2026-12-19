import mongoose from 'mongoose'
import Notification from '../models/Notification.js'
import { HttpError, asyncHandler } from '../utils/serialize.js'
import { serializeNotification, syncRewards } from '../utils/rewardSync.js'

const visible = (userId) => ({ user: userId, deletedAt: null })

async function findOwnedNotification(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null
  return Notification.findOne({ _id: req.params.id, ...visible(req.user._id) })
}

export const listNotifications = asyncHandler(async (req, res) => {
  await syncRewards(req.user) // surface due reminders / task / weekly notices
  const filter = visible(req.user._id)
  if (req.query.type) filter.type = req.query.type
  if (req.query.unread === 'true' || req.query.unread === '1') filter.read = false
  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(200),
    Notification.countDocuments({ ...visible(req.user._id), read: false }),
  ])
  res.json({ success: true, notifications: notifications.map(serializeNotification), unreadCount })
})

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await findOwnedNotification(req)
  if (!notification) throw new HttpError(404, 'Notification not found.')
  notification.read = true
  await notification.save()
  const unreadCount = await Notification.countDocuments({ ...visible(req.user._id), read: false })
  res.json({ success: true, notification: serializeNotification(notification), unreadCount })
})

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { ...visible(req.user._id), read: false }, { $set: { read: true } },
  )
  res.json({ success: true, updated: result.modifiedCount, unreadCount: 0 })
})

export const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await findOwnedNotification(req)
  if (!notification) throw new HttpError(404, 'Notification not found.')
  // Soft delete keeps the dedupeKey so sync never resurrects it.
  notification.deletedAt = new Date()
  await notification.save()
  const unreadCount = await Notification.countDocuments({ ...visible(req.user._id), read: false })
  res.json({ success: true, message: 'Notification deleted.', unreadCount })
})
