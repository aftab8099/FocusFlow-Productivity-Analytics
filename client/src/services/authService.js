import api, { apiErrorMessage } from './api'

async function call(fn) {
  try {
    const { data } = await fn()
    return data
  } catch (err) {
    throw new Error(apiErrorMessage(err))
  }
}

export const registerUser = (payload) => call(() => api.post('/auth/register', payload))
export const loginUser = (payload) => call(() => api.post('/auth/login', payload))
export const logoutUser = () => call(() => api.post('/auth/logout'))
export const fetchMe = () => call(() => api.get('/auth/me', { timeout: 6000 }))
// Phase 7 contract: PUT /api/user/profile {name,email,avatar}
export const updateProfile = (payload) => call(() => api.put('/user/profile', payload))
// Phase 7 contract: PUT /api/user/change-password {currentPassword,newPassword}
export const changePassword = (payload) => call(() => api.put('/user/change-password', payload))
export const migrateLocalData = (payload) => call(() => api.post('/migrate', payload))
