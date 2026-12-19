// Subject identity helpers (Phase 3).
// Subjects are identified by a stable id; the name is just a label that can
// be renamed. Sessions store subjectId + a subjectName snapshot, so history
// survives renames and deletions. Legacy Phase 2 sessions only have a name
// string and are matched by normalized name.

export const SUBJECT_ICONS = [
  'Sigma', 'Atom', 'FlaskConical', 'Code2', 'BookOpen', 'Globe', 'Languages',
  'Calculator', 'Microscope', 'Palette', 'Music', 'Dumbbell', 'Brain', 'Target', 'Sparkles',
]

export const SUBJECT_COLORS = [
  '#4f46e5', '#7c3aed', '#0891b2', '#059669', '#db2777',
  '#d97706', '#dc2626', '#2563eb', '#65a30d', '#9333ea',
]

export const OTHER_SUBJECT_ID = 'subj-other'

export const DEFAULT_SUBJECT_DEFS = [
  { id: 'subj-mathematics', name: 'Mathematics', icon: 'Sigma', color: '#4f46e5', description: 'Algebra, calculus and problem solving' },
  { id: 'subj-physics', name: 'Physics', icon: 'Atom', color: '#7c3aed', description: 'Mechanics, optics and modern physics' },
  { id: 'subj-chemistry', name: 'Chemistry', icon: 'FlaskConical', color: '#059669', description: 'Organic, inorganic and physical chemistry' },
  { id: 'subj-programming', name: 'Programming', icon: 'Code2', color: '#0891b2', description: 'Coding practice and computer science' },
  { id: 'subj-english', name: 'English', icon: 'BookOpen', color: '#db2777', description: 'Reading, writing and literature' },
  { id: OTHER_SUBJECT_ID, name: 'Other', icon: 'Target', color: '#6b7280', description: 'Everything else' },
]

export const normalizeName = (name) => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ')

// Phase 2 timer used "English Literature"; Phase 3 default subject is "English".
const NAME_ALIASES = { 'english literature': 'english' }
export const canonicalName = (name) => NAME_ALIASES[normalizeName(name)] || normalizeName(name)

export function subjectById(subjects, id) {
  return subjects.find((s) => s.id === id) || null
}

export function findSubjectByName(subjects, name) {
  const target = canonicalName(name)
  return subjects.find((s) => canonicalName(s.name) === target) || null
}

/**
 * Does a session belong to this subject?
 * New sessions: exact subjectId match. Legacy sessions (no subjectId):
 * normalized-name match against the subject's current name.
 */
export function sessionMatchesSubject(session, subject) {
  if (!subject) return false
  if (session.subjectId) return session.subjectId === subject.id
  return canonicalName(session.subjectName || session.subject) === canonicalName(subject.name)
}

export const newId = (prefix = 'id') =>
  globalThis.crypto?.randomUUID?.() ?? `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
