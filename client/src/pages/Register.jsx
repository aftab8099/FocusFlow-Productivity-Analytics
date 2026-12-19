import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, UserPlus } from 'lucide-react'
import { Button, Card, Input } from '@/components/ui/primitives'
import Logo from '@/components/layout/Logo'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'

export default function Register() {
  const { register } = useAuth()
  const { toast } = useApp()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (form.password.length < 6) { setError('Password must be at least 6 characters.'); return }
    if (form.password !== form.confirmPassword) { setError('Passwords do not match.'); return }
    setBusy(true)
    try {
      const user = await register(form.name.trim(), form.email.trim(), form.password, form.confirmPassword)
      toast(`Account created — welcome, ${user.name.split(' ')[0]}!`)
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
          <h1 className="text-xl font-bold tracking-tight">Create your account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your sessions, goals and reports — saved safely and synced everywhere.
          </p>
          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <label className="block text-sm font-medium">Full name
              <Input className="mt-1.5" required autoComplete="name"
                value={form.name} onChange={set('name')} placeholder="Your name" />
            </label>
            <label className="block text-sm font-medium">Email
              <Input className="mt-1.5" type="email" required autoComplete="email"
                value={form.email} onChange={set('email')} placeholder="you@example.com" />
            </label>
            <label className="block text-sm font-medium">Password
              <Input className="mt-1.5" type="password" required autoComplete="new-password"
                value={form.password} onChange={set('password')} placeholder="At least 6 characters" />
            </label>
            <label className="block text-sm font-medium">Confirm password
              <Input className="mt-1.5" type="password" required autoComplete="new-password"
                value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="Repeat your password" />
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <UserPlus />} Create account
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Log in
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
