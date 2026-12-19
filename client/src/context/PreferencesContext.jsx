import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import {
  getPreferences, savePreferences as savePreferencesApi,
  readGuestPreferences, readCachedPreferences, mergePreferences,
} from '@/services/gamificationService'
import { normalizePreferences } from '@/utils/preferences'

const PreferencesContext = createContext(null)
export const usePreferences = () => useContext(PreferencesContext)

/**
 * Preferences owner (Phase 7): guest = localStorage, logged in = API with a
 * local cache. Theme + accent are applied through AppContext (CSS variables)
 * as soon as preferences load or change, and restored after login/refresh.
 */
export function PreferencesProvider({ children }) {
  const { user, authLoading } = useAuth()
  const { setTheme, setAccent } = useApp()
  const [preferences, setPreferences] = useState(() => readGuestPreferences())
  const [preferencesLoading, setPreferencesLoading] = useState(true)
  const prefsRef = useRef(preferences)
  prefsRef.current = preferences

  const apply = useCallback((next) => {
    const normalized = normalizePreferences(next)
    setPreferences(normalized)
    setTheme(normalized.theme)
    setAccent(normalized.accentColor)
    return normalized
  }, [setTheme, setAccent])

  useEffect(() => {
    if (authLoading) return undefined
    let alive = true
    setPreferencesLoading(true)
    if (!user) {
      apply(readGuestPreferences())
      setPreferencesLoading(false)
      return undefined
    }
    // Show the cached copy instantly, then reconcile with the API.
    const cached = readCachedPreferences()
    if (cached) apply(cached)
    getPreferences()
      .then((fresh) => { if (alive) apply(fresh) })
      .catch(() => {
        // Backend down: keep cache (or guest prefs) so the UI still works.
        if (alive && !cached) apply(readGuestPreferences())
      })
      .finally(() => { if (alive) setPreferencesLoading(false) })
    return () => { alive = false }
  }, [user, authLoading, apply])

  /**
   * Optimistic save: applies theme/accent immediately, persists guest-local
   * or via API (+cache). Throws on API failure after local apply so callers
   * can report "saved locally, sync failed" honestly.
   */
  const savePreferences = useCallback(async (patch) => {
    const merged = mergePreferences(prefsRef.current, patch)
    apply(merged)
    const saved = await savePreferencesApi(patch, prefsRef.current)
    apply(saved)
    return saved
  }, [apply])

  return (
    <PreferencesContext.Provider value={{ preferences, preferencesLoading, savePreferences }}>
      {children}
    </PreferencesContext.Provider>
  )
}
