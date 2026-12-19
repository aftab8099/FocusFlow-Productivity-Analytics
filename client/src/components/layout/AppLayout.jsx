import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import MigrationPrompt from '@/components/MigrationPrompt'
import { useAuth } from '@/context/AuthContext'

export default function AppLayout() {
  const { user } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setMobileOpen(false); window.scrollTo(0, 0) }, [pathname])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setMobileOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className="flex min-h-screen w-full">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <MigrationPrompt />
          <Outlet />
        </main>
        <footer className="border-t border-border px-6 py-4 text-center text-xs text-muted-foreground">
          FocusFlow · Study Smarter. Stay Focused. Grow Better. · {user ? 'Your study data syncs to your account.' : 'Guest mode — data is saved in this browser. Log in to sync.'}
        </footer>
      </div>
    </div>
  )
}
