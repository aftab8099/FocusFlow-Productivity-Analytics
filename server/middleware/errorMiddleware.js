import { validationResult } from 'express-validator'

export function validate(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() })
  }
  next()
}

export function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` })
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'record'
    const message = field === 'email'
      ? 'An account with this email already exists.'
      : field === 'nameNormalized'
        ? 'A subject with this name already exists.'
        : 'This record already exists.'
    return res.status(409).json({ success: false, message })
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: Object.values(err.errors)[0]?.message || 'Validation failed.' })
  }
  const status = err.status || 500
  if (status >= 500) console.error('[focusflow] error:', err)
  res.status(status).json({ success: false, message: status >= 500 ? 'Server error. Please try again.' : err.message })
}
