import { Target } from 'lucide-react'
import { cn } from '@/utils/cn'
export default function Logo({ collapsed = false }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-primary text-white shadow-sm">
        <Target className="h-5 w-5" strokeWidth={2.4} />
      </span>
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[15px] font-bold tracking-tight">FocusFlow</span>
          <span className="block text-[10.5px] leading-snug text-muted-foreground">Study Smarter. Stay Focused. Grow Better.</span>
        </span>
      )}
    </div>
  )
}
