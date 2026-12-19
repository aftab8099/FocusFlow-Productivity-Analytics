import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true, // HttpOnly JWT cookie travels with every request
  timeout: 15000,
})

export function apiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.message) return err.response.data.message
  if (err?.code === 'ECONNABORTED' || !err?.response) {
    return 'Cannot reach the FocusFlow server. Guest mode still works — check that the backend is running.'
  }
  return fallback
}

export default api
