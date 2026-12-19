import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { applyAccent } from '@/utils/preferences'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

const systemDark = () => {
  try { return matchMedia('(prefers-color-scheme: dark)').matches } catch { return false }
}

export function AppProvider({ children }) {
  // theme is the preference: 'light' | 'dark' | 'system'
  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem('focusflow-theme')
      return ['light', 'dark', 'system'].includes(stored) ? stored : 'system'
    } catch { return 'system' }
  })
  const [accent, setAccent] = useState(() => {
    try { return localStorage.getItem('focusflow-accent') || 'indigo' } catch { return 'indigo' }
  })
  const [systemIsDark, setSystemIsDark] = useState(systemDark)
  const [toasts, setToasts] = useState([])

  const resolvedTheme = theme === 'system' ? (systemIsDark ? 'dark' : 'light') : theme

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e) => setSystemIsDark(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark')
    applyAccent(accent, resolvedTheme)
    try {
      localStorage.setItem('focusflow-theme', theme)
      localStorage.setItem('focusflow-accent', accent)
    } catch { /* ignore */ }
  }, [theme, accent, resolvedTheme])

  const toast = useCallback((message) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400)
  }, [])

  return (
    <AppContext.Provider value={{
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
      accent,
      setAccent,
      toast,
    }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast-in flex items-start gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium shadow-lg">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  )
}
