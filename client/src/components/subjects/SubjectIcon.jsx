import {
  Sigma, Atom, FlaskConical, Code2, BookOpen, Globe, Languages, Calculator,
  Microscope, Palette, Music, Dumbbell, Brain, Target, Sparkles,
} from 'lucide-react'
import { cn } from '@/utils/cn'

export const SUBJECT_ICON_COMPONENTS = {
  Sigma, Atom, FlaskConical, Code2, BookOpen, Globe, Languages, Calculator,
  Microscope, Palette, Music, Dumbbell, Brain, Target, Sparkles,
}

export function SubjectIcon({ subject, size = 'md', className }) {
  const Icon = SUBJECT_ICON_COMPONENTS[subject?.icon] || Target
  const color = subject?.color || '#6b7280'
  const box = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-11 w-11 rounded-xl'
  const glyph = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'
  return (
    <span
      className={cn('grid shrink-0 place-items-center', box, className)}
      style={{ background: `${color}1a`, color }}
      aria-hidden="true"
    >
      <Icon className={glyph} />
    </span>
  )
}
