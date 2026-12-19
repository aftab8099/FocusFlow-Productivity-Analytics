import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  listSubjects, saveSubject, deleteSubject,
  listGoals, saveGoal, saveGoals, deleteGoal,
  listTasks, saveTask, deleteTask, PLANNER_EVENT,
} from '@/services/plannerService'
import { listSessions, SESSIONS_EVENT } from '@/services/sessionService'
import { AUTH_EVENT } from '@/services/dataMode'
import { deriveGoals, dailyStats } from '@/utils/goalUtils'
import { todayKey } from '@/utils/time'
import { newId } from '@/utils/subjectUtils'

/**
 * One hook = one consistent view of subjects + goals + tasks + sessions.
 * Goal progress is derived from sessions on every render, so completing a
 * timer session updates goals/stats immediately (session writes dispatch an
 * event this hook listens to). Phase 6 swaps the services for API calls.
 */
export function usePlanner() {
  const [subjects, setSubjects] = useState([])
  const [goals, setGoals] = useState([])
  const [tasks, setTasks] = useState([])
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const mounted = useRef(true)

  const refresh = useCallback(async () => {
    try {
      const [sub, gol, tas, ses] = await Promise.all([
        listSubjects(), listGoals(), listTasks(), listSessions(),
      ])
      if (!mounted.current) return
      setSubjects(sub); setGoals(gol); setTasks(tas); setSessions(ses)
    } catch {
      // Backend unreachable / session expired: show empty state, not a stuck skeleton.
      if (!mounted.current) return
      setSubjects([]); setGoals([]); setTasks([]); setSessions([])
    } finally {
      if (mounted.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    // Brief skeleton so first paint does not flash empty states.
    const t = setTimeout(refresh, 200)
    const onChange = () => refresh()
    window.addEventListener(SESSIONS_EVENT, onChange)
    window.addEventListener(PLANNER_EVENT, onChange)
    window.addEventListener(AUTH_EVENT, onChange)
    return () => {
      mounted.current = false
      clearTimeout(t)
      window.removeEventListener(SESSIONS_EVENT, onChange)
      window.removeEventListener(PLANNER_EVENT, onChange)
      window.removeEventListener(AUTH_EVENT, onChange)
    }
  }, [refresh])

  const today = todayKey()
  const derivedGoals = useMemo(() => deriveGoals(goals, sessions, subjects, today), [goals, sessions, subjects, today])
  const todayStats = useMemo(() => dailyStats(goals, sessions, subjects, today), [goals, sessions, subjects, today])
  const activeSubjects = useMemo(() => subjects.filter((s) => s.active), [subjects])

  const upsertSubject = useCallback(async (subject) => {
    const res = await saveSubject(subject)
    setSubjects(res.subjects)
    return res.subject
  }, [])

  const removeSubject = useCallback(async (id) => {
    const res = await deleteSubject(id)
    await refresh() // goals/tasks may have been reassigned to Other
    return res
  }, [refresh])

  const upsertGoal = useCallback(async (goal) => {
    const res = await saveGoal(goal)
    setGoals(res.goals)
    return res.goal
  }, [])

  const duplicateGoal = useCallback(async (goal) => {
    const copy = {
      ...goal, id: newId('goal'), title: `${goal.title} (copy)`,
      createdAt: new Date().toISOString(),
    }
    delete copy.subject; delete copy.actualMinutes; delete copy.remainingMinutes
    delete copy.progress; delete copy.achieved; delete copy.state
    const res = await saveGoal(copy)
    setGoals(res.goals)
    return res.goal
  }, [])

  const removeGoal = useCallback(async (id) => setGoals(await deleteGoal(id)), [])

  const createGoals = useCallback(async (newGoals) => {
    const res = await saveGoals(newGoals)
    setGoals(res.goals)
    return res.created
  }, [])

  const upsertTask = useCallback(async (task) => {
    const res = await saveTask(task)
    setTasks(res.tasks)
    return res.task
  }, [])

  const setTaskStatus = useCallback(async (task, status) => {
    return upsertTask({
      ...task, status,
      completedAt: status === 'Completed' ? new Date().toISOString() : null,
    })
  }, [upsertTask])

  const removeTask = useCallback(async (id) => setTasks(await deleteTask(id)), [])

  return {
    loading, today, subjects, activeSubjects, goals, derivedGoals, tasks, sessions, todayStats,
    refresh, upsertSubject, removeSubject,
    upsertGoal, duplicateGoal, removeGoal, createGoals,
    upsertTask, setTaskStatus, removeTask,
  }
}
