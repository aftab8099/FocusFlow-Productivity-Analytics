import { useEffect, useMemo, useState } from 'react'
import { CloudUpload, Loader2, X } from 'lucide-react'
import { Button, Card } from '@/components/ui/primitives'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import { migrateLocalData } from '@/services/authService'
import { readLocalSessions, SESSIONS_EVENT } from '@/services/sessionService'
import { readLocalPlanner, PLANNER_EVENT } from '@/services/plannerService'
import { setCurrentUser } from '@/services/dataMode'

const markerKey = (userId) => `focusflow-migrated-${userId}`

/**
 * One-time import of guest (localStorage) data into the account.
 * Local data is kept untouched; the server import is idempotent, and a
 * per-user marker stops the prompt after a verified import.
 */
export default function MigrationPrompt() {
  const { user } = useAuth()
  const { toast } = useApp()
  const [dismissed, setDismissed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const bump = () => setTick((t) => t + 1)
    window.addEventListener(SESSIONS_EVENT, bump)
    window.addEventListener(PLANNER_EVENT, bump)
    return () => {
      window.removeEventListener(SESSIONS_EVENT, bump)
      window.removeEventListener(PLANNER_EVENT, bump)
    }
  }, [])

  const local = useMemo(() => {
    void tick
    if (!user) return null
    try {
      if (localStorage.getItem(markerKey(user.id)) === '1') return null
    } catch { return null }
    const sessions = readLocalSessions()
    const planner = readLocalPlanner()
    // Default seeded subjects alone are not "user data" worth importing.
    const customSubjects = planner.subjects.filter((s) => !s.id?.startsWith('subj-') ||
      !['subj-mathematics', 'subj-physics', 'subj-chemistry', 'subj-programming', 'subj-english', 'subj-other'].includes(s.id))
    const counts = {
      sessions: sessions.length,
      goals: planner.goals.length,
      tasks: planner.tasks.length,
      subjects: planner.subjects.length,
      customSubjects: customSubjects.length,
    }
    if (!counts.sessions && !counts.goals && !counts.tasks && !counts.customSubjects) return null
    return { sessions, ...planner, counts }
  }, [user, tick])

  if (!user || !local || dismissed) return null
  const { counts } = local

  async function importData() {
    setBusy(true)
    setError('')
    try {
      const { counts: result } = await migrateLocalData({
        subjects: local.subjects, goals: local.goals, tasks: local.tasks, sessions: local.sessions,
      })
      const imported = result.sessions.imported + result.goals.imported +
        result.tasks.imported + result.subjects.imported
      const skipped = result.sessions.skipped + result.goals.skipped +
        result.tasks.skipped + result.subjects.skipped
      // Verify before marking done: everything sent was either imported or already there.
      const sent = counts.sessions + counts.goals + counts.tasks + counts.subjects
      if (imported + skipped < sent) throw new Error('Import could not be verified. Your local data is unchanged — please retry.')
      try { localStorage.setItem(markerKey(user.id), '1') } catch { /* ignore */ }
      toast(`Imported ${imported} records to your account${skipped ? ` (${skipped} already there)` : ''}. Local copy kept as backup.`)
      setDismissed(true)
      // Clear API caches so dashboard/goals refetch the imported records.
      setCurrentUser(user)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mb-6 border-indigo-200 bg-accent/60 p-5 dark:border-indigo-900" role="region" aria-label="Import local data">
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-white">
          <CloudUpload className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold tracking-tight">Bring your guest data into your account?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This browser has {counts.sessions} sessions, {counts.goals} goals, {counts.tasks} tasks
            and {counts.subjects} subjects from guest mode. Import them into your account so they
            sync across devices. Your local copy stays untouched as a backup.
          </p>
          {error && <p role="alert" className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={importData} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <CloudUpload />}
              {busy ? 'Importing…' : 'Import my data'}
            </Button>
            <Button variant="outline" onClick={() => setDismissed(true)} disabled={busy}>
              Not now
            </Button>
          </div>
        </div>
        <button onClick={() => setDismissed(true)} aria-label="Dismiss import prompt"
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer">
          <X className="h-4 w-4" />
        </button>
      </div>
    </Card>
  )
}
