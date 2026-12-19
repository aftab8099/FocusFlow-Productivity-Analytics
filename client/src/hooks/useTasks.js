import { usePlanner } from './usePlanner'
/** Tasks slice of the planner (shared single source of truth). */
export function useTasks() {
  const p = usePlanner()
  return { loading: p.loading, tasks: p.tasks, upsertTask: p.upsertTask, setTaskStatus: p.setTaskStatus, removeTask: p.removeTask }
}
