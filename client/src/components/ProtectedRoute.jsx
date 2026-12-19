import { Navigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import Logo from '@/components/layout/Logo'

export function AuthLoadingScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <Logo />
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-border border-t-primary" aria-label="Loading" />
        <p className="text-sm text-muted-foreground">Loading your workspace…</p>
      </div>
    </div>
  )
}

/**
 * Guest mode is a first-class citizen (Phase 6 rule): the dashboard stays
 * usable without an account, so this guard is used for auth pages
 * (already logged in -> go home) and any future account-only route
 * (requireAuth -> go to /login). API routes are always protected server-side.
 */
export default function ProtectedRoute({ children, requireAuth = false }) {
  const { user, authLoading } = useAuth()
  if (authLoading) return <AuthLoadingScreen />
  if (requireAuth && !user) return <Navigate to="/login" replace />
  if (!requireAuth && user) return <Navigate to="/" replace />
  return children
}
