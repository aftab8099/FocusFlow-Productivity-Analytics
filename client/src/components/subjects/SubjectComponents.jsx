import { useState } from 'react'
import { Pencil, Trash2, Power, Check } from 'lucide-react'
import { Button, Card, Input, Select, Badge, Switch } from '@/components/ui/primitives'
import { Modal } from '@/components/ui/Modal'
import { SubjectIcon, SUBJECT_ICON_COMPONENTS } from '@/components/subjects/SubjectIcon'
import { SUBJECT_ICONS, SUBJECT_COLORS } from '@/utils/subjectUtils'
import { formatMinutes } from '@/utils/time'
import { cn } from '@/utils/cn'

export function SubjectSelector({ subjects, value, onChange, label = 'Subject', testId, includeAll, disabled }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <Select
        className="mt-1.5 w-full" value={value} disabled={disabled} data-testid={testId}
        aria-label={label} onChange={(e) => onChange(e.target.value)}
      >
        {includeAll && <option value="all">All subjects</option>}
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>{s.name}{s.active ? '' : ' (inactive)'}</option>
        ))}
      </Select>
    </label>
  )
}

export function SubjectForm({ open, onOpenChange, initial, onSave }) {
  const editing = Boolean(initial?.id)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Reset the form each time the dialog opens for a (different) subject.
  const formKey = open ? (initial?.id || 'new') : 'closed'
  const [lastKey, setLastKey] = useState('closed')
  if (formKey !== lastKey) {
    setLastKey(formKey)
    setError('')
    setForm(open ? {
      name: initial?.name || '', icon: initial?.icon || 'Target',
      color: initial?.color || SUBJECT_COLORS[0], description: initial?.description || '',
      active: initial?.active !== false,
    } : null)
  }
  if (!form) return null

  const submit = async (e) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) { setError('Give the subject a name.'); return }
    setBusy(true)
    try {
      await onSave({ ...initial, ...form, name })
      onOpenChange(false)
    } catch (err) {
      setError(err.message || 'Could not save the subject.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange}
      title={editing ? `Edit ${initial.name}` : 'Add a subject'}
      description="Subjects connect your timer, goals and tasks. Renaming is safe — history follows the subject.">
      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block text-sm font-medium">Subject name
          <Input className="mt-1.5" value={form.name} maxLength={40} autoFocus data-testid="subject-name"
            onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Biology" />
        </label>
        <label className="block text-sm font-medium">Description (optional)
          <Input className="mt-1.5" value={form.description} maxLength={160}
            onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What will you study?" />
        </label>
        <div>
          <p className="mb-1.5 text-sm font-medium">Icon</p>
          <div className="flex flex-wrap gap-1.5">
            {SUBJECT_ICONS.map((name) => {
              const Icon = SUBJECT_ICON_COMPONENTS[name]
              return (
                <button key={name} type="button" aria-label={`Icon ${name}`} aria-pressed={form.icon === name}
                  data-testid={`subject-icon-${name}`}
                  onClick={() => setForm({ ...form, icon: name })}
                  className={cn('grid h-9 w-9 place-items-center rounded-lg border transition-colors cursor-pointer',
                    form.icon === name ? 'border-primary bg-accent text-primary' : 'border-border text-muted-foreground hover:bg-muted')}>
                  <Icon className="h-4 w-4" />
                </button>
              )
            })}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium">Color</p>
          <div className="flex flex-wrap gap-1.5">
            {SUBJECT_COLORS.map((color) => (
              <button key={color} type="button" aria-label={`Color ${color}`} aria-pressed={form.color === color}
                data-testid={`subject-color-${color}`}
                onClick={() => setForm({ ...form, color })}
                className={cn('grid h-8 w-8 place-items-center rounded-full text-white transition-transform cursor-pointer',
                  form.color === color && 'ring-2 ring-offset-2 ring-primary dark:ring-offset-card')}
                style={{ background: color }}>
                {form.color === color && <Check className="h-4 w-4" />}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3">
          <div>
            <p className="text-sm font-medium">Active subject</p>
            <p className="text-[13px] text-muted-foreground">Inactive subjects hide from timer and new goals.</p>
          </div>
          <Switch checked={form.active} label="Active subject" onChange={(active) => setForm({ ...form, active })} />
        </div>
        {error && <p className="text-[13px] font-medium text-rose-500" role="alert" data-testid="subject-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={busy} data-testid="subject-save">{editing ? 'Save changes' : 'Add subject'}</Button>
        </div>
      </form>
    </Modal>
  )
}

export function SubjectCard({ subject, stats, onEdit, onDelete, onToggleActive, onFilter }) {
  return (
    <Card className={cn('p-4 transition-shadow hover:shadow-md', !subject.active && 'opacity-70')} data-testid="subject-card">
      <div className="flex items-start justify-between gap-2">
        <SubjectIcon subject={subject} />
        <div className="flex items-center gap-0.5">
          <button aria-label={`${subject.active ? 'Deactivate' : 'Activate'} ${subject.name}`}
            title={subject.active ? 'Deactivate' : 'Activate'}
            onClick={() => onToggleActive(subject)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer">
            <Power className="h-4 w-4" />
          </button>
          <button aria-label={`Edit ${subject.name}`} onClick={() => onEdit(subject)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer">
            <Pencil className="h-4 w-4" />
          </button>
          <button aria-label={`Delete ${subject.name}`} onClick={() => onDelete(subject)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h3 className="font-bold">{subject.name}</h3>
        {!subject.active && <Badge className="bg-muted text-muted-foreground">Inactive</Badge>}
      </div>
      {subject.description && <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{subject.description}</p>}
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-muted px-1 py-2">
          <dt className="text-[11px] text-muted-foreground">Goals</dt>
          <dd className="text-sm font-bold">{stats.goalCount}</dd>
        </div>
        <div className="rounded-lg bg-muted px-1 py-2">
          <dt className="text-[11px] text-muted-foreground">Focused</dt>
          <dd className="text-sm font-bold">{formatMinutes(stats.focusMinutes)}</dd>
        </div>
        <div className="rounded-lg bg-muted px-1 py-2">
          <dt className="text-[11px] text-muted-foreground">Tasks</dt>
          <dd className="text-sm font-bold">{stats.taskCount}</dd>
        </div>
      </dl>
      <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => onFilter(subject)}>
        View goals
      </Button>
    </Card>
  )
}

export function subjectStats(subject, goals, tasks, sessions, matchesSubject, completedSessions) {
  return {
    goalCount: goals.filter((g) => g.subjectId === subject.id).length,
    taskCount: tasks.filter((t) => t.subjectId === subject.id).length,
    focusMinutes: completedSessions(sessions)
      .filter((s) => matchesSubject(s, subject))
      .reduce((sum, s) => sum + (s.actualDurationMs || 0), 0) / 60000,
  }
}
