import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import Subject from '../models/Subject.js'
import { setAuthCookie, clearAuthCookie } from '../utils/generateToken.js'
import { DEFAULT_SUBJECTS, HttpError, asyncHandler, normalizeName, publicUser } from '../utils/serialize.js'

async function seedSubjects(userId) {
  await Subject.insertMany(DEFAULT_SUBJECTS.map((d) => ({
    user: userId, ...d, nameNormalized: normalizeName(d.name), active: true,
  })), { ordered: false }).catch(() => {})
}

export const register = asyncHandler(async (req, res) => {
  const name = req.body.name.trim()
  const email = req.body.email.trim().toLowerCase()
  const existing = await User.findOne({ email })
  if (existing) throw new HttpError(409, 'An account with this email already exists.')
  const password = await bcrypt.hash(req.body.password, 10)
  const user = await User.create({ name, email, password })
  await seedSubjects(user._id)
  setAuthCookie(res, user._id)
  res.status(201).json({ success: true, user: publicUser(user) })
})

export const login = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase()
  const user = await User.findOne({ email }).select('+password')
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    throw new HttpError(401, 'Invalid email or password.')
  }
  setAuthCookie(res, user._id)
  res.json({ success: true, user: publicUser(user) })
})

export const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res)
  res.json({ success: true, message: 'Logged out.' })
})

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: publicUser(req.user) })
})
