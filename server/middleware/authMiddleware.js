import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { COOKIE_NAME } from '../utils/generateToken.js'
import { HttpError, asyncHandler } from '../utils/serialize.js'

export const protect = asyncHandler(async (req, res, next) => {
  let token = req.cookies?.[COOKIE_NAME]
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7)
  }
  if (!token) throw new HttpError(401, 'Not authorized — please log in.')
  let decoded
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    throw new HttpError(401, 'Session expired — please log in again.')
  }
  const user = await User.findById(decoded.id)
  if (!user) throw new HttpError(401, 'Account no longer exists.')
  req.user = user // ownership ALWAYS comes from the JWT, never from the request body
  next()
})
