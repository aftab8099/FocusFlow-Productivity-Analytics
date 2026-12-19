import { useState } from 'react'
import {
  Target, Clock, Hourglass, PieChart, Pencil, Trash2, Copy, Eye,
  CheckCircle2, AlertTriangle, CircleDashed, Loader,
} from 'lucide-react'
import { Button, Card, Input, Select, Badge, Progress } from '@/components/ui/primitives'
import { Modal, PriorityBadge } from '@/components/ui/Modal'
import { SubjectIcon } from '@/components/subjects/SubjectIcon'
import { SubjectSelector } from '@/components/subjects/SubjectComponents'
import { PRIORITIES } from '@/utils/goalUtils'
import { formatMinutes, formatDateKey, todayKey } from '@/utils/time'
import { cn } from '@/utils/cn'

export function GoalStatistics({ stats }) {
  const cards = [
    { label: 'Total Daily Target', value: formatMinutes(stats.targetMinutes), detail: `${stats.goalCount} goal${stats.goalCount === 1 ? '' : 's'} planned today`, icon: Target, testId: 'stat-target' },
    { label: 'Completed Study Time', value: formatMinutes(stats.completedMinutes), detail: 'Actual focused time today', icon: Clock, testId: 'stat-completed' },
    { label: 'Remaining Study Time', value: formatMinutes(stats.remainingMinutes), detail: stats.remainingMinutes === 0 && stats.targetMinutes > 0 ? 'Target reached — great work' : 'To reach today’s target', icon: Hourglass, testId: 'stat-remaining' },
    { label: 'Goal Completion', value: `${Math.round(stats.completionPct)}%`, detail: 'Of today’s total target', icon: PieChart, testId: 'stat-completion', progress: stats.completionPct },
  ]
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {cards.map(({ label, value, detail, icon: Icon, testId, progress }) => (
        <Card key={label} className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-primary">
              <Icon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold tracking-tight" data-testid={testId}>{value}</p>
          {progress !== undefined && <Progress value={progress} className="mt-2" />}
          <p className="mt-1 text-[13px] text-muted-foreground">{detail}</p>
        </Card>
      ))}
    </div>
  )
}

const STATE_STYLES = {
  'Goal Achieved': { icon: CheckCircle2, cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  'In Progress': { icon: Loader, cls: 'bg-primary/10 text-primary' },
  'Not Started': { icon: CircleDashed, cls: 'bg-muted text-muted-foreground' },
  Overdue: { icon: AlertTriangle, cls: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
}

export function GoalStateBadge({ state }) {
  const { icon: Icon, cls } = STATE_STYLES[state] || STATE_STYLES['Not Started']
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', cls)}>
      <Icon className="h-3.5 w-3.5" />{state}
    </span>
  )
}

export function GoalCard({ goal, onEdit, onDelete, onDuplicate, onView }) {
  const subject = goal.subject
  const color = subject?.color || '#4f46e5'
  return (
    <Card className="flex flex-col p-5 transition-shadow hover:shadow-md" data-testid="goal-card">
      <div className="flex items-start justify-between gap-3">
        <SubjectIcon subject={subject} />
        <div className="flex items-center gap-0.5">
          <button aria-label={`View ${goal.title}`} onClick={() => onView(goal)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"><Eye className="h-4 w-4" /></button>
          <button aria-label={`Duplicate ${goal.title}`} onClick={() => onDuplicate(goal)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"><Copy className="h-4 w-4" /></button>
          <button aria-label={`Edit ${goal.title}`} onClick={() => onEdit(goal)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"><Pencil className="h-4 w-4" /></button>
          <button aria-label={`Delete ${goal.title}`} onClick={() => onDelete(goal)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
      <h3 className="mt-3 font-bold leading-snug">{goal.title}</h3>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        {subject?.name || 'Unknown subject'} · {formatDateKey(goal.date, { weekday: 'short', day: 'numeric', month: 'short' })}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <GoalStateBadge state={goal.state} />
        <PriorityBadge priority={goal.priority} />
      </div>
      <div className="mt-4">
        <div className="flex items-baseline justify-between text-[13px]">
          <span className="text-muted-foreground">
            <strong className="text-foreground" data-testid="goal-actual">{formatMinutes(goal.actualMinutes)}</strong>
            {' '}of {formatMinutes(goal.targetMinutes)}
          </span>
          <span className="font-bold" style={{ color }} data-testid="goal-progress">{goal.progress.toFixed(goal.progress % 1 ? 2 : 0)}%</span>
        </div>
        <Progress value={goal.progress} color={color} className="mt-2" />
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          {goal.achieved
            ? 'Target achieved from real focus sessions 🎉'
            : `${formatMinutes(goal.remainingMinutes)} remaining — progress updates automatically from timer sessions`}
        </p>
      </div>
      <Button
        variant="outline" size="sm" className="mt-4 w-full" disabled={!goal.achieved}
        title={goal.achieved ? 'Achieved through completed focus sessions' : 'Goals complete only when the target is actually studied — finish focus sessions to achieve this goal'}
        data-testid="goal-manual-complete"
      >
        {goal.achieved ? <><CheckCircle2 /> Goal achieved</> : 'Complete by studying'}
      </Button>
    </Card>
  )
}

export function GoalForm({ open, onOpenChange, initial, subjects, defaultDate, onSave, onAddSubject }) {
  const editing = Boolean(initial?.id)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const formKey = open ? (initial?.id || `new-${defaultDate || ''}`) : 'closed'
  const [lastKey, setLastKey] = useState('closed')
  if (formKey !== lastKey) {
    setLastKey(formKey)
    setError('')
    setForm(open ? {
      title: initial?.title || '',
      subjectId: initial?.subjectId || subjects.find((s) => s.active)?.id || subjects[0]?.id || '',
      targetMinutes: String(initial?.targetMinutes || 60),
      date: initial?.date || defaultDate || todayKey(),
      priority: initial?.priority || 'Medium',
      description: initial?.description || '',
    } : null)
  }
  if (!form) return null

  const submit = async (e) => {
    e.preventDefault()
    const title = form.title.trim()
    const targetMinutes = Number(form.targetMinutes)
    if (!title) { setError('Give the goal a title.'); return }
    if (!form.subjectId) { setError('Choose a subject (add one first if the list is empty).'); return }
    if (!Number.isInteger(targetMinutes) || targetMinutes < 5 || targetMinutes > 1440) {
      setError('Target must be between 5 and 1440 minutes.'); return
    }
    if (!form.date) { setError('Pick a goal date.'); return }
    setBusy(true)
    try {
      await onSave({ ...initial, ...form, title, targetMinutes })
      onOpenChange(false)
    } catch (err) {
      setError(err.message || 'Could not save the goal.')
    } finally {
      setBusy(false)
    }
  }

  const selectable = subjects.filter((s) => s.active || s.id === form.subjectId)
  return (
    <Modal open={open} onOpenChange={onOpenChange}
      title={editing ? 'Edit goal' : 'Add a study goal'}
      description="Progress is calculated automatically from completed focus sessions for this subject and date.">
      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block text-sm font-medium">Goal title
          <Input className="mt-1.5" value={form.title} maxLength={90} autoFocus data-testid="goal-title"
            onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Mathematics practice" />
        </label>
        <div>
          <SubjectSelector subjects={selectable} value={form.subjectId} testId="goal-subject"
            onChange={(subjectId) => setForm({ ...form, subjectId })} />
          {onAddSubject && (
            <button type="button" onClick={onAddSubject}
              className="mt-1.5 text-[13px] font-semibold text-primary hover:underline cursor-pointer">
              + Add a new subject
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium">Target (minutes)
            <Input className="mt-1.5" type="number" min="5" max="1440" step="5" data-testid="goal-target"
              value={form.targetMinutes} onChange={(e) => setForm({ ...form, targetMinutes: e.target.value })} />
          </label>
          <label className="block text-sm font-medium">Goal date
            <Input className="mt-1.5" type="date" data-testid="goal-date"
              value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {[30, 60, 90, 120, 180].map((m) => (
            <button key={m} type="button" onClick={() => setForm({ ...form, targetMinutes: String(m) })}
              className={cn('rounded-lg border px-3 py-1.5 text-[13px] font-medium cursor-pointer',
                Number(form.targetMinutes) === m ? 'border-primary bg-accent text-primary' : 'border-border text-muted-foreground hover:bg-muted')}>
              {formatMinutes(m)}
            </button>
          ))}
        </div>
        <label className="block text-sm font-medium">Priority
          <Select className="mt-1.5 w-full" value={form.priority} data-testid="goal-priority"
            onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </Select>
        </label>
        <label className="block text-sm font-medium">Description (optional)
          <Input className="mt-1.5" value={form.description} maxLength={300}
            onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Chapters, topics, notes…" />
        </label>
        {error && <p className="text-[13px] font-medium text-rose-500" role="alert" data-testid="goal-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={busy} data-testid="goal-save">{editing ? 'Save changes' : 'Add goal'}</Button>
        </div>
      </form>
    </Modal>
  )
}

export function GoalDetails({ goal, onClose, onEdit }) {
  if (!goal) return null
  return (
    <Modal open={Boolean(goal)} onOpenChange={(open) => !open && onClose()} title={goal.title}
      description={`${goal.subject?.name || 'Unknown subject'} · ${formatDateKey(goal.date)}`}>
      <div className="mt-5 space-y-3 text-sm">
        <div className="flex flex-wrap gap-1.5">
          <GoalStateBadge state={goal.state} />
          <PriorityBadge priority={goal.priority} />
          <Badge className="bg-muted text-muted-foreground">Created {formatDateKey(goal.createdAt.slice(0, 10))}</Badge>
        </div>
        {goal.description && <p className="text-muted-foreground">{goal.description}</p>}
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[['Target', formatMinutes(goal.targetMinutes)], ['Actual', formatMinutes(goal.actualMinutes)], ['Remaining', formatMinutes(goal.remainingMinutes)]].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-muted px-1 py-2.5">
              <dt className="text-[11px] text-muted-foreground">{k}</dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        <Progress value={goal.progress} color={goal.subject?.color} />
        <p className="text-[13px] text-muted-foreground">
          {goal.progress.toFixed(2)}% — calculated from completed focus sessions for{' '}
          {goal.subject?.name} on {formatDateKey(goal.date)}. Breaks, skipped and unsaved
          stopwatch time never count.
        </p>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={() => onEdit(goal)}>Edit goal</Button>
        </div>
      </div>
    </Modal>
  )
}

export function GoalFilters({ filters, setFilters, subjects }) {
  const set = (patch) => setFilters({ ...filters, ...patch })
  const hasFilters = filters.search || filters.subjectId !== 'all' || filters.priority !== 'all' || filters.date || filters.status !== 'all'
  return (
    <Card className="p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <label className="block text-sm font-medium xl:col-span-2">Search goals
          <Input className="mt-1.5" value={filters.search} placeholder="Search by title…" data-testid="goal-search"
            onChange={(e) => set({ search: e.target.value })} />
        </label>
        <SubjectSelector subjects={subjects} value={filters.subjectId} includeAll testId="goal-filter-subject"
          onChange={(subjectId) => set({ subjectId })} />
        <label className="block text-sm font-medium">Priority
          <Select className="mt-1.5 w-full" value={filters.priority} data-testid="goal-filter-priority"
            onChange={(e) => set({ priority: e.target.value })}>
            <option value="all">All priorities</option>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </Select>
        </label>
        <label className="block text-sm font-medium">Date
          <Input className="mt-1.5" type="date" value={filters.date} data-testid="goal-filter-date"
            onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label className="block text-sm font-medium">Status
          <Select className="mt-1.5 w-full" value={filters.status} data-testid="goal-filter-status"
            onChange={(e) => set({ status: e.target.value })}>
            <option value="all">All statuses</option>
            {Object.keys(STATE_STYLES).map((s) => <option key={s}>{s}</option>)}
          </Select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-medium">Sort by
          <Select value={filters.sort} data-testid="goal-sort" onChange={(e) => set({ sort: e.target.value })}>
            <option value="newest">Newest first</option>
            <option value="progress">Highest progress</option>
            <option value="target">Target duration</option>
          </Select>
        </label>
        {hasFilters && (
          <Button variant="outline" size="sm" data-testid="goal-clear-filters"
            onClick={() => setFilters({ search: '', subjectId: 'all', priority: 'all', date: '', status: 'all', sort: filters.sort })}>
            Clear filters
          </Button>
        )}
      </div>
    </Card>
  )
}
