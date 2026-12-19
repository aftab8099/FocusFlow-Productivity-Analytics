export default function PageLoader() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3" role="status" aria-label="Loading FocusFlow">
      <span className="grid h-11 w-11 animate-pulse place-items-center rounded-2xl bg-primary text-lg font-bold text-white">F</span>
      <p className="text-sm text-muted-foreground">Loading FocusFlow…</p>
      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
      </div>
    </div>
  )
}
