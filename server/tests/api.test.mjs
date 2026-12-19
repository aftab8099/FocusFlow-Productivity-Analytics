// Integration tests against a real local mongod (cached binary) + real HTTP.
// Run: npm test   (from server/)
import { spawn } from 'node:child_process'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BIN_CANDIDATES = [
  join(process.env.HOME, '.cache/mongodb-binaries/mongod-x64-ubuntu-7.0.24'),
  join(process.env.HOME, '.cache/mongodb-binaries/mongod-x86_64-ubuntu2204-7.0.24'),
]
const bin = BIN_CANDIDATES.find((p) => existsSync(p))
if (!bin) { console.error('mongod binary not found in ~/.cache/mongodb-binaries'); process.exit(1) }

const MONGO_PORT = 27117
const dbpath = mkdtempSync(join(process.env.HOME, '.cache/focusflow-mongo-'))
const mongod = spawn(bin, ['--dbpath', dbpath, '--port', String(MONGO_PORT), '--bind_ip', '127.0.0.1', '--quiet'], { stdio: 'ignore' })

process.env.MONGODB_URI = `mongodb://127.0.0.1:${MONGO_PORT}/focusflow_test`
process.env.JWT_SECRET = 'test-secret-not-for-production'
process.env.NODE_ENV = 'test'
process.env.CLIENT_URL = 'http://localhost:5173'

let passed = 0
let failed = 0
function check(name, cond, extra = '') {
  if (cond) { passed += 1; console.log(`  PASS ${name}`) }
  else { failed += 1; console.log(`  FAIL ${name} ${extra}`) }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  // Wait for mongod
  const { default: mongoose } = await import('mongoose')
  for (let i = 0; i < 50; i += 1) {
    try { await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 1000 }); break }
    catch { await sleep(300) }
  }
  await mongoose.connection.dropDatabase()

  const { createApp } = await import('../app.js')
  const server = createApp().listen(0)
  const base = `http://127.0.0.1:${server.address().port}/api`

  async function call(method, path, { body, cookie } = {}) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const setCookie = res.headers.get('set-cookie') || ''
    let json = null
    try { json = await res.json() } catch { /* empty */ }
    return { status: res.status, json, cookie: setCookie.split(';')[0], setCookie }
  }
  const today = new Date().toISOString().slice(0, 10)
  const noHash = (obj) => !JSON.stringify(obj).includes('password') && !JSON.stringify(obj).includes('$2')

  console.log('Auth')
  let r = await call('GET', '/sessions')
  check('unauthenticated sessions -> 401', r.status === 401)
  r = await call('POST', '/auth/register', { body: { name: 'User A', email: 'a@test.dev', password: 'secret1', confirmPassword: 'secret1' } })
  check('register A 201', r.status === 201, JSON.stringify(r.json))
  check('register sets HttpOnly cookie', /HttpOnly/i.test(r.setCookie))
  check('register response has no password hash', noHash(r.json))
  const cookieA = r.cookie
  r = await call('POST', '/auth/register', { body: { name: 'Dup', email: 'a@test.dev', password: 'secret1' } })
  check('duplicate email -> 409', r.status === 409)
  r = await call('POST', '/auth/register', { body: { name: 'Bad', email: 'bad@test.dev', password: 'secret1', confirmPassword: 'nope123' } })
  check('confirm mismatch -> 400', r.status === 400)
  r = await call('POST', '/auth/login', { body: { email: 'a@test.dev', password: 'wrong-pass' } })
  check('wrong password -> 401', r.status === 401)
  r = await call('GET', '/auth/me', { cookie: cookieA })
  check('me returns A', r.status === 200 && r.json.user.email === 'a@test.dev' && noHash(r.json))
  r = await call('GET', '/subjects', { cookie: cookieA })
  check('default subjects seeded (6)', r.json.subjects.length === 6, JSON.stringify(r.json.subjects?.length))
  check('subject clientIds preserved', r.json.subjects.some((s) => s.id === 'subj-mathematics'))

  console.log('Sessions CRUD + idempotency')
  const sessionBody = {
    id: 'sess-1', subjectId: 'subj-mathematics', subjectName: 'Mathematics', type: 'Pomodoro',
    mode: 'pomodoro', plannedDurationMs: 1500000, actualDurationMs: 1500000,
    startedAt: new Date(Date.now() - 1500000).toISOString(), endedAt: new Date().toISOString(), status: 'completed',
  }
  r = await call('POST', '/sessions', { cookie: cookieA, body: sessionBody })
  check('create session 201', r.status === 201 && r.json.added === true)
  r = await call('POST', '/sessions', { cookie: cookieA, body: sessionBody })
  check('duplicate session idempotent', r.status === 200 && r.json.added === false)
  await call('POST', '/sessions', { cookie: cookieA, body: { ...sessionBody, id: 'sess-2', actualDurationMs: 1800000 } })
  await call('POST', '/sessions', { cookie: cookieA, body: { ...sessionBody, id: 'sess-3', actualDurationMs: 600000, status: 'skipped' } })
  r = await call('GET', '/sessions?limit=2&page=1', { cookie: cookieA })
  check('pagination total 3, page size 2', r.json.pagination.total === 3 && r.json.sessions.length === 2)
  r = await call('GET', '/sessions?type=Pomodoro', { cookie: cookieA })
  check('type filter', r.json.sessions.length === 3)
  r = await call('GET', '/sessions/sess-1', { cookie: cookieA })
  check('get session by clientId', r.status === 200)
  r = await call('PUT', '/sessions/sess-1', { cookie: cookieA, body: { ...sessionBody, actualDurationMs: 1200000 } })
  check('update session', r.json.session.actualDurationMs === 1200000)
  await call('PUT', '/sessions/sess-1', { cookie: cookieA, body: sessionBody }) // restore 25m

  console.log('Goals + derived progress')
  r = await call('POST', '/goals', {
    cookie: cookieA,
    body: { id: 'goal-1', title: 'Maths 2h', subjectId: 'subj-mathematics', targetMinutes: 120, date: today, priority: 'High' },
  })
  check('create goal', r.status === 201)
  check('goal progress derived 55/120', Math.abs(r.json.goal.actualMinutes - 55) < 0.01, JSON.stringify(r.json.goal))
  r = await call('GET', `/goals?date=${today}`, { cookie: cookieA })
  check('goals date filter + progress', r.json.goals.length === 1 && Math.abs(r.json.goals[0].progress - (55 / 120) * 100) < 0.1)

  console.log('Subjects + tasks')
  r = await call('POST', '/subjects', { cookie: cookieA, body: { id: 'subj-hindi', name: 'Hindi', icon: 'Languages', color: '#db2777' } })
  check('create subject', r.status === 201)
  r = await call('POST', '/subjects', { cookie: cookieA, body: { name: 'hindi' } })
  check('duplicate subject name (case-insensitive) -> 409', r.status === 409)
  r = await call('POST', '/tasks', {
    cookie: cookieA,
    body: { id: 'task-1', title: 'Revise algebra', subjectId: 'subj-hindi', dueDate: today, priority: 'High', status: 'Pending' },
  })
  check('create task', r.status === 201)
  r = await call('PUT', '/tasks/task-1', {
    cookie: cookieA,
    body: { title: 'Revise algebra', subjectId: 'subj-hindi', dueDate: today, status: 'Completed' },
  })
  check('complete task sets completedAt', r.json.task.status === 'Completed' && !!r.json.task.completedAt)
  r = await call('GET', '/tasks?status=Completed', { cookie: cookieA })
  check('task status filter', r.json.tasks.length === 1)
  r = await call('DELETE', '/subjects/subj-hindi', { cookie: cookieA })
  check('subject delete reassigns task to Other', r.status === 200 && r.json.reassigned === 1)
  r = await call('GET', '/tasks', { cookie: cookieA })
  check('task now on Other', r.json.tasks[0].subjectId === 'subj-other')
  r = await call('GET', '/sessions/sess-1', { cookie: cookieA })
  check('session history preserved', r.json.session.subjectName === 'Mathematics')

  console.log('Analytics')
  const tz = -new Date().getTimezoneOffset()
  r = await call('GET', `/analytics/overview?tzOffsetMinutes=${tz}`, { cookie: cookieA })
  check('overview total 55m (skipped excluded)', r.json.overview.totalMinutes === 55, JSON.stringify(r.json.overview))
  check('overview sessions 2', r.json.overview.completedSessions === 2)
  r = await call('GET', `/analytics/trends?tzOffsetMinutes=${tz}`, { cookie: cookieA })
  check('trends has today 55m', r.json.days.some((d) => d.date === today && d.minutes === 55) || r.json.days.at(-1).minutes === 55)
  r = await call('GET', `/analytics/subjects?tzOffsetMinutes=${tz}`, { cookie: cookieA })
  const maths = r.json.subjects.find((s) => s.subject.id === 'subj-mathematics')
  check('subject analytics maths 55m', maths && maths.totalMinutes === 55)
  r = await call('GET', `/analytics/heatmap?tzOffsetMinutes=${tz}`, { cookie: cookieA })
  check('heatmap days present', Array.isArray(r.json.days) && r.json.days.length >= 28)
  r = await call('GET', `/analytics/productivity?tzOffsetMinutes=${tz}`, { cookie: cookieA })
  check('productivity insufficient data (<3 sessions)', r.json.productivity.score === null)

  console.log('Migration idempotency')
  const migrateBody = {
    subjects: [{ id: 'subj-local', name: 'Local Subject', icon: 'Brain', color: '#059669' }],
    goals: [{ id: 'goal-local', title: 'Local goal', subjectId: 'subj-local', targetMinutes: 60, date: today }],
    tasks: [{ id: 'task-local', title: 'Local task', subjectId: 'subj-local', dueDate: today, status: 'Pending' }],
    sessions: [{
      id: 'sess-local', subjectId: 'subj-local', subjectName: 'Local Subject', type: 'Custom',
      plannedDurationMs: 1800000, actualDurationMs: 1800000,
      startedAt: new Date(Date.now() - 1800000).toISOString(), endedAt: new Date().toISOString(), status: 'completed',
    }],
  }
  r = await call('POST', '/migrate', { cookie: cookieA, body: migrateBody })
  check('migration imports 1 each', r.json.counts.sessions.imported === 1 && r.json.counts.goals.imported === 1 &&
    r.json.counts.tasks.imported === 1 && r.json.counts.subjects.imported === 1, JSON.stringify(r.json.counts))
  r = await call('POST', '/migrate', { cookie: cookieA, body: migrateBody })
  check('migration re-run imports 0', r.json.counts.sessions.imported === 0 && r.json.counts.goals.imported === 0 &&
    r.json.counts.tasks.imported === 0 && r.json.counts.subjects.imported === 0)
  r = await call('GET', `/analytics/productivity?tzOffsetMinutes=${tz}`, { cookie: cookieA })
  check('productivity score now computed (3 sessions)', typeof r.json.productivity.score === 'number',
    JSON.stringify(r.json.productivity))

  console.log('User isolation')
  r = await call('POST', '/auth/register', { body: { name: 'User B', email: 'b@test.dev', password: 'secret2', confirmPassword: 'secret2' } })
  const cookieB = r.cookie
  for (const [method, path, body] of [
    ['GET', '/sessions/sess-1'], ['PUT', '/sessions/sess-1', sessionBody], ['DELETE', '/sessions/sess-1'],
    ['PUT', '/goals/goal-1', { title: 'x', date: today, targetMinutes: 10 }], ['DELETE', '/goals/goal-1'],
    ['PUT', '/tasks/task-1', { title: 'x', dueDate: today }], ['DELETE', '/tasks/task-1'],
    ['DELETE', '/subjects/subj-local'],
  ]) {
    const res = await call(method, path, { cookie: cookieB, body })
    check(`B cannot ${method} A's ${path} -> 404`, res.status === 404, `got ${res.status}`)
  }
  r = await call('GET', '/sessions', { cookie: cookieB })
  check('B sees zero sessions', r.json.sessions.length === 0)

  console.log('Profile + logout')
  r = await call('PUT', '/users/profile', { cookie: cookieA, body: { name: 'Aftab Test' } })
  check('profile update', r.json.user.name === 'Aftab Test' && noHash(r.json))
  r = await call('POST', '/auth/logout', { cookie: cookieA })
  check('logout ok', r.status === 200)
  r = await call('POST', '/auth/login', { body: { email: 'a@test.dev', password: 'secret1' } })
  check('login again', r.status === 200 && !!r.cookie)
  r = await call('DELETE', '/sessions/sess-3', { cookie: r.cookie })
  check('delete session', r.status === 200)

  console.log('Phase 7 pure gamification engine')
  const { levelForXp, computeGamificationState, zonedDateKey } = await import('../utils/gamification.js')
  check('tz boundary 19:00Z is next day IST', zonedDateKey('2026-12-18T19:00:00.000Z', 'Asia/Kolkata') === '2026-12-19')
  check('same instant is Dec 18 UTC', zonedDateKey('2026-12-18T19:00:00.000Z', 'UTC') === '2026-12-18')
  check('level thresholds', levelForXp(0).level === 1 && levelForXp(99).level === 1 &&
    levelForXp(100).level === 2 && levelForXp(249).level === 2 && levelForXp(250).level === 3 &&
    levelForXp(500).level === 4 && levelForXp(1000).level === 5 && levelForXp(2000).level === 6 &&
    levelForXp(2000).nextLevel === null && levelForXp(2000).progressPct === 100)
  check('level progress halfway L1->L2', levelForXp(50).progressPct === 50 && levelForXp(50).xpToNext === 50)
  const pureSession = (id, date, minutes, extra = {}) => ({
    clientId: id, status: 'completed', mode: 'pomodoro', subjectClientId: 'subj-mathematics',
    subjectName: 'Mathematics', actualDuration: minutes * 60000,
    endTime: `${date}T06:30:00.000Z`, ...extra,
  })
  let pure = computeGamificationState({
    timezone: 'Asia/Kolkata', now: new Date('2026-12-19T06:30:00.000Z'), dailyStudyTarget: 120,
    sessions: [
      pureSession('p1', '2026-12-17', 25), pureSession('p2', '2026-12-18', 25),
      pureSession('p2', '2026-12-18', 25), // duplicate clientId
      pureSession('p3', '2026-12-19', 25, { status: 'skipped' }),
      pureSession('p4', '2026-12-19', 5, { mode: 'shortBreak' }),
    ],
    goals: [],
  })
  check('pure: streak from yesterday, dup/skipped/break excluded',
    pure.streak.current === 2 && pure.streak.longest === 2 &&
    pure.streak.totalActiveDays === 2 && pure.metrics.completedSessions === 2,
    JSON.stringify(pure.streak))
  pure = computeGamificationState({
    timezone: 'Asia/Kolkata', now: new Date('2026-12-20T06:30:00.000Z'), dailyStudyTarget: 120,
    sessions: [pureSession('pw1', '2026-12-14', 840)], goals: [],
  })
  check('pure: perfect week via daily target fallback (120x7)', pure.perfectWeeks.includes('2026-12-14'))
  pure = computeGamificationState({
    timezone: 'Asia/Kolkata', now: new Date('2026-12-20T06:30:00.000Z'), dailyStudyTarget: 120,
    sessions: [pureSession('pw1', '2026-12-14', 840)],
    goals: [{ clientId: 'g1', date: '2026-12-15', targetMinutes: 1000, subjectClientId: 'subj-mathematics' }],
  })
  check('pure: week goals replace daily-target threshold', pure.perfectWeeks.length === 0)

  console.log('Phase 7 streaks / XP / achievements (User C)')
  const istToday = zonedDateKey(new Date(), 'Asia/Kolkata')
  const addDays = (key, n) => {
    const d = new Date(`${key}T00:00:00.000Z`); d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
  }
  const apiSession = (id, date, minutes, extra = {}) => ({
    id, subjectId: 'subj-mathematics', subjectName: 'Mathematics', type: 'Pomodoro', mode: 'pomodoro',
    plannedDurationMs: minutes * 60000, actualDurationMs: minutes * 60000,
    startedAt: new Date(new Date(`${date}T06:30:00.000Z`).getTime() - minutes * 60000).toISOString(),
    endedAt: `${date}T06:30:00.000Z`, status: 'completed', ...extra,
  })
  r = await call('POST', '/auth/register', { body: { name: 'User C', email: 'c@test.dev', password: 'secret3', confirmPassword: 'secret3' } })
  const cookieC = r.cookie
  check('publicUser includes avatar + createdAt', r.json.user.avatar === 'default' && !!r.json.user.createdAt)
  for (const [id, date] of [['c-2', addDays(istToday, -2)], ['c-1', addDays(istToday, -1)],
    ['c-today-1', istToday], ['c-today-2', istToday]]) {
    await call('POST', '/sessions', { cookie: cookieC, body: apiSession(id, date, 25) })
  }
  await call('POST', '/sessions', { cookie: cookieC, body: apiSession('c-skip', istToday, 25, { status: 'skipped' }) })
  await call('POST', '/sessions', { cookie: cookieC, body: apiSession('c-break', istToday, 5, { mode: 'shortBreak' }) })
  r = await call('GET', '/streaks', { cookie: cookieC })
  check('streak 3 consecutive, multi-session day counted once',
    r.json.streak.current === 3 && r.json.streak.longest === 3 && r.json.streak.totalActiveDays === 3,
    JSON.stringify(r.json.streak))
  check('streak calendar 84 days ending today IST',
    r.json.streak.calendar.length === 84 && r.json.streak.calendar.at(-1).date === istToday &&
    r.json.streak.calendar.at(-1).sessions === 2 && r.json.streak.calendar.at(-1).minutes === 50)
  r = await call('GET', '/streaks/calendar?days=7', { cookie: cookieC })
  check('calendar ?days=7', r.json.calendar.length === 7 && r.json.calendar.at(-1).date === istToday)
  r = await call('GET', '/streaks/calendar?days=0', { cookie: cookieC })
  check('calendar days=0 -> 400', r.status === 400)
  r = await call('GET', '/gamification', { cookie: cookieC })
  check('XP 70 = 4 sessions x10 + streak3 30 (skipped/break earn nothing)',
    r.json.summary.xp.total === 70 && r.json.summary.xp.level === 1, JSON.stringify(r.json.summary.xp))
  const ach = (list, id) => list.find((a) => a.id === id)
  check('achievements: first-step + warrior-3 + first-hour unlocked, champion-7 locked 3/7',
    ach(r.json.summary.achievements, 'first-step').unlocked &&
    ach(r.json.summary.achievements, 'warrior-3').unlocked &&
    ach(r.json.summary.achievements, 'first-hour').unlocked &&
    !ach(r.json.summary.achievements, 'champion-7').unlocked &&
    ach(r.json.summary.achievements, 'champion-7').current === 3 &&
    r.json.summary.achievements.length === 14)
  r = await call('POST', '/goals', {
    cookie: cookieC,
    body: { id: 'c-goal', title: 'Maths 50m', subjectId: 'subj-mathematics', targetMinutes: 50, date: istToday },
  })
  check('goal create sync: goal-getter + perfect-week unlocked, level up to 2',
    r.json.newlyUnlocked.includes('goal-getter') && r.json.newlyUnlocked.includes('perfect-week') &&
    r.json.levelUp?.to === 2 && r.json.gamification.xp.total === 145, JSON.stringify(r.json.gamification))
  r = await call('POST', '/sessions', { cookie: cookieC, body: apiSession('c-today-3', istToday, 25) })
  check('5th session unlocks focus-starter, XP 155',
    r.json.newlyUnlocked.includes('focus-starter') && r.json.gamification.xp.total === 155)
  r = await call('GET', '/gamification', { cookie: cookieC })
  const xpFirst = r.json.summary.xp.total
  const ledgerKeys = r.json.summary.xp.ledger.map((x) => x.rewardKey)
  check('gamification contract shape', xpFirst === 155 && r.json.summary.xp.levelName === 'Learner' &&
    r.json.summary.xp.nextLevelXp === 250 && Array.isArray(r.json.summary.preferences.preferredSubjects) &&
    r.json.summary.weeklySummary.mostProductiveSubject === 'Mathematics' &&
    r.json.summary.weeklySummary.xpEarned === 155 &&
    r.json.summary.weeklySummary.achievementsUnlocked === 6 &&
    r.json.summary.weeklySummary.goalCompletionRate === 100 &&
    Array.isArray(r.json.summary.newlyUnlocked), JSON.stringify(r.json.summary.weeklySummary))
  check('ledger 8 unique keys', ledgerKeys.length === 8 && new Set(ledgerKeys).size === 8, ledgerKeys.join(','))
  r = await call('GET', '/gamification', { cookie: cookieC })
  check('re-sync no XP/achievement duplicates',
    r.json.summary.xp.total === xpFirst && r.json.summary.xp.ledger.length === 8 &&
    r.json.summary.newlyUnlocked.length === 0 &&
    r.json.summary.achievements.filter((a) => a.unlocked).length === 6)
  r = await call('GET', '/achievements/progress', { cookie: cookieC })
  check('achievements/progress shape', r.json.progress.length === 14 && r.json.unlockedCount === 6 && r.json.totalCount === 14)
  r = await call('GET', '/achievements', { cookie: cookieC })
  check('achievements list, unlockedAt set only when unlocked',
    !!ach(r.json.achievements, 'warrior-3').unlockedAt && ach(r.json.achievements, 'legend-30').unlockedAt === null)

  console.log('Phase 7 timezone boundary (fresh user)')
  r = await call('POST', '/auth/register', { body: { name: 'User TZ', email: 'tz@test.dev', password: 'secret4', confirmPassword: 'secret4' } })
  const cookieTZ = r.cookie
  await call('POST', '/sessions', {
    cookie: cookieTZ,
    body: {
      id: 'tz-1', subjectId: 'subj-mathematics', subjectName: 'Mathematics', type: 'Pomodoro', mode: 'pomodoro',
      plannedDurationMs: 1500000, actualDurationMs: 1500000,
      startedAt: '2026-12-18T18:35:00.000Z', endedAt: '2026-12-18T19:00:00.000Z', status: 'completed',
    },
  })
  r = await call('GET', '/streaks', { cookie: cookieTZ })
  check('session 2026-12-18T19:00Z counts as Dec 19 IST',
    r.json.streak.activeDates.includes('2026-12-19') && !r.json.streak.activeDates.includes('2026-12-18'),
    JSON.stringify(r.json.streak.activeDates))

  console.log('Phase 7 notifications (User C)')
  r = await call('GET', '/notifications', { cookie: cookieC })
  const notifCount = r.json.notifications.length
  const notifTypes = new Set(r.json.notifications.map((n) => n.type))
  check('notifications include achievement/level/streak/goal/session, unreadCount matches',
    ['achievement', 'level', 'streak', 'goal', 'session'].every((t) => notifTypes.has(t)) &&
    r.json.unreadCount === notifCount, [...notifTypes].join(','))
  r = await call('GET', '/notifications?type=session', { cookie: cookieC })
  check('session notifications only for 5 completed creates (not skipped/break/history)',
    r.json.notifications.length === 5, JSON.stringify(r.json.notifications.length))
  r = await call('GET', '/notifications', { cookie: cookieC })
  check('notification re-sync creates no duplicates', r.json.notifications.length === notifCount)
  const firstNotif = r.json.notifications[0]
  r = await call('PATCH', `/notifications/${firstNotif.id}/read`, { cookie: cookieC })
  check('mark one read', r.status === 200 && r.json.notification.read === true && r.json.unreadCount === notifCount - 1)
  r = await call('GET', '/notifications?unread=true', { cookie: cookieC })
  check('unread filter', r.json.notifications.length === notifCount - 1 && r.json.notifications.every((n) => !n.read))
  r = await call('PATCH', '/notifications/read-all', { cookie: cookieC })
  check('read-all', r.status === 200 && r.json.unreadCount === 0)
  r = await call('DELETE', `/notifications/${firstNotif.id}`, { cookie: cookieC })
  check('delete notification', r.status === 200)
  r = await call('GET', '/notifications', { cookie: cookieC })
  check('deleted notification not resurrected by sync',
    r.json.notifications.length === notifCount - 1 && !r.json.notifications.some((n) => n.id === firstNotif.id))
  // Append-only XP: un-achieving the goal and deleting a session claw nothing back.
  r = await call('PUT', '/goals/c-goal', {
    cookie: cookieC,
    body: { title: 'Maths 50m', subjectId: 'subj-mathematics', targetMinutes: 200, date: istToday },
  })
  check('goal update syncs, XP unchanged after un-achieving', r.json.gamification.xp.total === 155)
  await call('DELETE', '/sessions/c-today-3', { cookie: cookieC })
  r = await call('GET', '/gamification', { cookie: cookieC })
  check('session deletion never claws back XP or achievements',
    r.json.summary.xp.total === 155 && ach(r.json.summary.achievements, 'focus-starter').unlocked)

  console.log('Phase 7 preferences / profile / reminders (Users D + E)')
  r = await call('POST', '/auth/register', { body: { name: 'User D', email: 'd@test.dev', password: 'secret5', confirmPassword: 'secret5' } })
  const cookieD = r.cookie
  r = await call('POST', '/auth/register', { body: { name: 'User E', email: 'e@test.dev', password: 'secret6', confirmPassword: 'secret6' } })
  const cookieE = r.cookie
  r = await call('GET', '/user/preferences', { cookie: cookieD })
  check('preferences defaults', r.json.preferences.timezone === 'Asia/Kolkata' &&
    r.json.preferences.theme === 'system' && r.json.preferences.dailyStudyTarget === 120 &&
    r.json.preferences.timerPreferences.focus === 25 &&
    r.json.preferences.notificationPreferences.master === true &&
    r.json.preferences.avatar === 'default')
  r = await call('PUT', '/user/preferences', {
    cookie: cookieD,
    body: {
      theme: 'dark', accentColor: '#059669', dailyStudyTarget: 90,
      timerPreferences: { focus: 50, longBreakInterval: 3 },
      notificationPreferences: { achievements: false },
      preferredSubjects: ['Mathematics'], dateFormat: 'YYYY-MM-DD', clockFormat: '24h',
      avatar: 'preset-fox',
    },
  })
  check('preferences update (partial nested merge)', r.status === 200 &&
    r.json.preferences.theme === 'dark' && r.json.preferences.timerPreferences.focus === 50 &&
    r.json.preferences.timerPreferences.shortBreak === 5 &&
    r.json.preferences.notificationPreferences.achievements === false &&
    r.json.preferences.notificationPreferences.master === true)
  r = await call('GET', '/users/preferences', { cookie: cookieD })
  check('preferences persist + /users alias', r.json.preferences.dailyStudyTarget === 90 &&
    r.json.preferences.avatar === 'preset-fox' && r.json.preferences.clockFormat === '24h' &&
    r.json.preferences.preferredSubjects[0] === 'Mathematics')
  for (const [label, body] of [
    ['invalid timezone', { timezone: 'Mars/Olympus' }],
    ['invalid theme', { theme: 'neon' }],
    ['invalid daily target', { dailyStudyTarget: 0 }],
    ['invalid clock format', { clockFormat: '13h' }],
  ]) {
    const res = await call('PUT', '/user/preferences', { cookie: cookieD, body })
    check(`preferences ${label} -> 400`, res.status === 400, `got ${res.status}`)
  }
  r = await call('PUT', '/user/profile', { cookie: cookieD, body: { name: 'User D2', avatar: 'preset-owl' } })
  check('profile name + avatar update', r.json.user.name === 'User D2' && r.json.user.avatar === 'preset-owl')
  r = await call('GET', '/auth/me', { cookie: cookieD })
  check('me reflects avatar + createdAt', r.json.user.avatar === 'preset-owl' && !!r.json.user.createdAt)
  r = await call('PUT', '/user/profile', { cookie: cookieD, body: { email: 'e@test.dev' } })
  check('profile email taken by another user -> 409', r.status === 409)
  r = await call('PUT', '/users/profile', { cookie: cookieD, body: { email: 'd2@test.dev' } })
  check('profile email change via /users alias', r.status === 200 && r.json.user.email === 'd2@test.dev')

  // Preference suppression: achievements off -> unlock happens, notification does not.
  await call('POST', '/sessions', { cookie: cookieD, body: apiSession('d-1', istToday, 25) })
  r = await call('GET', '/achievements', { cookie: cookieD })
  check('achievement still unlocks when its notifications are off',
    ach(r.json.achievements, 'first-step').unlocked)
  r = await call('GET', '/notifications?type=achievement', { cookie: cookieD })
  check('achievement notification suppressed by preference', r.json.notifications.length === 0)
  r = await call('GET', '/notifications?type=session', { cookie: cookieD })
  check('session notification still created (master on)', r.json.notifications.length === 1)
  await call('PUT', '/user/preferences', { cookie: cookieD, body: { notificationPreferences: { master: false } } })
  await call('POST', '/sessions', { cookie: cookieD, body: apiSession('d-2', istToday, 25) })
  r = await call('GET', '/notifications?type=session', { cookie: cookieD })
  check('master off suppresses session notification', r.json.notifications.length === 1)
  await call('PUT', '/user/preferences', {
    cookie: cookieD, body: { notificationPreferences: { master: true, achievements: true } },
  })
  r = await call('GET', '/notifications?type=achievement', { cookie: cookieD })
  check('re-enabling preference surfaces the achievement notification', r.json.notifications.length >= 1)

  for (const [label, body] of [
    ['bad time', { title: 'X', reminderTime: '25:00' }],
    ['bad type', { title: 'X', reminderTime: '07:00', reminderType: 'alarm' }],
    ['bad activeDays', { title: 'X', reminderTime: '07:00', activeDays: [7] }],
    ['bad timezone', { title: 'X', reminderTime: '07:00', timezone: 'Nowhere/Special' }],
    ['missing title', { reminderTime: '07:00' }],
  ]) {
    const res = await call('POST', '/reminders', { cookie: cookieD, body })
    check(`reminder ${label} -> 400`, res.status === 400, `got ${res.status}`)
  }
  r = await call('POST', '/reminders', {
    cookie: cookieD,
    body: {
      title: 'Morning study', message: 'Start with Mathematics', reminderType: 'daily-study',
      reminderTime: '00:00', activeDays: [0, 1, 2, 3, 4, 5, 6], enabled: true, timezone: 'Asia/Kolkata',
    },
  })
  check('reminder create shape', r.status === 201 && r.json.reminder.reminderTime === '00:00' &&
    r.json.reminder.lastFiredDate === null && !!r.json.reminder.id)
  const reminderId = r.json.reminder.id
  r = await call('GET', '/notifications?type=reminder', { cookie: cookieD })
  check('due reminder fires a notification', r.json.notifications.length === 1)
  r = await call('GET', '/notifications?type=reminder', { cookie: cookieD })
  check('reminder notification deduped on re-sync', r.json.notifications.length === 1)
  r = await call('GET', '/reminders', { cookie: cookieD })
  check('reminder lastFiredDate recorded (IST today)',
    r.json.reminders[0].lastFiredDate === istToday, JSON.stringify(r.json.reminders[0]))
  r = await call('POST', '/reminders', {
    cookie: cookieD,
    body: { title: 'Disabled one', reminderTime: '00:00', activeDays: [0, 1, 2, 3, 4, 5, 6], enabled: false },
  })
  const disabledReminderId = r.json.reminder.id
  r = await call('GET', '/notifications?type=reminder', { cookie: cookieD })
  check('disabled reminder does not fire', r.json.notifications.length === 1)
  r = await call('PUT', `/reminders/${reminderId}`, { cookie: cookieD, body: { title: 'Morning study v2' } })
  check('reminder update', r.status === 200 && r.json.reminder.title === 'Morning study v2' &&
    r.json.reminder.reminderTime === '00:00')
  r = await call('DELETE', `/reminders/${disabledReminderId}`, { cookie: cookieD })
  check('reminder delete', r.status === 200)
  r = await call('GET', '/reminders', { cookie: cookieD })
  check('reminder list after delete', r.json.reminders.length === 1)

  // Task-due + weekly-report notifications.
  await call('POST', '/tasks', { cookie: cookieD, body: { id: 'd-task-today', title: 'Due today', subjectId: 'subj-mathematics', dueDate: istToday, status: 'Pending' } })
  await call('POST', '/tasks', { cookie: cookieD, body: { id: 'd-task-tomorrow', title: 'Due tomorrow', subjectId: 'subj-mathematics', dueDate: addDays(istToday, 1), status: 'Pending' } })
  await call('POST', '/tasks', { cookie: cookieD, body: { id: 'd-task-done', title: 'Done today', subjectId: 'subj-mathematics', dueDate: istToday, status: 'Completed' } })
  r = await call('GET', '/notifications?type=task', { cookie: cookieD })
  check('task-due notifications for today+tomorrow pending only', r.json.notifications.length === 2,
    JSON.stringify(r.json.notifications.map((n) => n.title)))
  const monday = addDays(istToday, -((new Date(`${istToday}T00:00:00.000Z`).getUTCDay() + 6) % 7))
  await call('POST', '/sessions', { cookie: cookieD, body: apiSession('d-prev-week', addDays(monday, -7), 30) })
  r = await call('GET', '/notifications?type=weekly-report', { cookie: cookieD })
  check('weekly-report notification for previous week with activity', r.json.notifications.length === 1)
  r = await call('GET', '/notifications?type=weekly-report', { cookie: cookieD })
  check('weekly-report deduped', r.json.notifications.length === 1)

  console.log('Phase 7 isolation + unauthenticated')
  r = await call('GET', '/notifications', { cookie: cookieD })
  const dNotifId = r.json.notifications[0].id
  for (const [method, path, body] of [
    ['PUT', `/reminders/${reminderId}`, { title: 'Hijack' }],
    ['DELETE', `/reminders/${reminderId}`],
    ['PATCH', `/notifications/${dNotifId}/read`],
    ['DELETE', `/notifications/${dNotifId}`],
    ['PATCH', '/notifications/not-a-real-id/read'],
    ['DELETE', '/reminders/not-a-real-id'],
  ]) {
    const res = await call(method, path, { cookie: cookieE, body })
    check(`E cannot ${method} D's ${path} -> 404`, res.status === 404, `got ${res.status}`)
  }
  r = await call('GET', '/gamification', { cookie: cookieE })
  check('E gamification is own empty state (no leaderboard leak)',
    r.json.summary.xp.total === 0 && r.json.summary.achievements.every((a) => !a.unlocked) &&
    r.json.summary.streak.current === 0)
  r = await call('GET', '/reminders', { cookie: cookieE })
  check('E sees zero reminders', r.json.reminders.length === 0)
  for (const [method, path, body] of [
    ['GET', '/streaks'], ['GET', '/streaks/calendar'], ['GET', '/achievements'],
    ['GET', '/achievements/progress'], ['GET', '/gamification'], ['GET', '/notifications'],
    ['GET', '/reminders'], ['GET', '/user/preferences'], ['GET', '/users/preferences'],
    ['PUT', '/user/profile', { name: 'X' }],
    ['PUT', '/user/change-password', { currentPassword: 'x', newPassword: 'longenough1' }],
    ['POST', '/reminders', { title: 'X', reminderTime: '07:00' }],
    ['PATCH', '/notifications/read-all'],
  ]) {
    const res = await call(method, path, { body })
    check(`unauthenticated ${method} ${path} -> 401`, res.status === 401, `got ${res.status}`)
  }

  console.log('Phase 7 change password (User D)')
  r = await call('PUT', '/user/change-password', {
    cookie: cookieD, body: { currentPassword: 'wrong-pass', newPassword: 'newsecret9' },
  })
  check('wrong current password -> 401', r.status === 401)
  r = await call('PUT', '/user/change-password', {
    cookie: cookieD, body: { currentPassword: 'secret5', newPassword: 'short' },
  })
  check('new password under 8 chars -> 400', r.status === 400)
  r = await call('PUT', '/user/change-password', {
    cookie: cookieD, body: { currentPassword: 'secret5', newPassword: 'newsecret9' },
  })
  check('change password ok, no hash leaked', r.status === 200 && noHash(r.json))
  r = await call('POST', '/auth/login', { body: { email: 'd2@test.dev', password: 'secret5' } })
  check('old password no longer works', r.status === 401)
  r = await call('POST', '/auth/login', { body: { email: 'd2@test.dev', password: 'newsecret9' } })
  check('new password works', r.status === 200 && !!r.cookie)


  server.close()
  await mongoose.disconnect()
  mongod.kill()
  console.log(`\n${passed} passed, ${failed} failed`)
  process.exit(failed ? 1 : 0)
}

main().catch((err) => { console.error(err); mongod.kill(); process.exit(1) })
