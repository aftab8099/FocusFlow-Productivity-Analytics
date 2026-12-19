import { todayKey } from '@/utils/time'

export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed']

/** Category is derived from due date + status; stored status stays simple. */
export function taskCategory(task, today = todayKey()) {
  if (task.status === 'Completed') return 'Completed'
  if (task.dueDate < today) return 'Overdue'
  if (task.dueDate === today) return "Today's"
  return 'Upcoming'
}

export const TASK_CATEGORIES = ['All', "Today's", 'Upcoming', 'Overdue', 'Completed']

export function filterTasks(tasks, { search = '', status = 'all', subjectId = 'all', category = 'All', sort = 'deadline' } = {}, today = todayKey()) {
  const q = search.trim().toLowerCase()
  const filtered = tasks.filter((t) => {
    if (q && !`${t.title} ${t.description || ''}`.toLowerCase().includes(q)) return false
    if (status !== 'all' && t.status !== status) return false
    if (subjectId !== 'all' && t.subjectId !== subjectId) return false
    if (category !== 'All' && taskCategory(t, today) !== category) return false
    return true
  })
  const priorityRank = { High: 0, Medium: 1, Low: 2 }
  const by = {
    deadline: (a, b) => a.dueDate.localeCompare(b.dueDate) || priorityRank[a.priority] - priorityRank[b.priority],
    newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    priority: (a, b) => priorityRank[a.priority] - priorityRank[b.priority] || a.dueDate.localeCompare(b.dueDate),
  }
  return filtered.sort(by[sort] || by.deadline)
}

export function taskCounts(tasks, today = todayKey()) {
  const counts = { total: tasks.length, pending: 0, inProgress: 0, completed: 0, overdue: 0, today: 0, upcoming: 0 }
  for (const t of tasks) {
    if (t.status === 'Completed') counts.completed += 1
    else if (t.status === 'In Progress') counts.inProgress += 1
    else counts.pending += 1
    const cat = taskCategory(t, today)
    if (cat === 'Overdue') counts.overdue += 1
    if (cat === "Today's") counts.today += 1
    if (cat === 'Upcoming') counts.upcoming += 1
  }
  return counts
}
