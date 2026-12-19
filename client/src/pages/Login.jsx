import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, LogIn } from 'lucide-react'
import { Button, Card, Input } from '@/components/ui/primitives'
import Logo from '@/components/layout/Logo'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'

export default function Login() {
  const { login } = useAuth()
  const { toast } = useApp()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(form.email.trim(), form.password)
      toast(`Welcome back, ${user.name.split(' ')[0]}! Your data now syncs to your account.`)
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <Card className="p-6 sm:p-8">
          <h1 className="text-xl font-bold tracking-tight">Welcome back</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Log in to sync your study data across devices.
          </p>
          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <label className="block text-sm font-medium">Email
              <Input className="mt-1.5" type="email" required autoComplete="email"
                value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com" />
            </label>
            <label className="block text-sm font-medium">Password
              <Input className="mt-1.5" type="password" required autoComplete="current-password"
                value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Your password" />
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <LogIn />} Log in
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            New to FocusFlow?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            <Link to="/" className="hover:underline">Continue as guest</Link>
            {' '}— data stays in this browser.
          </p>
        </Card>
      </div>
    </div>
  )
}
