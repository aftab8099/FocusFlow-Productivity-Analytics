import {
  ResponsiveContainer, ComposedChart, Bar, Line, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell, BarChart,
} from 'recharts'
import { TrendingDown, TrendingUp, Minus, BarChart3 } from 'lucide-react'
import { Card } from '@/components/ui/primitives'
import { cn } from '@/utils/cn'
import { formatMinutes } from '@/utils/time'
import { HEATMAP_THRESHOLDS } from '@/utils/analytics/calculateConsistency'
import { formatHour } from '@/utils/analytics/calculateProductiveHours'

export const chartTooltipStyle = {
  background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10,
  fontSize: 13, color: 'var(--foreground)', boxShadow: '0 8px 24px rgba(0,0,0,.12)',
}
const tick = { fontSize: 12, fill: 'var(--muted-foreground)' }

export function DeltaBadge({ changePct, suffix = 'vs previous period' }) {
  if (changePct == null) {
    return <span className="text-[13px] text-muted-foreground">— No previous data</span>
  }
  const rounded = Math.round(changePct)
  const Icon = rounded > 0 ? TrendingUp : rounded < 0 ? TrendingDown : Minus
  return (
    <span className={cn('inline-flex items-center gap-1 text-[13px] font-medium',
      rounded > 0 ? 'text-emerald-600 dark:text-emerald-400'
        : rounded < 0 ? 'text-rose-500' : 'text-muted-foreground')}>
      <Icon className="h-3.5 w-3.5" />
      {rounded > 0 ? '+' : ''}{rounded}% {suffix}
    </span>
  )
}

export function KpiCard({ label, value, detail, icon: Icon, testId, children }) {
  return (
    <Card className="p-5 transition-shadow hover:shadow-md" data-testid={testId}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p className="mt-1 text-[26px] font-bold leading-tight tracking-tight">{value}</p>
      {children}
      <div className="mt-1.5">{detail}</div>
    </Card>
  )
}

export function AnalyticsEmpty({ title, body, action }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
        <BarChart3 className="h-6 w-6" />
      </span>
      <h3 className="mt-4 font-bold">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
      {action}
    </div>
  )
}

/** Study activity: focused hours (bar/line/area) + goal target + previous period + sessions. */
export function StudyTrendChart({ data, chartType = 'bar', height = 300 }) {
  const mainProps = {
    dataKey: 'hours', name: 'Focused study', isAnimationActive: false,
  }
  return (
    <div className="w-full min-w-0" style={{ height }} data-testid="trend-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 4, left: -14, bottom: 0 }} barCategoryGap="30%">
          <defs>
            <linearGradient id="analyticsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis yAxisId="hours" tick={tick} axisLine={false} tickLine={false}
            tickFormatter={(v) => `${v}h`} />
          <YAxis yAxisId="sessions" orientation="right" tick={tick} axisLine={false} tickLine={false}
            allowDecimals={false} />
          <Tooltip
            contentStyle={chartTooltipStyle}
            cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel || ''}
            formatter={(value, name) => {
              if (name === 'Completed sessions') return [`${value}`, name]
              return [formatMinutes(value * 60), name]
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {chartType === 'bar' && <Bar yAxisId="hours" {...mainProps} fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={36} />}
          {chartType === 'line' && (
            <Line yAxisId="hours" {...mainProps} type="monotone" stroke="#4f46e5" strokeWidth={2.5}
              dot={{ r: 3, fill: '#4f46e5' }} />
          )}
          {chartType === 'area' && (
            <Area yAxisId="hours" {...mainProps} type="monotone" stroke="#4f46e5" strokeWidth={2.5}
              fill="url(#analyticsFill)" dot={{ r: 3, fill: '#4f46e5' }} />
          )}
          <Line yAxisId="hours" dataKey="targetHours" name="Goal target" type="monotone"
            stroke="#d97706" strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
          <Line yAxisId="hours" dataKey="prevHours" name="Previous period" type="monotone"
            stroke="#9ca3af" strokeWidth={1.8} strokeDasharray="2 4" dot={false} isAnimationActive={false} />
          <Line yAxisId="sessions" dataKey="sessions" name="Completed sessions" type="monotone"
            stroke="#059669" strokeWidth={2} dot={{ r: 2.5, fill: '#059669' }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export function SubjectDonut({ rows, onSelect, selectedId }) {
  const data = rows.filter((r) => r.minutes > 0)
  if (data.length === 0) return null
  return (
    <div className="w-full min-w-0" style={{ height: 240 }} data-testid="subject-donut">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip
            contentStyle={chartTooltipStyle}
            formatter={(value, name, item) => [
              `${formatMinutes(value)} · ${Math.round(item.payload.sharePct)}%`, name,
            ]}
          />
          <Pie data={data} dataKey="minutes" nameKey="name" innerRadius={62} outerRadius={92}
            paddingAngle={2} stroke="var(--card)" strokeWidth={2} isAnimationActive={false}
            onClick={(_, index) => onSelect?.(data[index].subjectId)} className="cursor-pointer">
            {data.map((r) => (
              <Cell key={r.subjectId} fill={r.color}
                opacity={!selectedId || selectedId === r.subjectId ? 1 : 0.35} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export function SubjectBars({ rows, onSelect, selectedId }) {
  const data = rows.filter((r) => r.minutes > 0)
  if (data.length === 0) return null
  return (
    <div className="w-full min-w-0" style={{ height: Math.max(140, data.length * 44) }} data-testid="subject-bars">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
          <XAxis type="number" tick={tick} axisLine={false} tickLine={false}
            tickFormatter={(v) => formatMinutes(v)} />
          <YAxis type="category" dataKey="name" tick={tick} axisLine={false} tickLine={false} width={96} />
          <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
            formatter={(value) => [formatMinutes(value), 'Focused study']} />
          <Bar dataKey="minutes" radius={[0, 6, 6, 0]} maxBarSize={22} isAnimationActive={false}
            onClick={(_, index) => onSelect?.(data[index].subjectId)} className="cursor-pointer">
            {data.map((r) => (
              <Cell key={r.subjectId} fill={r.color}
                opacity={!selectedId || selectedId === r.subjectId ? 1 : 0.35} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

const LEVEL_CLASSES = {
  none: 'bg-muted border border-dashed border-border',
  low: 'bg-indigo-200 dark:bg-indigo-900',
  medium: 'bg-indigo-400 dark:bg-primary',
  high: 'bg-primary',
}

export function HeatmapGrid({ cells }) {
  return (
    <div data-testid="heatmap">
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-muted-foreground">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-1.5">
        {cells.map((cell, i) => cell === null
          ? <span key={`blank-${i}`} aria-hidden="true" />
          : (
            <div
              key={cell.dateKey}
              data-testid="heatmap-cell"
              data-date={cell.dateKey}
              data-minutes={cell.minutes}
              data-level={cell.level}
              tabIndex={0}
              role="img"
              aria-label={`${cell.dateKey}: ${cell.isFuture ? 'future date' : `${formatMinutes(cell.minutes)} studied, ${cell.sessions} session${cell.sessions === 1 ? '' : 's'}`}`}
              title={cell.isFuture
                ? `${cell.dateKey} — future date`
                : `${cell.dateKey} — ${formatMinutes(cell.minutes)} studied · ${cell.sessions} session${cell.sessions === 1 ? '' : 's'}`}
              className={cn(
                'flex aspect-square min-h-9 items-center justify-center rounded-lg text-[12px] font-medium transition-transform hover:scale-105',
                cell.isFuture ? 'bg-muted/50 text-muted-foreground/50' : LEVEL_CLASSES[cell.level],
                cell.level === 'high' && !cell.isFuture && 'text-white dark:text-indigo-950',
                cell.level === 'medium' && !cell.isFuture && 'text-white',
                cell.isToday && 'ring-2 ring-primary ring-offset-1 ring-offset-card',
              )}
            >
              {cell.day}
            </div>
          ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px] text-muted-foreground">
        {HEATMAP_THRESHOLDS.map((t) => (
          <span key={t.id} className="inline-flex items-center gap-1.5">
            <span className={cn('h-3.5 w-3.5 rounded', LEVEL_CLASSES[t.id])} /> {t.label}
          </span>
        ))}
      </div>
    </div>
  )
}

export function HourChart({ byHour }) {
  const data = byHour.map((h) => ({ ...h, shortLabel: h.hour % 3 === 0 ? formatHour(h.hour) : '' }))
  return (
    <div className="w-full min-w-0" style={{ height: 220 }} data-testid="hour-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }} barCategoryGap="18%">
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="shortLabel" tick={tick} axisLine={false} tickLine={false} interval={0} />
          <YAxis tick={tick} axisLine={false} tickLine={false} tickFormatter={(v) => formatMinutes(v)} />
          <Tooltip
            contentStyle={chartTooltipStyle}
            cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.label || ''}
            formatter={(value, _name, item) => [
              `${formatMinutes(value)} · ${item.payload.sessions} session${item.payload.sessions === 1 ? '' : 's'}`,
              'Focused study',
            ]}
          />
          <Bar dataKey="minutes" name="Focused study" fill="#4f46e5" radius={[4, 4, 0, 0]}
            maxBarSize={26} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
