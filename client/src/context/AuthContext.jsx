import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { fetchMe, loginUser, logoutUser, registerUser } from '@/services/authService'
import { setCurrentUser } from '@/services/dataMode'
import { flushPendingSessions } from '@/services/sessionService'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

function syncProfile(user) {
  try {
    const raw = JSON.parse(localStorage.getItem('focusflow-profile') || '{}')
    localStorage.setItem('focusflow-profile', JSON.stringify({
      ...raw, name: user.name, email: user.email,
    }))
  } catch { /* ignore */ }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  const applyUser = useCallback((next) => {
    setUser(next)
    setCurrentUser(next)
    if (next) {
      syncProfile(next)
      flushPendingSessions().catch(() => {})
    }
  }, [])

  useEffect(() => {
    let alive = true
    fetchMe()
      .then(({ user: me }) => { if (alive) applyUser(me) })
      .catch(() => { if (alive) applyUser(null) }) // backend down or no session -> guest mode
      .finally(() => { if (alive) setAuthLoading(false) })
    return () => { alive = false }
  }, [applyUser])

  const login = useCallback(async (email, password) => {
    const { user: loggedIn } = await loginUser({ email, password })
    applyUser(loggedIn)
    return loggedIn
  }, [applyUser])

  const register = useCallback(async (name, email, password, confirmPassword) => {
    const { user: created } = await registerUser({ name, email, password, confirmPassword })
    applyUser(created)
    return created
  }, [applyUser])

  const logout = useCallback(async () => {
    try { await logoutUser() } catch { /* cookie may already be gone */ }
    applyUser(null)
  }, [applyUser])

  const updateUser = useCallback((next) => applyUser(next), [applyUser])

  return (
    <AuthContext.Provider value={{ user, authLoading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}
