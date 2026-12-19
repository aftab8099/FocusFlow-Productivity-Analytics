import { Sigma, Atom, Code2, BookOpen, FlaskConical, Network, Target, CheckCircle2, AlertCircle, TrendingUp, TrendingDown } from 'lucide-react'
import { Card, Progress, Badge } from '@/components/ui/primitives'
import { cn, formatHours } from '@/utils/cn'

export const subjectIcons = { Sigma, Atom, Code2, BookOpen, FlaskConical, Network, Target }

export function StatCard({ label, value, detail, icon: Icon, trend, children }) {
  return (
    <Card className="p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"><Icon className="h-[18px] w-[18px]" /></span>
      </div>
      <p className="mt-1 text-[28px] font-bold leading-tight tracking-tight">{value}</p>
      {children}
      <p className={cn('mt-1.5 flex items-center gap-1 text-[13px]', trend === 'down' ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400')}>
        {trend === 'down' ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}{detail}
      </p>
    </Card>
  )
}

export function GoalRow({ goal }) {
  const Icon = subjectIcons[goal.icon] || Target
  const pct = Math.min(100, Math.round((goal.completed / goal.target) * 100))
  return (
    <div className="flex items-center gap-3.5 py-3.5 first:pt-1 last:pb-1">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${goal.color}1a`, color: goal.color }}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-semibold">{goal.subject}</p>
          <p className="shrink-0 text-[13px] text-muted-foreground">{formatHours(goal.completed)} / {formatHours(goal.target)} · <span className="font-semibold text-foreground">{pct}%</span></p>
        </div>
        <Progress value={pct} color={goal.color} className="mt-2" />
      </div>
    </div>
  )
}

export function SessionsTable({ sessions }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead><tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
          {['Subject', 'Date', 'Duration', 'Session Type', 'Status'].map((h) => <th key={h} className="px-2 py-2.5 font-semibold first:pl-0 last:pr-0">{h}</th>)}
        </tr></thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={s.id} className="border-b border-border/60 last:border-0 hover:bg-muted/50">
              <td className="px-2 py-3 pl-0 font-medium">{s.subject}</td>
              <td className="px-2 py-3 text-muted-foreground">{s.date}</td>
              <td className="px-2 py-3">{s.duration}</td>
              <td className="px-2 py-3"><Badge className="bg-muted text-muted-foreground">{s.type}</Badge></td>
              <td className="px-2 py-3 pr-0">
                <span className={cn('inline-flex items-center gap-1 text-[13px] font-medium', s.status === 'Completed' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400')}>
                  {s.status === 'Completed' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}{s.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function SectionTitle({ title, subtitle, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-[15px] font-bold tracking-tight">{title}</h2>{subtitle && <p className="mt-0.5 text-[13px] text-muted-foreground">{subtitle}</p>}</div>
      {action}
    </div>
  )
}
