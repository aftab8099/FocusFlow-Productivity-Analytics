import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, CheckCircle2, RotateCcw, AlertTriangle, ListTodo } from 'lucide-react'
import { Button, Card, Input, Select } from '@/components/ui/primitives'
import { Modal, PriorityBadge } from '@/components/ui/Modal'
import { SubjectIcon } from '@/components/subjects/SubjectIcon'
import { SubjectSelector } from '@/components/subjects/SubjectComponents'
import { SectionTitle } from '@/components/dashboard/widgets'
import { PRIORITIES } from '@/utils/goalUtils'
import { TASK_STATUSES, TASK_CATEGORIES, filterTasks, taskCategory, taskCounts } from '@/utils/taskUtils'
import { subjectById } from '@/utils/subjectUtils'
import { formatDateKey, todayKey } from '@/utils/time'
import { cn } from '@/utils/cn'

export function TaskForm({ open, onOpenChange, initial, subjects, onSave }) {
  const editing = Boolean(initial?.id)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const formKey = open ? (initial?.id || 'new') : 'closed'
  const [lastKey, setLastKey] = useState('closed')
  if (formKey !== lastKey) {
    setLastKey(formKey)
    setError('')
    setForm(open ? {
      title: initial?.title || '', description: initial?.description || '',
      subjectId: initial?.subjectId || subjects.find((s) => s.active)?.id || subjects[0]?.id || '',
      dueDate: initial?.dueDate || todayKey(), priority: initial?.priority || 'Medium',
      status: initial?.status || 'Pending',
    } : null)
  }
  if (!form) return null

  const submit = async (e) => {
    e.preventDefault()
    const title = form.title.trim()
    if (!title) { setError('Give the task a title.'); return }
    if (!form.subjectId) { setError('Choose a subject.'); return }
    if (!form.dueDate) { setError('Pick a due date.'); return }
    setBusy(true)
    try {
      await onSave({
        ...initial, ...form, title,
        completedAt: form.status === 'Completed' ? (initial?.completedAt || new Date().toISOString()) : null,
      })
      onOpenChange(false)
    } catch (err) {
      setError(err.message || 'Could not save the task.')
    } finally {
      setBusy(false)
    }
  }

  const selectable = subjects.filter((s) => s.active || s.id === form.subjectId)
  return (
    <Modal open={open} onOpenChange={onOpenChange}
      title={editing ? 'Edit task' : 'Add a study task'}
      description="Tasks are checklists you complete manually — separate from study-time goals.">
      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block text-sm font-medium">Task title
          <Input className="mt-1.5" value={form.title} maxLength={90} autoFocus data-testid="task-title"
            onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Revise Chapter 5 notes" />
        </label>
        <label className="block text-sm font-medium">Description (optional)
          <Input className="mt-1.5" value={form.description} maxLength={300}
            onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Details, pages, links…" />
        </label>
        <SubjectSelector subjects={selectable} value={form.subjectId} testId="task-subject"
          onChange={(subjectId) => setForm({ ...form, subjectId })} />
        <div className="grid grid-cols-3 gap-3">
          <label className="block text-sm font-medium">Due date
            <Input className="mt-1.5" type="date" value={form.dueDate} data-testid="task-due"
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </label>
          <label className="block text-sm font-medium">Priority
            <Select className="mt-1.5 w-full" value={form.priority} data-testid="task-priority"
              onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </Select>
          </label>
          <label className="block text-sm font-medium">Status
            <Select className="mt-1.5 w-full" value={form.status} data-testid="task-status"
              onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </Select>
          </label>
        </div>
        {error && <p className="text-[13px] font-medium text-rose-500" role="alert" data-testid="task-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={busy} data-testid="task-save">{editing ? 'Save changes' : 'Add task'}</Button>
        </div>
      </form>
    </Modal>
  )
}

export function TaskCard({ task, subject, today, onEdit, onDelete, onStatusChange }) {
  const category = taskCategory(task, today)
  const overdue = category === 'Overdue'
  const completed = task.status === 'Completed'
  return (
    <div
      data-testid="task-card"
      className={cn('flex items-start gap-3 rounded-xl border p-3.5',
        overdue ? 'border-rose-300 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/10' : 'border-border bg-card')}
    >
      <SubjectIcon subject={subject} size="sm" />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-semibold leading-snug', completed && 'text-muted-foreground line-through')}>{task.title}</p>
        {task.description && <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{task.description}</p>}
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
          <span>{subject?.name || 'Unknown subject'}</span>
          <span aria-hidden="true">·</span>
          <span className={cn(overdue && 'font-semibold text-rose-600 dark:text-rose-400')}>
            {overdue && <AlertTriangle className="mr-0.5 inline h-3.5 w-3.5" />}
            Due {formatDateKey(task.dueDate, { weekday: 'short', day: 'numeric', month: 'short' })}
            {overdue ? ' — overdue' : ''}
          </span>
          <PriorityBadge priority={task.priority} />
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">{task.status}</span>
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-1 sm:flex-row sm:items-center">
        {completed ? (
          <button aria-label={`Reopen ${task.title}`} title="Reopen task" onClick={() => onStatusChange(task, 'Pending')}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"><RotateCcw className="h-4 w-4" /></button>
        ) : (
          <button aria-label={`Mark ${task.title} completed`} title="Mark completed" data-testid="task-complete"
            onClick={() => onStatusChange(task, 'Completed')}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-600 cursor-pointer"><CheckCircle2 className="h-5 w-5" /></button>
        )}
        {!completed && task.status === 'Pending' && (
          <Button size="sm" variant="outline" onClick={() => onStatusChange(task, 'In Progress')}>Start</Button>
        )}
        <button aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"><Pencil className="h-4 w-4" /></button>
        <button aria-label={`Delete ${task.title}`} onClick={() => onDelete(task)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
  )
}

export function TaskSection({ tasks, subjects, today, onAdd, onEdit, onDelete, onStatusChange }) {
  const [filters, setFilters] = useState({ search: '', status: 'all', subjectId: 'all', category: 'All', sort: 'deadline' })
  const counts = useMemo(() => taskCounts(tasks, today), [tasks, today])
  const visible = useMemo(() => filterTasks(tasks, filters, today), [tasks, filters, today])
  const set = (patch) => setFilters({ ...filters, ...patch })
  const categoryCount = (cat) => (cat === 'All' ? counts.total
    : cat === "Today's" ? counts.today
    : cat === 'Upcoming' ? counts.upcoming
    : cat === 'Overdue' ? counts.overdue : counts.completed)

  return (
    <Card className="p-5">
      <SectionTitle title="Study Tasks" subtitle="Checklist tasks you complete manually — not study-time goals"
        action={<Button size="sm" data-testid="add-task" onClick={onAdd}><Plus /> Add Task</Button>} />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Task categories">
        {TASK_CATEGORIES.map((cat) => (
          <button key={cat} role="tab" aria-selected={filters.category === cat}
            data-testid={`task-category-${cat}`}
            onClick={() => set({ category: cat })}
            className={cn('rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
              filters.category === cat
                ? cat === 'Overdue' ? 'border-rose-600 bg-rose-600 text-white' : 'border-primary bg-primary text-white'
                : 'border-border bg-card text-muted-foreground hover:bg-muted',
              cat === 'Overdue' && categoryCount(cat) > 0 && filters.category !== cat && 'border-rose-300 text-rose-600 dark:border-rose-500/50 dark:text-rose-400')}>
            {cat} Tasks <span className="opacity-75">({categoryCount(cat)})</span>
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="block text-sm font-medium">Search tasks
          <Input className="mt-1.5" value={filters.search} placeholder="Search title or notes…" data-testid="task-search"
            onChange={(e) => set({ search: e.target.value })} />
        </label>
        <label className="block text-sm font-medium">Status
          <Select className="mt-1.5 w-full" value={filters.status} data-testid="task-filter-status"
            onChange={(e) => set({ status: e.target.value })}>
            <option value="all">All statuses</option>
            {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </label>
        <SubjectSelector subjects={subjects} value={filters.subjectId} includeAll testId="task-filter-subject"
          onChange={(subjectId) => set({ subjectId })} />
        <label className="block text-sm font-medium">Sort by
          <Select className="mt-1.5 w-full" value={filters.sort} data-testid="task-sort"
            onChange={(e) => set({ sort: e.target.value })}>
            <option value="deadline">Deadline</option>
            <option value="priority">Priority</option>
            <option value="newest">Newest first</option>
          </Select>
        </label>
      </div>

      <div className="mt-4 space-y-2.5">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
              <ListTodo className="h-6 w-6" />
            </span>
            <p className="mt-3 font-semibold">{tasks.length === 0 ? 'No tasks yet' : 'No tasks match these filters'}</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {tasks.length === 0
                ? 'Add a task like “Revise Chapter 5” and tick it off when done.'
                : 'Try a different category, status or search.'}
            </p>
            {tasks.length === 0 && <Button className="mt-4" onClick={onAdd}><Plus /> Add your first task</Button>}
          </div>
        ) : visible.map((task) => (
          <TaskCard key={task.id} task={task} subject={subjectById(subjects, task.subjectId)} today={today}
            onEdit={onEdit} onDelete={onDelete} onStatusChange={onStatusChange} />
        ))}
      </div>
    </Card>
  )
}
