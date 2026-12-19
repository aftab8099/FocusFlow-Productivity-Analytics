import { NavLink } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { LayoutDashboard, Timer, Target, BarChart3, FileBarChart, Trophy, Bell, Settings, LifeBuoy, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import Logo from './Logo'
import { Link } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { usePreferences } from '@/context/PreferencesContext'
import { useGamification } from '@/hooks/useGamification'
import { AvatarBadge } from '@/components/gamification/widgets'
import { cn } from '@/utils/cn'

export const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/timer', label: 'Study Timer', icon: Timer },
  { to: '/goals', label: 'My Goals', icon: Target },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/reports', label: 'Reports', icon: FileBarChart },
  { to: '/achievements', label: 'Achievements', icon: Trophy },
  { to: '/notifications', label: 'Notifications', icon: Bell },
]
const bottomItems = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help & Support', icon: LifeBuoy },
]

function NavItem({ item, collapsed, onNavigate, badge }) {
  const link = (
    <NavLink to={item.to} end={item.end} onClick={onNavigate} aria-label={item.label}
      className={({ isActive }) => cn(
        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        collapsed && 'justify-center px-0',
        isActive ? 'bg-accent text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      )}>
      <span className="relative shrink-0">
        <item.icon className="h-[18px] w-[18px]" />
        {badge > 0 && collapsed && <span className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-rose-500" />}
      </span>
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && badge > 0 && (
        <span className="ml-auto rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white" aria-label={`${badge} unread`}>
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </NavLink>
  )
  if (!collapsed) return link
  return (
    <Tooltip.Root delayDuration={200}>
      <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
      <Tooltip.Portal><Tooltip.Content side="right" className="z-[90] rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background shadow">{item.label}</Tooltip.Content></Tooltip.Portal>
    </Tooltip.Root>
  )
}

export default function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }) {
  const { user } = useAuth()
  const { preferences } = usePreferences()
  const { unreadCount } = useGamification()
  const content = (isMobile) => (
    <div className="flex h-full flex-col">
      <div className={cn('flex items-center justify-between gap-2 px-4 pt-5 pb-4', collapsed && !isMobile && 'justify-center px-2')}>
        <Logo collapsed={collapsed && !isMobile} />
        {isMobile
          ? <button onClick={onCloseMobile} aria-label="Close menu" className="rounded-lg p-2 text-muted-foreground hover:bg-muted cursor-pointer"><X className="h-5 w-5" /></button>
          : !collapsed && <button onClick={onToggle} aria-label="Collapse sidebar" className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"><PanelLeftClose className="h-[18px] w-[18px]" /></button>}
      </div>
      {!isMobile && collapsed && (
        <button onClick={onToggle} aria-label="Expand sidebar" className="mx-auto mb-2 rounded-lg p-2 text-muted-foreground hover:bg-muted cursor-pointer"><PanelLeftOpen className="h-[18px] w-[18px]" /></button>
      )}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main">
        {!(collapsed && !isMobile) && <p className="px-3 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Menu</p>}
        {navItems.map((i) => <NavItem key={i.to} item={i} collapsed={collapsed && !isMobile} onNavigate={isMobile ? onCloseMobile : undefined} badge={i.to === '/notifications' ? unreadCount : 0} />)}
      </nav>
      <div className="space-y-1 border-t border-border px-3 py-3">
        {bottomItems.map((i) => <NavItem key={i.to} item={i} collapsed={collapsed && !isMobile} onNavigate={isMobile ? onCloseMobile : undefined} />)}
        <div className={cn('flex items-center gap-3 rounded-lg px-3 py-2', collapsed && !isMobile && 'justify-center px-0')}>
          <AvatarBadge avatar={preferences.avatar} name={user?.name} className="h-8 w-8" iconClassName="h-4 w-4" />
          {!(collapsed && !isMobile) && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold">{user ? user.name : 'Guest'}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{user ? user.email : 'Local mode · this browser'}</span>
            </span>
          )}
        </div>
        {!user && !(collapsed && !isMobile) && (
          <Link to="/login" onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-muted">
            <LogIn className="h-[18px] w-[18px] shrink-0" /> Log in to sync
          </Link>
        )}
      </div>
    </div>
  )
  return (
    <Tooltip.Provider>
      <aside className={cn('sticky top-0 hidden h-screen shrink-0 border-r border-border bg-sidebar transition-[width] duration-300 md:block', collapsed ? 'w-[72px]' : 'w-64')}>
        {content(false)}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button aria-label="Close menu overlay" onClick={onCloseMobile} className="absolute inset-0 bg-black/45 cursor-pointer" />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85vw] bg-sidebar shadow-xl">{content(true)}</aside>
        </div>
      )}
    </Tooltip.Provider>
  )
}
