import jwt from 'jsonwebtoken'

export const COOKIE_NAME = 'focusflow_token'
const MAX_AGE = 30 * 24 * 60 * 60 * 1000

export function signToken(userId) {
  return jwt.sign({ id: String(userId) }, process.env.JWT_SECRET, { expiresIn: '30d' })
}

export function setAuthCookie(res, userId) {
  const prod = process.env.NODE_ENV === 'production'
  res.cookie(COOKIE_NAME, signToken(userId), {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    maxAge: MAX_AGE,
    path: '/',
  })
}

export function clearAuthCookie(res) {
  const prod = process.env.NODE_ENV === 'production'
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: prod, sameSite: prod ? 'none' : 'lax', path: '/' })
}
