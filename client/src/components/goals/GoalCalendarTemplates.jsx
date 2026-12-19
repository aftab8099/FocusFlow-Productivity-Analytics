import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2, LayoutTemplate } from 'lucide-react'
import { Button, Card, Input, Select } from '@/components/ui/primitives'
import { Modal, PriorityBadge } from '@/components/ui/Modal'
import { GoalStateBadge } from '@/components/goals/GoalComponents'
import { SectionTitle } from '@/components/dashboard/widgets'
import { GOAL_TEMPLATES, PRIORITIES } from '@/utils/goalUtils'
import { findSubjectByName } from '@/utils/subjectUtils'
import { localDateKey, parseDateKey, todayKey, formatDateKey, formatMinutes } from '@/utils/time'
import { cn } from '@/utils/cn'

export function GoalCalendar({ derivedGoals, tasks, selectedDate, onSelectDate, onAddGoal }) {
  const today = todayKey()
  const [cursor, setCursor] = useState(() => {
    const d = parseDateKey(selectedDate || today)
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1)
    const mondayOffset = (first.getDay() + 6) % 7
    const start = new Date(cursor.year, cursor.month, 1 - mondayOffset)
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
      return { key: localDateKey(d), day: d.getDate(), inMonth: d.getMonth() === cursor.month }
    })
  }, [cursor])

  const goalsByDate = useMemo(() => {
    const map = new Map()
    for (const g of derivedGoals) map.set(g.date, [...(map.get(g.date) || []), g])
    return map
  }, [derivedGoals])
  const tasksByDate = useMemo(() => {
    const map = new Map()
    for (const t of tasks) map.set(t.dueDate, [...(map.get(t.dueDate) || []), t])
    return map
  }, [tasks])

  const move = (delta) => setCursor(({ year, month }) => {
    const d = new Date(year, month + delta, 1)
    return { year: d.getFullYear(), month: d.getMonth() }
  })
  const monthLabel = new Date(cursor.year, cursor.month, 1)
    .toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  const dayGoals = goalsByDate.get(selectedDate) || []
  const dayTasks = tasksByDate.get(selectedDate) || []

  return (
    <Card className="p-5">
      <SectionTitle title="Goal Calendar" subtitle="Goals and tasks by date"
        action={(
          <div className="flex items-center gap-1">
            <button aria-label="Previous month" data-testid="calendar-prev" onClick={() => move(-1)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"><ChevronLeft className="h-5 w-5" /></button>
            <span className="min-w-32 text-center text-sm font-bold" data-testid="calendar-month">{monthLabel}</span>
            <button aria-label="Next month" data-testid="calendar-next" onClick={() => move(1)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"><ChevronRight className="h-5 w-5" /></button>
          </div>
        )} />
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="py-1">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map(({ key, day, inMonth }) => {
          const dayGoalList = goalsByDate.get(key) || []
          const dayTaskList = tasksByDate.get(key) || []
          const isToday = key === today
          const isSelected = key === selectedDate
          return (
            <button key={key} data-testid={`calendar-day-${key}`} onClick={() => onSelectDate(key)}
              aria-label={`${formatDateKey(key)}: ${dayGoalList.length} goals, ${dayTaskList.length} tasks`}
              aria-pressed={isSelected}
              className={cn('flex min-h-12 flex-col items-center rounded-lg border px-0.5 py-1.5 text-sm transition-colors cursor-pointer sm:min-h-14',
                isSelected ? 'border-primary bg-accent' : 'border-transparent hover:bg-muted',
                !inMonth && 'opacity-40')}>
              <span className={cn('grid h-6 w-6 place-items-center rounded-full text-[13px] font-semibold',
                isToday && 'bg-primary text-white')}>{day}</span>
              <span className="mt-1 flex flex-wrap justify-center gap-0.5">
                {dayGoalList.slice(0, 4).map((g) => (
                  <span key={g.id} title={`${g.title}: ${g.state}`}
                    className={cn('h-1.5 w-1.5 rounded-full',
                      g.state === 'Goal Achieved' ? 'bg-emerald-500'
                        : g.state === 'Overdue' ? 'bg-rose-500' : 'bg-primary')} />
                ))}
                {dayTaskList.slice(0, 3).map((t) => (
                  <span key={t.id} title={`Task: ${t.title}`}
                    className={cn('h-1.5 w-1.5 rounded-sm', t.status === 'Completed' ? 'bg-emerald-500' : 'bg-amber-500')} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Achieved</span>
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Pending goal</span>
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Overdue</span>
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-sm bg-amber-500" /> Task</span>
      </div>

      <div className="mt-4 border-t border-border/60 pt-4" data-testid="calendar-day-detail">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">{formatDateKey(selectedDate, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
          <Button size="sm" variant="outline" onClick={() => onAddGoal(selectedDate)}>
            <Plus /> Add goal this day
          </Button>
        </div>
        {dayGoals.length === 0 && dayTasks.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nothing planned this day yet.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {dayGoals.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2">
                <span className="min-w-0"><strong>{g.title}</strong>
                  <span className="text-muted-foreground"> · {g.subject?.name} · {formatMinutes(g.actualMinutes)} / {formatMinutes(g.targetMinutes)}</span>
                </span>
                <GoalStateBadge state={g.state} />
              </li>
            ))}
            {dayTasks.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2">
                <span className="min-w-0"><strong>{t.title}</strong>
                  <span className="text-muted-foreground"> · task · {t.status}</span>
                </span>
                <PriorityBadge priority={t.priority} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

export function GoalTemplates({ subjects, onCreate }) {
  const [template, setTemplate] = useState(null)
  const [rows, setRows] = useState([])
  const [date, setDate] = useState(todayKey())
  const [error, setError] = useState('')
  const activeSubjects = subjects.filter((s) => s.active)

  const openTemplate = (t) => {
    setTemplate(t)
    setDate(todayKey())
    setError('')
    setRows(t.items.map((item) => ({
      title: item.title,
      subjectId: findSubjectByName(activeSubjects, item.subjectName)?.id || activeSubjects[0]?.id || '',
      targetMinutes: String(item.targetMinutes),
      priority: item.priority,
    })))
  }

  const save = async () => {
    const cleaned = rows
      .map((r) => ({ ...r, title: r.title.trim(), targetMinutes: Number(r.targetMinutes) }))
      .filter((r) => r.title && r.subjectId && r.targetMinutes >= 5 && r.targetMinutes <= 1440)
    if (cleaned.length === 0) { setError('Keep at least one valid goal (title, subject, 5–1440 minutes).'); return }
    if (!date) { setError('Pick a date for these goals.'); return }
    await onCreate(cleaned.map((r) => ({ ...r, date, description: `From template: ${template.name}` })), template.name)
    setTemplate(null)
  }

  return (
    <Card className="p-5">
      <SectionTitle title="Goal Templates" subtitle="Start from a plan, customize it, then save" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {GOAL_TEMPLATES.map((t) => {
          const total = t.items.reduce((sum, i) => sum + i.targetMinutes, 0)
          return (
            <button key={t.id} data-testid={`template-${t.id}`} onClick={() => openTemplate(t)}
              className="rounded-xl border border-border p-4 text-left transition-colors hover:border-primary hover:bg-accent/50 cursor-pointer">
              <LayoutTemplate className="h-5 w-5 text-primary" />
              <span className="mt-2 block text-sm font-bold leading-snug">{t.name}</span>
              <span className="mt-0.5 block text-[13px] text-muted-foreground">{t.desc}</span>
              <span className="mt-2 block text-[13px] font-semibold text-primary">
                {t.items.length} goals · {formatMinutes(total)}
              </span>
            </button>
          )
        })}
      </div>

      <Modal open={Boolean(template)} onOpenChange={(open) => !open && setTemplate(null)} wide
        title={template ? `Customize: ${template.name}` : ''}
        description="Edit subjects, durations and priorities before saving. Nothing is created until you save.">
        {template && (
          <div className="mt-5 space-y-4">
            <label className="block max-w-xs text-sm font-medium">Goal date
              <Input className="mt-1.5" type="date" value={date} data-testid="template-date"
                onChange={(e) => setDate(e.target.value)} />
            </label>
            <div className="space-y-3">
              {rows.map((row, i) => (
                <div key={i} className="grid grid-cols-1 gap-2 rounded-xl border border-border p-3 sm:grid-cols-[1fr_170px_110px_120px_36px]" data-testid="template-row">
                  <Input value={row.title} aria-label="Goal title" maxLength={90}
                    onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, title: e.target.value } : r)))} />
                  <Select value={row.subjectId} aria-label="Subject"
                    onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, subjectId: e.target.value } : r)))}>
                    {activeSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select>
                  <Input type="number" min="5" max="1440" step="5" value={row.targetMinutes} aria-label="Target minutes"
                    onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, targetMinutes: e.target.value } : r)))} />
                  <Select value={row.priority} aria-label="Priority"
                    onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, priority: e.target.value } : r)))}>
                    {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                  </Select>
                  <button aria-label="Remove this goal" disabled={rows.length === 1}
                    onClick={() => setRows(rows.filter((_, j) => j !== i))}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-40 cursor-pointer">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <Button variant="outline" size="sm"
              onClick={() => setRows([...rows, { title: '', subjectId: activeSubjects[0]?.id || '', targetMinutes: '60', priority: 'Medium' }])}>
              <Plus /> Add another goal
            </Button>
            {error && <p className="text-[13px] font-medium text-rose-500" role="alert">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTemplate(null)}>Cancel</Button>
              <Button data-testid="template-save" onClick={save}>Save {rows.length} goal{rows.length === 1 ? '' : 's'}</Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  )
}
