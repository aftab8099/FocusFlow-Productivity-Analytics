import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Card } from '@/components/ui/primitives'
export default function NotFound() {
  return (
    <Card className="fade-up mx-auto flex max-w-lg flex-col items-center px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-primary"><Compass className="h-6 w-6" /></span>
      <h2 className="mt-4 text-xl font-bold">Page not found</h2>
      <p className="mt-1 text-sm text-muted-foreground">This page does not exist in FocusFlow. Let’s get you back to your dashboard.</p>
      <Link to="/" className="mt-5 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:opacity-90">Back to Overview</Link>
    </Card>
  )
}
