import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Bell, ChevronRight, Menu, Moon, Search, Sun, Settings, LifeBuoy, LogOut, CheckCheck, ArrowRight } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { usePreferences } from '@/context/PreferencesContext'
import { useGamification } from '@/hooks/useGamification'
import { Button } from '@/components/ui/primitives'
import { AvatarBadge, GuestBadge, notificationIcon } from '@/components/gamification/widgets'
import { formatDateTimeWithPrefs } from '@/utils/preferences'
import SearchDialog from './SearchDialog'
import { cn } from '@/utils/cn'

const titles = { '/': 'Overview', '/timer': 'Study Timer', '/goals': 'My Goals', '/analytics': 'Analytics', '/reports': 'Performance Reports', '/achievements': 'Achievements', '/notifications': 'Notifications', '/settings': 'Settings', '/help': 'Help & Support' }
const menuCls = 'z-[90] w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-1.5 shadow-lg'
const itemCls = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none hover:bg-muted focus:bg-muted'

export default function Topbar({ onOpenMobile }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { resolvedTheme, toggleTheme, toast } = useApp()
  const { user, logout } = useAuth()
  const { preferences, savePreferences } = usePreferences()
  const { notifications, unreadCount, markRead, markAllRead, guest } = useGamification()
  const [searchOpen, setSearchOpen] = useState(false)
  const title = titles[pathname] || 'Page not found'
  useEffect(() => {
    const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const handleToggleTheme = async () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark'
    toggleTheme()
    try { await savePreferences({ theme: next }) } catch { /* applied locally; sync retried on next save */ }
  }

  return (
    <header className="sticky top-0 z-[60] border-b border-border bg-background/85 backdrop-blur">
      <div className="flex h-16 items-center gap-2 px-4 sm:px-6 lg:px-8">
        <button onClick={onOpenMobile} aria-label="Open menu" className="rounded-lg p-2 text-muted-foreground hover:bg-muted md:hidden cursor-pointer"><Menu className="h-5 w-5" /></button>
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-bold tracking-tight">{title}</h1>
          <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
            <Link to="/" className="hover:text-foreground">FocusFlow</Link>
            <ChevronRight className="h-3 w-3" /><span className="font-medium text-foreground">{title}</span>
          </nav>
        </div>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <button onClick={() => setSearchOpen(true)} aria-label="Search"
            className="flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-muted cursor-pointer">
            <Search className="h-4 w-4" /><span className="hidden lg:inline">Search…</span>
            <kbd className="hidden rounded border border-border bg-muted px-1 text-[10px] lg:inline">⌘K</kbd>
          </button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} className="relative" data-testid="topbar-bell">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white" data-testid="unread-count">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={8} className={menuCls}>
                <div className="flex items-center justify-between px-3 py-2">
                  <p className="text-sm font-semibold">Notifications</p>
                  {guest ? <GuestBadge /> : unreadCount > 0 && (
                    <span className="text-[11px] font-medium text-muted-foreground">{unreadCount} unread</span>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    No notifications yet. Complete a session or set a reminder.
                  </p>
                ) : notifications.slice(0, 5).map((n) => {
                  const Icon = notificationIcon(n.type)
                  return (
                    <DropdownMenu.Item key={n.id} className={cn(itemCls, 'items-start')}
                      onSelect={() => { if (!n.read) markRead(n.id); navigate('/notifications') }}>
                      <span className={cn('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg', n.read ? 'bg-muted text-muted-foreground' : 'bg-accent text-primary')}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('flex items-center gap-1.5', !n.read && 'font-semibold')}>
                          <span className="truncate">{n.title}</span>
                          {!n.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" aria-label="Unread" />}
                        </span>
                        <span className="block truncate text-[13px] text-muted-foreground">{n.message}</span>
                        <span className="block text-[11px] text-muted-foreground">{formatDateTimeWithPrefs(n.createdAt, preferences)}</span>
                      </span>
                    </DropdownMenu.Item>
                  )
                })}
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                {unreadCount > 0 && (
                  <DropdownMenu.Item className={itemCls} onSelect={() => markAllRead()}>
                    <CheckCheck className="h-4 w-4" /> Mark all as read
                  </DropdownMenu.Item>
                )}
                <DropdownMenu.Item className={itemCls} onSelect={() => navigate('/notifications')}>
                  <ArrowRight className="h-4 w-4" /> View all notifications
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <Button variant="ghost" size="icon" onClick={handleToggleTheme} aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
            {resolvedTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button aria-label="User menu" className="cursor-pointer">
                <AvatarBadge avatar={preferences.avatar} name={user?.name} />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={8} className={cn(menuCls, 'w-60')}>
                <div className="px-3 py-2">
                  <p className="text-sm font-semibold">{user ? user.name : 'Guest'}</p>
                  <p className="truncate text-xs text-muted-foreground">{user ? user.email : 'Local mode · data in this browser'}</p>
                </div>
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                <DropdownMenu.Item className={itemCls} onSelect={() => navigate('/settings')}><Settings className="h-4 w-4" /> Profile & settings</DropdownMenu.Item>
                <DropdownMenu.Item className={itemCls} onSelect={() => navigate('/notifications')}><Bell className="h-4 w-4" /> Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}</DropdownMenu.Item>
                <DropdownMenu.Item className={itemCls} onSelect={() => navigate('/help')}><LifeBuoy className="h-4 w-4" /> Help & support</DropdownMenu.Item>
                {user
                  ? <DropdownMenu.Item className={itemCls} onSelect={async () => { await logout(); toast('Logged out. Guest data in this browser is untouched.') }}><LogOut className="h-4 w-4" /> Log out</DropdownMenu.Item>
                  : <DropdownMenu.Item className={itemCls} onSelect={() => navigate('/login')}><LogOut className="h-4 w-4" /> Log in / Create account</DropdownMenu.Item>}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  )
}
