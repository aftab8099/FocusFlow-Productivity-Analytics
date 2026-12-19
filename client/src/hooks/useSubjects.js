import { usePlanner } from './usePlanner'
/** Subjects slice of the planner (shared single source of truth). */
export function useSubjects() {
  const p = usePlanner()
  return { loading: p.loading, subjects: p.subjects, activeSubjects: p.activeSubjects,
    upsertSubject: p.upsertSubject, removeSubject: p.removeSubject, refresh: p.refresh }
}
