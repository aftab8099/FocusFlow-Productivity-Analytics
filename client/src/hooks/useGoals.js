import { usePlanner } from './usePlanner'
/** Goals slice of the planner (shared single source of truth). */
export function useGoals() {
  const p = usePlanner()
  return { loading: p.loading, goals: p.goals, derivedGoals: p.derivedGoals, todayStats: p.todayStats,
    upsertGoal: p.upsertGoal, duplicateGoal: p.duplicateGoal, removeGoal: p.removeGoal, createGoals: p.createGoals }
}
