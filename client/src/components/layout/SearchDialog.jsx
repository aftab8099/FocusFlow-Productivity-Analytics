import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { Search, CornerDownLeft } from 'lucide-react'
import { Badge, Input } from '@/components/ui/primitives'

const searchIndex = [
  { label: 'Overview dashboard', path: '/', type: 'Page' },
  { label: 'Study Timer', path: '/timer', type: 'Page' },
  { label: 'My Goals', path: '/goals', type: 'Page' },
  { label: 'Analytics', path: '/analytics', type: 'Page' },
  { label: 'Weekly Reports', path: '/reports', type: 'Page' },
  { label: 'Achievements', path: '/achievements', type: 'Page' },
  { label: 'Notifications & Reminders', path: '/notifications', type: 'Page' },
  { label: 'Settings', path: '/settings', type: 'Page' },
  { label: 'Help & Support', path: '/help', type: 'Page' },
  { label: 'Daily goals and subjects', path: '/goals', type: 'Goals' },
  { label: 'Study tasks', path: '/goals', type: 'Tasks' },
  { label: 'Saved sessions', path: '/timer', type: 'Sessions' },
]

export default function SearchDialog({ open, onOpenChange }) {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (q ? searchIndex.filter((i) => i.label.toLowerCase().includes(q) || i.type.toLowerCase().includes(q)) : searchIndex).slice(0, 8)
  }, [query])
  useEffect(() => { if (!open) setQuery('') }, [open ])
  const go = (path) => { onOpenChange(false); navigate(path) }
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/45" />
        <Dialog.Content className="fixed left-1/2 top-[12%] z-[81] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 rounded-2xl border border-border bg-card p-4 shadow-xl">
          <Dialog.Title className="sr-only">Search FocusFlow</Dialog.Title>
          <Dialog.Description className="sr-only">Search pages, goals and sessions</Dialog.Description>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pages, goals, sessions…" className="pl-9"
              onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) go(results[0].path) }} />
          </div>
          <div className="mt-3 max-h-72 overflow-y-auto">
            {results.length === 0
              ? <p className="px-2 py-6 text-center text-sm text-muted-foreground">No results for “{query}”. Try “timer” or “goals”.</p>
              : results.map((r, i) => (
                <button key={`${r.label}-${i}`} onClick={() => go(r.path)} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted cursor-pointer">
                  <span className="truncate font-medium">{r.label}</span>
                  <span className="flex shrink-0 items-center gap-2"><Badge>{r.type}</Badge><CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground" /></span>
                </button>
              ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
