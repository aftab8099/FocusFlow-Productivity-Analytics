import {
  DEFAULT_SUBJECT_DEFS, OTHER_SUBJECT_ID, SUBJECT_COLORS, SUBJECT_ICONS,
  findSubjectByName, normalizeName, newId,
} from '@/utils/subjectUtils'
import { todayKey } from '@/utils/time'
import { TIMER_KEY } from '@/services/timerStorage'

/**
 * Planner persistence (Phase 3: localStorage).
 *
 * Goals, subjects and tasks live behind this service layer — components and
 * hooks never touch localStorage directly. Functions return Promises so
 * Phase 6 can swap the internals for MongoDB API calls without UI changes.
 *
 * Subject deletion strategy: goals/tasks that reference a deleted subject
 * are reassigned to "Other" (recreated if it was deleted earlier). Deleting
 * "Other" itself is blocked while anything references it. Historical
 * sessions are never touched — they keep their subjectId + name snapshot.
 */
export const GOALS_KEY = 'focusflow-goals-v1'
export const SUBJECTS_KEY = 'focusflow-subjects-v1'
export const TASKS_KEY = 'focusflow-tasks-v1'
export const SUBJECTS_SEEDED_KEY = 'focusflow-subjects-seeded-v1'
export const PLANNER_EVENT = 'focusflow:planner-changed'

function readList(key) {
  try {
    const raw = localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    const seen = new Set()
    return parsed.filter((item) => {
      if (!item || typeof item !== 'object' || !item.id || seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
  } catch {
    return []
  }
}

function writeList(key, list, { silent = false } = {}) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // Storage full/blocked — in-memory UI state still reflects the change.
  }
  if (!silent) {
    try {
      window.dispatchEvent(new CustomEvent(PLANNER_EVENT, { detail: { key } }))
    } catch { /* non-browser */ }
  }
}

const nowIso = () => new Date().toISOString()

function sanitizeSubject(s) {
  return {
    id: String(s.id),
    name: String(s.name || 'Untitled').slice(0, 40),
    icon: SUBJECT_ICONS.includes(s.icon) ? s.icon : 'Target',
    color: SUBJECT_COLORS.includes(s.color) ? s.color : '#4f46e5',
    description: String(s.description || '').slice(0, 160),
    active: s.active !== false,
    createdAt: s.createdAt || nowIso(),
  }
}

function sanitizeGoal(g) {
  return {
    id: String(g.id),
    title: String(g.title || 'Untitled goal').slice(0, 90),
    subjectId: String(g.subjectId || OTHER_SUBJECT_ID),
    targetMinutes: Math.min(1440, Math.max(1, Math.round(Number(g.targetMinutes) || 60))),
    date: /^\d{4}-\d{2}-\d{2}$/.test(g.date || '') ? g.date : todayKey(),
    priority: ['Low', 'Medium', 'High'].includes(g.priority) ? g.priority : 'Medium',
    description: String(g.description || '').slice(0, 300),
    status: 'active', // achieved/overdue are derived, never stored
    createdAt: g.createdAt || nowIso(),
  }
}

function sanitizeTask(t) {
  const status = ['Pending', 'In Progress', 'Completed'].includes(t.status) ? t.status : 'Pending'
  return {
    id: String(t.id),
    title: String(t.title || 'Untitled task').slice(0, 90),
    description: String(t.description || '').slice(0, 300),
    subjectId: String(t.subjectId || OTHER_SUBJECT_ID),
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate || '') ? t.dueDate : todayKey(),
    priority: ['Low', 'Medium', 'High'].includes(t.priority) ? t.priority : 'Medium',
    status,
    createdAt: t.createdAt || nowIso(),
    completedAt: status === 'Completed' ? (t.completedAt || nowIso()) : null,
  }
}

/** Phase 2 custom subjects (name strings in timer state) become real subjects. */
function migrateTimerCustomSubjects(subjects) {
  try {
    const timer = JSON.parse(localStorage.getItem(TIMER_KEY) || 'null')
    const names = Array.isArray(timer?.customSubjects) ? timer.customSubjects : []
    const next = [...subjects]
    for (const name of names) {
      if (typeof name !== 'string' || !name.trim()) continue
      if (findSubjectByName(next, name)) continue
      next.push(sanitizeSubject({
        id: newId('subj'), name: name.trim(), icon: 'Sparkles',
        color: SUBJECT_COLORS[next.length % SUBJECT_COLORS.length],
        description: 'Added from the Study Timer', createdAt: nowIso(),
      }))
    }
    return next
  } catch {
    return subjects
  }
}

/**
 * Subjects are seeded exactly once (seed flag), so deleting a default
 * subject does not resurrect it on the next load.
 */
async function localListSubjects() {
  let subjects = readList(SUBJECTS_KEY).map(sanitizeSubject)
  let seeded = false
  try { seeded = localStorage.getItem(SUBJECTS_SEEDED_KEY) === '1' } catch { /* ignore */ }
  if (!seeded) {
    const merged = [...subjects]
    for (const def of DEFAULT_SUBJECT_DEFS) {
      if (!merged.some((s) => s.id === def.id) && !findSubjectByName(merged, def.name)) {
        merged.push(sanitizeSubject({ ...def, active: true, createdAt: nowIso() }))
      }
    }
    subjects = migrateTimerCustomSubjects(merged)
    writeList(SUBJECTS_KEY, subjects, { silent: true })
    try { localStorage.setItem(SUBJECTS_SEEDED_KEY, '1') } catch { /* ignore */ }
  } else {
    const migrated = migrateTimerCustomSubjects(subjects)
    if (migrated.length !== subjects.length) {
      subjects = migrated
      writeList(SUBJECTS_KEY, subjects, { silent: true })
    }
  }
  return subjects
}

async function localSaveSubject(subject) {
  const subjects = await localListSubjects()
  const clean = sanitizeSubject({ ...subject, id: subject.id || newId('subj'), createdAt: subject.createdAt || nowIso() })
  const duplicate = subjects.find((s) => s.id !== clean.id && normalizeName(s.name) === normalizeName(clean.name))
  if (duplicate) throw new Error(`A subject named “${duplicate.name}” already exists.`)
  const next = subjects.some((s) => s.id === clean.id)
    ? subjects.map((s) => (s.id === clean.id ? clean : s))
    : [...subjects, clean]
  writeList(SUBJECTS_KEY, next)
  return { subject: clean, subjects: next }
}

async function localDeleteSubject(id) {
  const subjects = await localListSubjects()
  const goals = readList(GOALS_KEY).map(sanitizeGoal)
  const tasks = readList(TASKS_KEY).map(sanitizeTask)
  const referencing = goals.filter((g) => g.subjectId === id).length + tasks.filter((t) => t.subjectId === id).length

  if (id === OTHER_SUBJECT_ID && referencing > 0) {
    throw new Error('“Other” cannot be deleted while goals or tasks use it. Reassign them first, or deactivate it.')
  }

  let nextSubjects = subjects.filter((s) => s.id !== id)
  let reassigned = 0
  if (referencing > 0) {
    if (!nextSubjects.some((s) => s.id === OTHER_SUBJECT_ID)) {
      const def = DEFAULT_SUBJECT_DEFS.find((d) => d.id === OTHER_SUBJECT_ID)
      nextSubjects = [...nextSubjects, sanitizeSubject({ ...def, active: true, createdAt: nowIso() })]
    }
    const nextGoals = goals.map((g) => (g.subjectId === id ? { ...g, subjectId: OTHER_SUBJECT_ID } : g))
    const nextTasks = tasks.map((t) => (t.subjectId === id ? { ...t, subjectId: OTHER_SUBJECT_ID } : t))
    reassigned = referencing
    writeList(GOALS_KEY, nextGoals)
    writeList(TASKS_KEY, nextTasks)
  }
  writeList(SUBJECTS_KEY, nextSubjects)
  return { subjects: nextSubjects, reassigned }
}

async function localListGoals() {
  return readList(GOALS_KEY).map(sanitizeGoal)
}

async function localSaveGoal(goal) {
  const goals = await localListGoals()
  const clean = sanitizeGoal({ ...goal, id: goal.id || newId('goal'), createdAt: goal.createdAt || nowIso() })
  const next = goals.some((g) => g.id === clean.id)
    ? goals.map((g) => (g.id === clean.id ? clean : g))
    : [clean, ...goals]
  writeList(GOALS_KEY, next)
  return { goal: clean, goals: next }
}

async function localSaveGoals(newGoals) {
  const goals = await localListGoals()
  const cleaned = newGoals.map((g) => sanitizeGoal({ ...g, id: g.id || newId('goal'), createdAt: g.createdAt || nowIso() }))
  const ids = new Set(goals.map((g) => g.id))
  const next = [...cleaned.filter((g) => !ids.has(g.id)), ...goals]
  writeList(GOALS_KEY, next)
  return { goals: next, created: cleaned.length }
}

async function localDeleteGoal(id) {
  const next = (await localListGoals()).filter((g) => g.id !== id)
  writeList(GOALS_KEY, next)
  return next
}

async function localListTasks() {
  return readList(TASKS_KEY).map(sanitizeTask)
}

async function localSaveTask(task) {
  const tasks = await localListTasks()
  const clean = sanitizeTask({ ...task, id: task.id || newId('task'), createdAt: task.createdAt || nowIso() })
  const next = tasks.some((t) => t.id === clean.id)
    ? tasks.map((t) => (t.id === clean.id ? clean : t))
    : [clean, ...tasks]
  writeList(TASKS_KEY, next)
  return { task: clean, tasks: next }
}

async function localDeleteTask(id) {
  const next = (await localListTasks()).filter((t) => t.id !== id)
  writeList(TASKS_KEY, next)
  return next
}

// ---------------------------------------------------------------------------
// Phase 6 dual-mode layer: guest -> localStorage (above), logged in -> API.
// ---------------------------------------------------------------------------
import api from './api'
import { isAuthenticated, AUTH_EVENT } from './dataMode'

const caches = { subjects: null, goals: null, tasks: null }
try {
  window.addEventListener(AUTH_EVENT, () => {
    caches.subjects = null; caches.goals = null; caches.tasks = null
  })
} catch { /* non-browser */ }

function emitPlanner() {
  try { window.dispatchEvent(new CustomEvent(PLANNER_EVENT)) } catch { /* non-browser */ }
}

async function fetchList(kind) {
  if (caches[kind]) return caches[kind]
  const { data } = await api.get(`/${kind}`)
  caches[kind] = data[kind]
  return caches[kind]
}

export async function listSubjects() {
  return isAuthenticated() ? fetchList('subjects') : localListSubjects()
}
export async function saveSubject(subject) {
  if (!isAuthenticated()) return localSaveSubject(subject)
  const existing = (caches.subjects || []).some((s) => s.id === subject.id)
  const { data } = existing
    ? await api.put(`/subjects/${encodeURIComponent(subject.id)}`, subject)
    : await api.post('/subjects', subject)
  caches.subjects = existing
    ? caches.subjects.map((s) => (s.id === data.subject.id ? data.subject : s))
    : [...(caches.subjects || []), data.subject]
  emitPlanner()
  return { subject: data.subject, subjects: caches.subjects }
}
export async function deleteSubject(id) {
  if (!isAuthenticated()) return localDeleteSubject(id)
  const { data } = await api.delete(`/subjects/${encodeURIComponent(id)}`)
  caches.subjects = data.subjects
  caches.goals = null; caches.tasks = null // may have been reassigned to Other
  emitPlanner()
  return { subjects: caches.subjects, reassigned: data.reassigned }
}

export async function listGoals() {
  return isAuthenticated() ? fetchList('goals') : localListGoals()
}
export async function saveGoal(goal) {
  if (!isAuthenticated()) return localSaveGoal(goal)
  const existing = (caches.goals || []).some((g) => g.id === goal.id)
  const { data } = existing
    ? await api.put(`/goals/${encodeURIComponent(goal.id)}`, goal)
    : await api.post('/goals', goal)
  caches.goals = existing
    ? caches.goals.map((g) => (g.id === data.goal.id ? data.goal : g))
    : [data.goal, ...(caches.goals || [])]
  emitPlanner()
  return { goal: data.goal, goals: caches.goals }
}
export async function saveGoals(newGoals) {
  if (!isAuthenticated()) return localSaveGoals(newGoals)
  for (const goal of newGoals) await saveGoal(goal)
  return { goals: caches.goals, created: newGoals.length }
}
export async function deleteGoal(id) {
  if (!isAuthenticated()) return localDeleteGoal(id)
  await api.delete(`/goals/${encodeURIComponent(id)}`)
  caches.goals = (caches.goals || []).filter((g) => g.id !== id)
  emitPlanner()
  return caches.goals
}

export async function listTasks() {
  return isAuthenticated() ? fetchList('tasks') : localListTasks()
}
export async function saveTask(task) {
  if (!isAuthenticated()) return localSaveTask(task)
  const existing = (caches.tasks || []).some((t) => t.id === task.id)
  const { data } = existing
    ? await api.put(`/tasks/${encodeURIComponent(task.id)}`, task)
    : await api.post('/tasks', task)
  caches.tasks = existing
    ? caches.tasks.map((t) => (t.id === data.task.id ? data.task : t))
    : [data.task, ...(caches.tasks || [])]
  emitPlanner()
  return { task: data.task, tasks: caches.tasks }
}
export async function deleteTask(id) {
  if (!isAuthenticated()) return localDeleteTask(id)
  await api.delete(`/tasks/${encodeURIComponent(id)}`)
  caches.tasks = (caches.tasks || []).filter((t) => t.id !== id)
  emitPlanner()
  return caches.tasks
}

/** Raw guest records, for the one-time migration import. */
export function readLocalPlanner() {
  return {
    subjects: readList(SUBJECTS_KEY),
    goals: readList(GOALS_KEY),
    tasks: readList(TASKS_KEY),
  }
}
