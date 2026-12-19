import { cva } from 'class-variance-authority'
import { cn } from '@/utils/cn'

// shadcn/ui-style primitives (same conventions: cva variants + cn merge)
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 cursor-pointer',
  { variants: { variant: {
      default: 'bg-primary text-white shadow-sm hover:opacity-90',
      secondary: 'bg-muted text-foreground hover:bg-accent',
      outline: 'border border-border bg-card hover:bg-muted',
      ghost: 'hover:bg-muted text-muted-foreground hover:text-foreground',
    }, size: { default: 'h-9 px-4', sm: 'h-8 px-3 text-[13px]', icon: 'h-9 w-9' } },
    defaultVariants: { variant: 'default', size: 'default' } }
)
export function Button({ className, variant, size, ...props }) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
export function Card({ className, ...props }) {
  return <div className={cn('rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]', className)} {...props} />
}
export function Badge({ className, ...props }) {
  return <span className={cn('inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-primary', className)} {...props} />
}
export function Progress({ value, color = 'var(--primary)', className }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, value)}%`, background: color }} />
    </div>
  )
}
export function Input({ className, ...props }) {
  return <input className={cn('h-9 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary', className)} {...props} />
}
export function Select({ className, ...props }) {
  return <select className={cn('h-9 rounded-lg border border-border bg-card px-2.5 text-sm outline-none focus:border-primary cursor-pointer', className)} {...props} />
}
export function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer', checked ? 'bg-primary' : 'bg-muted border border-border')}>
      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}
export function DemoBadge() { return <Badge title="Phase 1 sample data — not real user data">Demo data</Badge> }
