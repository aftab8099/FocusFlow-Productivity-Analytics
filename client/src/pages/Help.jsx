import { useState } from 'react'
import { ChevronDown, Send, LifeBuoy } from 'lucide-react'
import { Button, Card, Input } from '@/components/ui/primitives'
import { SectionTitle } from '@/components/dashboard/widgets'
import { useApp } from '@/context/AppContext'
import { cn } from '@/utils/cn'

const faqs = [
  ['Is my study data real?', 'Yes. Sessions, goals, tasks, analytics and reports are calculated from your actual records. Guest data lives in this browser; account data syncs to the database.'],
  ['How does the Study Timer work?', 'Pick a mode (Pomodoro 25/5, short/long break, custom, or stopwatch) and a subject, then press Start. Completed focus sessions are saved automatically and fill your goals.'],
  ['What is the difference between guest mode and an account?', 'Guest mode stores everything in this browser only. With an account, your data is saved in the database and available after logging in on another device. You can import guest data into your account after signing up.'],
  ['Can I download my weekly report?', 'Yes — the Reports page generates a professional PDF (and CSV exports) from your real data for any period you choose.'],
]

export default function Help() {
  const { toast } = useApp()
  const [openIdx, setOpenIdx] = useState(0)
  const [form, setForm] = useState({ name: '', message: '' })
  return (
    <div className="fade-up space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight"><LifeBuoy className="h-6 w-6 text-primary" /> Help & Support</h2>
        <p className="mt-1 text-sm text-muted-foreground">Answers about FocusFlow, plus a feedback form.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="p-6">
          <SectionTitle title="Frequently asked questions" />
          <div className="divide-y divide-border/60">
            {faqs.map(([q, a], i) => (
              <div key={q}>
                <button onClick={() => setOpenIdx(openIdx === i ? -1 : i)} aria-expanded={openIdx === i}
                  className="flex w-full items-center justify-between gap-3 py-3.5 text-left text-sm font-semibold cursor-pointer">
                  {q}<ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', openIdx === i && 'rotate-180')} />
                </button>
                {openIdx === i && <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{a}</p>}
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-6">
          <SectionTitle title="Send feedback" subtitle="Phase 1 demo form — nothing is sent to a server yet" />
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault()
            if (!form.message.trim()) { toast('Please write a message first.'); return }
            setForm({ name: '', message: '' })
            toast('Thanks! Feedback noted locally (demo — no support ticket was created).')
          }}>
            <label className="block text-sm font-medium">Your name
              <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Alex Morgan" /></label>
            <label className="block text-sm font-medium">Message
              <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} rows={5}
                placeholder="What would make FocusFlow better for your studies?"
                className="mt-1.5 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-primary" /></label>
            <Button type="submit"><Send /> Send feedback</Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
