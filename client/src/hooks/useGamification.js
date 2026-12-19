import { useGamificationContext } from '@/context/GamificationContext'

/**
 * Gamification hook (Phase 7). State lives in GamificationProvider, which
 * listens to session/planner/auth/preference events and keeps the summary,
 * notifications and reminders in sync for both guest and logged-in modes.
 */
export function useGamification() {
  const ctx = useGamificationContext()
  if (!ctx) throw new Error('useGamification must be used inside GamificationProvider')
  return ctx
}
export default useGamification
