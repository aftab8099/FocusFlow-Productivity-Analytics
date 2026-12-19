import { useMemo, useState } from 'react'
import { Plus, Target, BookPlus } from 'lucide-react'
import { Button, Card } from '@/components/ui/primitives'
import { ConfirmDialog, Skeleton } from '@/components/ui/Modal'
import { SectionTitle } from '@/components/dashboard/widgets'
import {
  GoalStatistics, GoalCard, GoalForm, GoalDetails, GoalFilters,
} from '@/components/goals/GoalComponents'
import { GoalCalendar, GoalTemplates } from '@/components/goals/GoalCalendarTemplates'
import { SubjectCard, SubjectForm, subjectStats } from '@/components/subjects/SubjectComponents'
import { TaskSection, TaskForm } from '@/components/tasks/TaskComponents'
import { usePlanner } from '@/hooks/usePlanner'
import { useApp } from '@/context/AppContext'
import { filterAndSortGoals, completedFocusSessions } from '@/utils/goalUtils'
import { sessionMatchesSubject } from '@/utils/subjectUtils'
import { formatDateKey } from '@/utils/time'

export default function Goals() {
  const { toast } = useApp()
  const planner = usePlanner()
  const { subjects, derivedGoals, tasks, sessions, today, todayStats, loading } = planner

  const [filters, setFilters] = useState({ search: '', subjectId: 'all', priority: 'all', date: '', status: 'all', sort: 'newest' })
  const [goalForm, setGoalForm] = useState({ open: false, initial: null, defaultDate: null })
  const [subjectForm, setSubjectForm] = useState({ open: false, initial: null })
  const [taskForm, setTaskForm] = useState({ open: false, initial: null })
  const [viewGoal, setViewGoal] = useState(null)
  const [confirm, setConfirm] = useState(null) // {title, body, confirmLabel, action}
  const [selectedDate, setSelectedDate] = useState(today)

  const visibleGoals = useMemo(
    () => filterAndSortGoals(derivedGoals, filters),
    [derivedGoals, filters],
  )
  const viewedGoal = viewGoal ? derivedGoals.find((g) => g.id === viewGoal.id) || null : null

  const openGoalForm = (initial = null, defaultDate = null) =>
    setGoalForm({ open: true, initial, defaultDate })

  const handleSaveGoal = async (goal) => {
    const saved = await planner.upsertGoal(goal)
    toast(goal.id ? `Goal updated: ${saved.title}.` : `Goal added: ${saved.title}. Study with the timer and progress updates automatically.`)
  }

  const handleDuplicate = async (goal) => {
    const copy = await planner.duplicateGoal(goal)
    toast(`Duplicated goal: ${copy.title}.`)
  }

  const handleSaveSubject = async (subject) => {
    const saved = await planner.upsertSubject(subject)
    toast(subject.id ? `Subject updated: ${saved.name}.` : `Subject added: ${saved.name}. It now appears in the timer too.`)
  }

  const handleDeleteSubject = (subject) => {
    const goalCount = planner.goals.filter((g) => g.subjectId === subject.id).length
    const taskCount = tasks.filter((t) => t.subjectId === subject.id).length
    setConfirm({
      title: `Delete ${subject.name}?`,
      body: goalCount + taskCount > 0
        ? `${goalCount} goal(s) and ${taskCount} task(s) use this subject — they will move to “Other”. Your saved study sessions keep their history and are not deleted.`
        : 'No goals or tasks use this subject. Your saved study sessions keep their history and are not deleted.',
      confirmLabel: 'Delete subject',
      action: async () => {
        try {
          const res = await planner.removeSubject(subject.id)
          toast(res.reassigned > 0
            ? `${subject.name} deleted — ${res.reassigned} item(s) moved to Other. Session history preserved.`
            : `${subject.name} deleted. Session history preserved.`)
        } catch (err) {
          toast(err.message)
        }
      },
    })
  }

  const handleToggleSubject = async (subject) => {
    await planner.upsertSubject({ ...subject, active: !subject.active })
    toast(subject.active
      ? `${subject.name} deactivated — hidden from timer and new goals, history kept.`
      : `${subject.name} is active again.`)
  }

  const handleSaveTask = async (task) => {
    const saved = await planner.upsertTask(task)
    toast(task.id ? `Task updated: ${saved.title}.` : `Task added: ${saved.title}.`)
  }

  const handleTaskStatus = async (task, status) => {
    await planner.setTaskStatus(task, status)
    toast(status === 'Completed' ? `Task completed: ${task.title} 🎉`
      : status === 'In Progress' ? `Task started: ${task.title}.`
      : `Task reopened: ${task.title}.`)
  }

  const handleTemplateCreate = async (goals, templateName) => {
    const created = await planner.createGoals(goals)
    toast(`${templateName} saved — ${created} goal(s) created.`)
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-label="Loading goals">
        <Skeleton className="h-16" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
        <Skeleton className="h-40" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}
        </div>
      </div>
    )
  }

  return (
    <div className="fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">My Goals</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Plan your learning. Track your progress. · {formatDateKey(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-10 px-4" data-testid="add-subject"
            onClick={() => setSubjectForm({ open: true, initial: null })}>
            <BookPlus /> Add Subject
          </Button>
          <Button className="h-10 px-5" data-testid="add-goal" onClick={() => openGoalForm()}>
            <Plus /> Add Goal
          </Button>
        </div>
      </div>

      <GoalStatistics stats={todayStats} />

      <GoalFilters filters={filters} setFilters={setFilters} subjects={subjects} />

      <section aria-label="Daily study goals">
        <SectionTitle title="Daily Study Goals"
          subtitle="Progress comes from completed timer sessions — never typed in by hand" />
        {visibleGoals.length === 0 ? (
          <Card className="flex flex-col items-center px-6 py-14 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
              <Target className="h-6 w-6" />
            </span>
            <h3 className="mt-4 font-bold">{derivedGoals.length === 0 ? 'Create your first goal' : 'No goals match these filters'}</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {derivedGoals.length === 0
                ? 'Set a target like “Mathematics — 2 hours today”, then study with the timer. Progress fills itself from your real sessions.'
                : 'Try clearing the filters or choosing another subject, priority or date.'}
            </p>
            {derivedGoals.length === 0 && (
              <Button className="mt-5" onClick={() => openGoalForm()}><Plus /> Add Goal</Button>
            )}
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleGoals.map((goal) => (
              <GoalCard key={goal.id} goal={goal}
                onView={setViewGoal}
                onEdit={(g) => openGoalForm(g)}
                onDuplicate={handleDuplicate}
                onDelete={(g) => setConfirm({
                  title: `Delete “${g.title}”?`,
                  body: 'The goal will be removed. Your saved study sessions are not affected.',
                  confirmLabel: 'Delete goal',
                  action: async () => { await planner.removeGoal(g.id); toast(`Goal deleted: ${g.title}.`) },
                })} />
            ))}
          </div>
        )}
      </section>

      <GoalTemplates subjects={subjects} onCreate={handleTemplateCreate} />

      <section aria-label="Subjects">
        <SectionTitle title="Subjects" subtitle="One list shared by timer, goals and tasks" />
        {subjects.length === 0 ? (
          <Card className="flex flex-col items-center px-6 py-12 text-center">
            <h3 className="font-bold">No subjects yet</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Add a subject to start planning goals and timer sessions.</p>
            <Button className="mt-5" onClick={() => setSubjectForm({ open: true, initial: null })}><Plus /> Add Subject</Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {subjects.map((subject) => (
              <SubjectCard key={subject.id} subject={subject}
                stats={subjectStats(subject, planner.goals, tasks, sessions, sessionMatchesSubject, completedFocusSessions)}
                onEdit={(s) => setSubjectForm({ open: true, initial: s })}
                onDelete={handleDeleteSubject}
                onToggleActive={handleToggleSubject}
                onFilter={(s) => {
                  setFilters({ ...filters, subjectId: s.id })
                  toast(`Showing goals for ${s.name}.`)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }} />
            ))}
          </div>
        )}
      </section>

      <TaskSection tasks={tasks} subjects={subjects} today={today}
        onAdd={() => setTaskForm({ open: true, initial: null })}
        onEdit={(t) => setTaskForm({ open: true, initial: t })}
        onDelete={(t) => setConfirm({
          title: `Delete “${t.title}”?`,
          body: 'This task will be removed permanently.',
          confirmLabel: 'Delete task',
          action: async () => { await planner.removeTask(t.id); toast(`Task deleted: ${t.title}.`) },
        })}
        onStatusChange={handleTaskStatus} />

      <GoalCalendar derivedGoals={derivedGoals} tasks={tasks}
        selectedDate={selectedDate} onSelectDate={setSelectedDate}
        onAddGoal={(date) => openGoalForm(null, date)} />

      <GoalForm open={goalForm.open} initial={goalForm.initial} defaultDate={goalForm.defaultDate}
        subjects={subjects} onSave={handleSaveGoal}
        onOpenChange={(open) => setGoalForm({ ...goalForm, open })}
        onAddSubject={() => { setGoalForm({ ...goalForm, open: false }); setSubjectForm({ open: true, initial: null }) }} />
      <SubjectForm open={subjectForm.open} initial={subjectForm.initial}
        onSave={handleSaveSubject}
        onOpenChange={(open) => setSubjectForm({ ...subjectForm, open })} />
      <TaskForm open={taskForm.open} initial={taskForm.initial} subjects={subjects}
        onSave={handleSaveTask}
        onOpenChange={(open) => setTaskForm({ ...taskForm, open })} />
      <GoalDetails goal={viewedGoal} onClose={() => setViewGoal(null)}
        onEdit={(g) => { setViewGoal(null); openGoalForm(g) }} />
      {confirm && (
        <ConfirmDialog open onOpenChange={(open) => !open && setConfirm(null)}
          title={confirm.title} body={confirm.body} confirmLabel={confirm.confirmLabel}
          testId="confirm-delete" onConfirm={confirm.action} />
      )}
    </div>
  )
}
