import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { HttpError, asyncHandler, publicUser } from '../utils/serialize.js'
import { getOrCreatePreferences, serializePreferences } from '../utils/rewardSync.js'

export const getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, user: publicUser(req.user) })
})

export const updateProfile = asyncHandler(async (req, res) => {
  if (typeof req.body.name === 'string' && req.body.name.trim()) {
    req.user.name = req.body.name.trim().slice(0, 80)
  }
  if (typeof req.body.email === 'string' && req.body.email.trim()) {
    const email = req.body.email.trim().toLowerCase()
    if (email !== req.user.email) {
      const taken = await User.findOne({ email, _id: { $ne: req.user._id } })
      if (taken) throw new HttpError(409, 'An account with this email already exists.')
      req.user.email = email
    }
  }
  if (typeof req.body.avatar === 'string' && req.body.avatar.trim()) {
    req.user.avatar = req.body.avatar.trim().slice(0, 60)
    const prefs = await getOrCreatePreferences(req.user)
    prefs.avatar = req.user.avatar
    await prefs.save()
  }
  await req.user.save()
  res.json({ success: true, user: publicUser(req.user) })
})

export const changePassword = asyncHandler(async (req, res) => {
  const currentPassword = req.body.currentPassword ?? req.body.current
  const newPassword = req.body.newPassword ?? req.body.new
  const user = await User.findById(req.user._id).select('+password')
  if (!user || !(await bcrypt.compare(String(currentPassword || ''), user.password))) {
    throw new HttpError(401, 'Current password is incorrect.')
  }
  user.password = await bcrypt.hash(String(newPassword), 10)
  await user.save()
  res.json({ success: true, message: 'Password updated.' })
})

export const getPreferences = asyncHandler(async (req, res) => {
  const prefs = await getOrCreatePreferences(req.user)
  res.json({ success: true, preferences: serializePreferences(prefs, req.user) })
})

export const updatePreferences = asyncHandler(async (req, res) => {
  const prefs = await getOrCreatePreferences(req.user)
  const body = req.body
  for (const field of ['timezone', 'theme', 'accentColor', 'dateFormat', 'clockFormat']) {
    if (body[field] !== undefined) prefs[field] = body[field]
  }
  if (body.dailyStudyTarget !== undefined) prefs.dailyStudyTarget = Math.round(Number(body.dailyStudyTarget))
  if (body.preferredSubjects !== undefined) {
    prefs.preferredSubjects = body.preferredSubjects.map((s) => String(s).slice(0, 60)).slice(0, 50)
  }
  if (body.timerPreferences && typeof body.timerPreferences === 'object') {
    for (const field of ['focus', 'shortBreak', 'longBreak', 'longBreakInterval']) {
      if (body.timerPreferences[field] !== undefined) {
        prefs.timerPreferences[field] = Math.round(Number(body.timerPreferences[field]))
      }
    }
  }
  if (body.notificationPreferences && typeof body.notificationPreferences === 'object') {
    for (const field of ['master', 'studyReminders', 'achievements', 'goals', 'weeklyReport', 'browserNotifications']) {
      if (typeof body.notificationPreferences[field] === 'boolean') {
        prefs.notificationPreferences[field] = body.notificationPreferences[field]
      }
    }
  }
  if (typeof body.avatar === 'string' && body.avatar.trim()) {
    prefs.avatar = body.avatar.trim().slice(0, 60)
    req.user.avatar = prefs.avatar
    await req.user.save()
  }
  await prefs.save()
  res.json({ success: true, preferences: serializePreferences(prefs, req.user) })
})
