# FocusFlow – Productivity Analytics Platform

**Study Smarter. Stay Focused. Grow Better.**

A premium, responsive SaaS-style productivity dashboard for students to track study
time, manage daily goals, and analyse productivity. Built phase by phase as a
full-stack (MERN) portfolio project.

## Phase 1 scope

Frontend foundation: React + Vite + JavaScript, Tailwind CSS, shadcn/ui-style
components, Lucide icons, Recharts, React Router DOM. Collapsible sidebar + mobile
drawer, top navbar with search / notifications / theme switcher / avatar menu.
Pages: Overview, My Goals, Analytics, Weekly Reports, Achievements, Settings,
Help & Support. Light/dark mode persisted in `localStorage`. Responsive at
1440 / 1280 / 768 / 375 px with no horizontal overflow.

## Phase 2 scope — Advanced Study Timer & Session Management

The Study Timer page is now a complete, functional workspace:

- **Four modes:** Pomodoro (25 min focus), Short Break (5 min), Long Break
  (15 min, automatically suggested after every 4 completed focus sessions),
  and Custom Timer (15/30/45/60/90 min presets or hours + minutes input,
  validated 1 min – 12 h, `HH:MM:SS` display for 1 h+).
- **Controls:** Start, Pause, Resume, Reset, Skip. Cycle dots (0–4) under the
  circular progress ring. Switching modes mid-session asks for confirmation.
- **Timestamp-based countdown:** while running, the timer stores an absolute
  `endAt` timestamp and always derives `remaining = endAt - Date.now()`. The
  interval only triggers re-renders, so an inactive/throttled browser tab
  cannot make the timer drift. Returning to the tab (or reloading) shows the
  correct remaining time; a timer that expired while away completes exactly
  once and saves its session a single time.
- **Persistence:** timer state (mode, status, `endAt`/remaining, cycle count,
  subject, custom duration, settings) and study sessions live in
  `localStorage` (`focusflow-timer-v1`, `focusflow-sessions-v1`). Reloading
  mid-session restores the timer correctly, running or paused.
- **Session management:** completed focus/custom sessions are saved with
  subject, type, planned vs actual duration, start/end times and status.
  Skipped sessions (after ≥5 s of focus) are recorded as `skipped` but never
  counted in study stats; Reset saves nothing; breaks are never recorded.
  The page shows today's focus time, sessions today, cycle progress, all-time
  focus, and a saved-session history with per-session delete and clear-all
  (with confirmation). Subjects can be added and persist.
- **Completion feedback:** WebAudio chime (no audio file, toggleable), in-app
  toast, optional browser Notification (permission requested only from the
  settings toggle), and an optional auto-start-next setting (default off).
- **Service layer:** all session storage goes through
  `client/src/services/sessionService.js` (Promise-returning functions) and
  timer storage through `client/src/services/timerStorage.js`; the engine is
  `client/src/hooks/useTimer.js`. Phase 6 can swap the localStorage internals
  for MongoDB API calls without touching the UI.

**Not yet:** MongoDB, JWT authentication, backend APIs, deployment. Those come
in later phases (backend/database integration is planned for Phase 6).

> **Demo vs real data (updated in Phase 3):** Overview goals/tasks/sessions,
> My Goals and Study Timer show the user's real records from this browser.
> Analytics, Reports, Achievements, the Overview weekly chart/insights and
> the demo user “Alex Morgan” still use Phase 1 sample data from
> `client/src/data/demoData.js`, labelled as demo. The two are never mixed.

## Run it

```bash
cd client
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # production build into client/dist
npm run preview    # preview build at http://127.0.0.1:4173
```

The `server/` folder is an empty, prepared structure (`config/ controllers/ models/
routes/ middleware/ utils/` + placeholder `server.js`). It is not run yet.

## Architecture

```
focusflow/
├── client/                  # React frontend
│   ├── public/              # favicon
│   └── src/
│       ├── components/      # layout/ dashboard/ charts/ ui/ (shadcn-style)
│       ├── pages/           # one file per route (Timer.jsx = Phase 2 workspace)
│       ├── context/         # theme + toast provider
│       ├── hooks/           # useLocalStorage, useTimer (timer engine)
│       ├── services/        # sessionService + timerStorage (Phase 6 API swap point)
│       ├── data/            # demoData.js (Phase 1 sample data, labelled demo)
│       └── utils/           # cn(), time formatters, completion sound
├── server/                  # Express + MongoDB structure (later phases)
├── LEARNING.md              # Hinglish concept notes (Phase 1 + Phase 2)
└── screenshots/             # verification screenshots
```

## What comes next

Later phases add goals/analytics wired to real data, then backend foundations:
Express API, MongoDB/Mongoose models (User, Goal, StudySession), JWT
authentication, and replacing `demoData.js` + localStorage with per-user API data.

## Phase 3 — Daily Goals, Subjects & Study Tasks

- **Goals page** (`/goals`): header with Add Goal / Add Subject, four dynamic
  stat cards for today (Total Daily Target, Completed Study Time, Remaining
  Study Time, Goal Completion %), goal cards with target/actual/remaining/
  progress bar/state badge (Not Started / In Progress / Goal Achieved /
  Overdue), create/edit/delete (confirm)/duplicate/view-details, search +
  subject/priority/date/status filters + newest/progress/target sorts.
- **Derived progress (single source of truth):** goal progress is never
  stored or typed in. Actual minutes are computed from completed focus
  sessions in `sessionService` matching the goal's subject and local date
  (session date = local date of `endedAt`). Breaks, skipped/incomplete
  sessions and duplicate session ids never count. A goal cannot be manually
  marked complete before its target is actually studied; "Goal Achieved" is
  derived. Daily completed time comes straight from sessions, so multiple
  goals for one subject cannot double-count study time (they do share the
  same actual minutes, by design).
- **Subjects:** seeded once (seed flag — deleted defaults do not resurrect):
  Mathematics, Physics, Chemistry, Programming, English, Other. Add/edit/
  delete with Lucide icon + color pickers, activate/deactivate, per-subject
  stats (goals, focused time, tasks), filter goals by subject. Phase 2
  custom timer subjects migrate in automatically; the timer selector uses
  this same managed list. Subjects have stable ids — goals/sessions store
  `subjectId` (+ name snapshot on sessions), so renames are safe; legacy
  Phase 2 sessions match by normalized name.
  **Deletion strategy:** goals/tasks referencing a deleted subject are
  reassigned to "Other" (recreated if needed); deleting "Other" is blocked
  while anything references it. Historical sessions are never touched.
- **Study tasks:** separate checklist inside My Goals — title, description,
  subject, due date, priority, status (Pending/In Progress/Completed),
  completedAt. Add/edit/delete, complete/reopen/start, search, status/subject
  filters, deadline/priority/newest sorts, and Today's/Upcoming/Overdue/
  Completed category tabs (overdue is rose-highlighted, never confused with
  completed goals). Tasks complete manually; goals do not.
- **Stopwatch** (reconciling the Phase 3 prompt, which assumed it existed):
  count-up mode on the Timer page, timestamp-based, start/pause/resume/reset.
  Time counts toward goals **only** when explicitly saved via "Save as focus
  session" (stored as a completed `Stopwatch` session); discarded/unsaved
  stopwatch time is never recorded.
- **Calendar:** monthly view, prev/next navigation, today highlighted,
  color-coded goal dots (achieved/pending/overdue) + task markers, click a
  date to see that day's goals/tasks and add a goal for that date.
- **Templates:** Daily 2h / 4h / 6h, Exam Preparation, Coding Practice —
  selecting one opens a customizable preview (title/subject/minutes/priority/
  date, add/remove rows); goals are created only on save.
- **Dashboard integration:** Overview stat cards, today's goals, pending/
  completed/overdue task counts, subject-wise progress and recent sessions
  are now real (same source of truth as My Goals), with honest empty states.
  (Phase 4 later rewired the Weekly Activity chart and insights card to
  real analytics too — see below.)
- **Persistence:** `focusflow-goals-v1`, `focusflow-subjects-v1`,
  `focusflow-tasks-v1` in localStorage behind `services/plannerService.js`
  (Promise-returning; Phase 6 MongoDB swap point), hooks
  `usePlanner/useGoals/useSubjects/useTasks`, utils
  `goalUtils/taskUtils/subjectUtils`. Invalid/corrupt stored data is
  sanitized safely; ids are unique; session writes dispatch an event so
  goals/dashboard refresh live without reload.

**Not yet (after Phase 3):** MongoDB, Express APIs, JWT, weekly reports
wired to real data, deployment. Advanced analytics arrived in Phase 4.

## Phase 4 — Advanced Productivity Analytics & Insights

The Analytics page (`/analytics`) is now fully real — every number is
calculated from completed focus sessions + goals in localStorage. No mock
data, no hardcoded statistics. Overview's weekly chart and insights card
were also rewired to the same calculation engine, so Overview and Analytics
always agree. (Reports/Achievements remain clearly-labelled demo until
their phases.)

- **Filters:** date range (Last 7/30/90 days, This month, Custom with
  validation), subject, session type (Pomodoro/Custom/Stopwatch), and
  daily/weekly/monthly aggregation. Every metric respects the active
  filters. Two disclosed exceptions: the heatmap's month navigation and
  the weekly comparison (this week vs same days last week) are anchored to
  the calendar, but still respect subject/type filters.
- **KPIs:** total study time (+ vs previous period), average daily study,
  completed sessions, average session duration, goal completion rate,
  productivity score.
- **Charts:** study activity trends (bar/line/area switcher, goal target +
  previous-period + session-count series), subject donut + horizontal bars
  + stat cards with click-for-detail, monthly productivity heatmap
  (No 0m / Low 1–29m / Medium 30–89m / High 90m+), productive-hours chart
  with Early Morning 4–8 AM / Morning 8 AM–12 PM / Afternoon 12–5 PM /
  Evening 5–9 PM / Night 9 PM–4 AM groupings.
- **Consistency:** active/no-study days, current streak (an unfinished
  today does not break it), longest streak, average weekly study, days all
  daily goals were achieved, last-28-days strip.
- **Insights:** rule-based engine (week-over-week change, top subject, best
  period, goal days, average session, streak) plus labelled suggestions
  (skipped-session rate, weak subject, consistency). No external AI;
  insufficient data shows an honest empty state instead of invented claims.
- **CSV export:** analytics summary, subject-wise statistics, and daily
  study activity — always matching the active filters, with proper escaping.

### Metric definitions (exact)

- **Session date** = local date of `endedAt` (same as Phase 3 goal
  progress). **Productive hour** = local hour of `startedAt`; a session's
  full duration is attributed to its start hour/period. Weeks start Monday.
- **Average daily study** = total focused minutes ÷ calendar days in the
  selected range up to today. Rest days count in the denominator.
- **Goal completion rate** = achieved goals ÷ goals due in range
  (future-dated goals excluded). A goal is achieved when completed filtered
  sessions for its subject on its date reach the target (derived, Phase 3
  rule). With a session-type filter active, only that type counts.
- **Previous period** = equal-length period immediately before the selected
  range. Percentage change against a zero previous period shows
  "No previous data", never Infinity/NaN.
- **Weekly comparison** = Monday–today vs the same elapsed days last week,
  so a half-finished week is never compared against a full week.
- **Productivity score (0–100):** goal completion 40% + consistency
  (active days ÷ calendar days) 30% + session completion
  (completed ÷ (completed + skipped)) 20% + weekly target achievement
  (this week's actual ÷ this week's goal target, capped at 100) 10%.
  Factors with no basis (e.g. no goals due) have their weight redistributed
  across the rest, disclosed in the UI. Fewer than 3 completed sessions in
  range → "Not enough data" instead of a misleading score.
- Breaks are never recorded; skipped sessions never count as focused time
  (they only feed the session-completion factor and interruption insight).
  Duplicate session ids count once; invalid records are ignored.

### Calculation engine

Pure functions in `client/src/utils/analytics/`
(`calculateStudyTime`, `calculateStudyTrends`, `calculateSubjectStats`,
`calculateConsistency`, `calculateProductiveHours`,
`calculateWeeklyComparison`, `calculateProductivityScore`,
`generateInsights`, `exportCsv`) — one source of truth shared by Analytics
and Overview, memoized in components, unit-testable without the UI.
Phase 6 swaps the services for MongoDB APIs; these calculations stay.

**Not yet:** MongoDB, Express APIs, JWT, weekly report PDF / Reports and
Achievements wired to real data, deployment.

## Phase 5 — Weekly & Monthly Performance Reporting

The Reports page is now **Performance Reports** ("Your progress,
visualized."), calculated entirely from real sessions/goals/tasks through
the Phase 4 analytics engine (`utils/reports/reportUtils.js` builds one
report object; page, PDF, CSV, print and Overview all read from it).

- **Periods:** This Week, Last Week, Last 4 Weeks, This Month, Last Month,
  Custom Date Range (validated, max 366 days). Previous/next week
  navigation shifts the week anchor; next is disabled beyond the current
  week. Weeks start Monday; a session belongs to the local date of its
  `endedAt`.
- **Sections:** 6 summary cards (total focused time, completed sessions,
  average daily, goals achieved, goal completion rate, active days),
  Mon–Sun activity chart with goal-target and previous-period series
  (weekly buckets for long periods), week/period comparison, subject-wise
  report (donut + bars + table, most/least studied among subjects with
  data), daily breakdown with click-a-day detail (sessions/goals/tasks),
  consistency report with activity strip, real achievements (earned vs
  upcoming with progress), and rule-based insights with labelled
  suggestions.
- **Comparison fairness:** a partial current period is compared with the
  same elapsed length of the previous period, disclosed in the UI.
  Averages divide by elapsed calendar days, never active days only.
  Zero previous periods show "No previous data", never Infinity/NaN.
- **Achievements** are computed from actual records only: first session
  in period, period goal target reached, five active days, ten completed
  sessions, personal best-day record vs before the period, and improved
  vs previous period. (The separate Achievements page is still
  demo-labelled until its own phase.)
- **PDF:** professional multi-page A4 report generated in the browser with
  jsPDF + jsPDF-AutoTable, lazy-loaded so they stay out of the main
  bundle. Cover band with branding, student name (saved Settings name;
  the demo name is never printed), period and generation date, executive
  summary cards, native vector activity chart (no DOM screenshot),
  comparison/subject/daily/consistency tables, achievements, insights,
  header/footer and page numbers on every page. Filename:
  `focusflow-report-YYYY-MM-DD-to-YYYY-MM-DD.pdf`.
- **CSV:** five period-scoped exports — summary, daily activity,
  subject-wise statistics, session history, goal completion records —
  with proper escaping.
- **Print:** dedicated print CSS hides sidebar/topbar/buttons/footer,
  forces a light print palette, keeps charts/tables and avoids awkward
  page breaks.
- **Report history:** generating a PDF/CSV saves report *details* only
  (type, period, generated time, summary snapshot) in localStorage —
  **the file itself is not stored**. View shows the saved snapshot,
  Regenerate restores the period and rebuilds a fresh file from current
  data, Delete removes the entry. History is capped at 30 entries and is
  corrupt-data safe.
- **Dashboard:** Overview shows the latest weekly report summary (total
  study time, weekly goal achievement, comparison vs last week, active
  days) plus a shortcut to Performance Reports, from the same engine.
- **Empty data:** a fresh user sees zeros and honest empty states; PDF/CSV
  still generate truthfully instead of inventing numbers.

**Not yet:** MongoDB, Express APIs, JWT, cloud storage, scheduled email
reports, Achievements page wired to real data, deployment.

## Phase 6 scope — Complete MERN backend integration

FocusFlow is now a full MERN application with two honest modes:

- **Guest mode** — everything works with no account and no backend running;
  data lives in `localStorage`, exactly as in Phases 1–5.
- **Account mode** — register/login and MongoDB becomes the primary data
  source. Sessions, goals, subjects and tasks sync through the API;
  analytics and reports calculate from database records with the same
  Phase 4 engine/formulas. Logging out returns to untouched guest data.

### Architecture

```
client/  React + Vite + Tailwind + Recharts + Axios
  src/services/  api.js (Axios + credentials), authService, sessionService,
                 plannerService (+ goal/subject/task re-exports),
                 analyticsService, dataMode (guest vs account switch)
  src/context/   AppContext (theme/toasts), AuthContext (session state)
server/  Node + Express + Mongoose + JWT (HttpOnly cookie) + bcryptjs
  config/ controllers/ middleware/ models/ routes/ utils/ tests/
```

The service layer is dual-mode: guest calls keep the original localStorage
implementation; authenticated calls hit the API with an in-memory cache and
the same update events, so Timer/Goals/Analytics/Reports/Overview needed no
UI redesign. Timer completions save to the backend when logged in (queued
locally and retried if the backend is unreachable — a session is never lost).

### Security

- Passwords hashed with bcryptjs; hashes/secrets never returned by the API.
- JWT in an HttpOnly cookie (`SameSite=Lax` in dev, `Secure; SameSite=None`
  in production), CORS allowlist from `CLIENT_URL` with credentials.
- Helmet headers, rate limiting on auth endpoints, express-validator input
  validation, centralized error handling.
- Ownership always comes from the JWT — a user id sent by the frontend is
  ignored. Other users' records return 404, never their data.
- Session/goal/task creation is idempotent by client id, so retries and
  migration re-runs never duplicate records.
- Subject deletion reassigns goals/tasks to "Other"; session history keeps
  its subject-name snapshot. Default subjects are seeded per account.

### Local data migration

After register/login, if guest data exists in the browser, FocusFlow offers
a one-time import (sessions/goals/tasks/subjects with counts). The import is
idempotent, verified before it is marked done, and the local copy is kept
untouched as a backup.

### Run locally

```bash
# Terminal 1 — backend (needs MongoDB: local mongod or Atlas URI)
cd server
cp .env.example .env        # fill MONGODB_URI + a long random JWT_SECRET
npm install
npm run dev                 # http://localhost:5000  (GET /api/health)

# Terminal 2 — frontend
cd client
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                 # http://localhost:5173
```

Use `localhost` (not `127.0.0.1`) for both so the auth cookie is same-site.
Without `MONGODB_URI` the API still starts and `/api/health` honestly
reports `database: not_configured`; guest mode keeps working.

Environment variables: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`
(comma-separated origins allowed), `NODE_ENV` on the server;
`VITE_API_URL` on the client. Real `.env` files are gitignored — never
commit secrets.

### API endpoints (all private routes require the auth cookie)

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account (seeds default subjects) |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| GET/PUT | `/api/users/profile` | Read/update profile name |
| GET/POST/DELETE | `/api/sessions` | List (filters + pagination) / create (idempotent) / clear |
| GET/PUT/DELETE | `/api/sessions/:id` | One session |
| GET/POST | `/api/goals` | List (derived progress) / create |
| PUT/DELETE | `/api/goals/:id` | Update / delete |
| GET/POST | `/api/subjects` | List / create (duplicate names rejected) |
| PUT/DELETE | `/api/subjects/:id` | Update / safe-delete |
| GET/POST | `/api/tasks` | List (filter/sort) / create |
| PUT/DELETE | `/api/tasks/:id` | Update / delete |
| GET | `/api/analytics/overview` | Totals, averages, goal rate, previous period |
| GET | `/api/analytics/trends` | Daily minutes/sessions/targets |
| GET | `/api/analytics/subjects` | Subject-wise performance |
| GET | `/api/analytics/heatmap` | Daily intensity levels |
| GET | `/api/analytics/productivity` | Weighted score (40/30/20/10) |
| POST | `/api/migrate` | Idempotent guest-data import |
| GET | `/api/health` | Service + database status |

Analytics endpoints accept `start`, `end`, `subject`, `type` and
`tzOffsetMinutes` (e.g. `330` for IST) so day boundaries match the
student's timezone.

### Tests

```bash
cd server && npm test   # integration tests vs a real local mongod
```

**Not yet:** Phase 8 deployment.
Connecting a real MongoDB Atlas database only needs `MONGODB_URI` in
`server/.env` (set it through a secure route, never in chat/commits).


## Phase 7 — Streaks, Achievements, XP, Reminders, Notifications & Settings

Gamification is calculated from verified activity (completed focus sessions
and achieved goals) — never from XP values sent by the frontend. Logged-in
users get everything from MongoDB via protected APIs; guest mode derives the
same numbers locally from localStorage sessions/goals with a local XP ledger,
unlock map, notifications, reminders and preferences, labelled Guest/Local.
Backend-down never breaks guest mode.

### Definitions (exact)

- **Active day** = at least one completed focus session that day in the
  user's configured timezone (default Asia/Kolkata; guest uses browser
  timezone unless changed). Breaks and skipped sessions never count;
  multiple sessions on one date = one active day. Sessions are attributed to
  their end-time date in that timezone.
- **Current streak** counts back from today, or from yesterday if today is
  not active yet (the streak is not broken until the day ends).
  **Weekly consistency** = active days this week / elapsed days this week
  (Monday-start week).
- **Perfect Week** = a Monday–Sunday week whose completed focus minutes are
  at least the sum of that week's daily goal targets; if the week has no
  goals, the target is `dailyStudyTarget × 7`. The current week counts once
  met; future weeks never count.
- **Achievements (14)** auto-unlock with progress + unlock date and a
  celebration on new unlock: First Step, 3-Day Warrior, 7-Day Champion,
  30-Day Legend, First Hour (60m), 10-Hour Club (600m), 50-Hour Master
  (3000m), 100-Hour Legend (6000m), Focus Starter (5 sessions), Focus Master
  (50), Productivity Pro (100), Goal Getter (first daily goal achieved),
  Consistent Learner (goals achieved on 7 distinct days), Perfect Week.
- **XP rules**: completed focus session 10 XP (`session:<id>`), daily goal
  achieved 25 XP (`goal:<goalId>`), 3-day streak 30 XP
  (`streak3:<streak-start-date>`), 7-day streak 75 XP
  (`streak7:<streak-start-date>`), perfect week 50 XP
  (`weekly:<week-start-date>`). The ledger is append-only with unique reward
  keys, so re-sync/migration never double-awards. Deleting a session does
  **not** claw back XP or achievements (documented choice); new activity
  still earns correctly.
- **Levels**: 1 Beginner 0 XP, 2 Learner 100, 3 Focus Explorer 250,
  4 Productivity Builder 500, 5 Focus Master 1000, 6 Productivity Champion
  2000.
- **No leaderboard** — study data is private; comparing students publicly
  would leak habits, so ranking is intentionally not implemented.

### Notifications, reminders, settings, weekly summary

- Server-generated (guest: locally generated) deduped notifications:
  session completed, daily goal completed, achievement unlocked, level up,
  streak milestone (3/7/30), task due today/tomorrow, weekly report
  available, reminder fired. Bell with unread count + dropdown, dedicated
  page with type filter, mark read/read-all/delete, timestamps, empty
  state. Notification preferences are respected per type.
- Reminders: CRUD, types daily-study/break/daily-goal/weekly-report/custom,
  time + active days + timezone + message + enable/disable, upcoming list.
  **Reminders fire while FocusFlow is open in the browser** (frontend checks
  every minute; backend due-check on fetch creates records idempotently by
  reminder+date). Browser Notification permission is requested only when the
  user explicitly enables it; in-app notification is always the fallback.
  There is no closed-browser push infrastructure in this phase.
- Settings: profile (name, email change with uniqueness, avatar preset,
  account created date), appearance (light/dark/system + accent presets that
  actually apply), study preferences (focus/short/long durations and
  long-break interval actually used by the timer, daily target, preferred
  subjects), notification preferences, regional (IANA timezone, date format,
  12/24h clock), change password + logout. Preferences persist in MongoDB
  for logged-in users and localStorage for guests.
- Weekly summary on Overview and Reports: total time, sessions, average
  daily, most productive subject, current streak, weekly goal completion,
  XP earned this week, achievements unlocked this week, comparison with the
  previous week (same elapsed days), link to the detailed report. Dashboard
  widgets: streak, XP/level, achievement progress, today's goal, upcoming
  reminders, recent notifications, weekly summary — all real data, each
  navigating to its page.

### Phase 7 models & APIs

Models: `UserPreferences`, `Achievement` (unique user+achievementId),
`UserGamification` + `XpReward` ledger (unique rewardKey per user),
`Notification` (unique dedupeKey per user, soft delete so sync never
resurrects), `Reminder`. Ownership always comes from the JWT; other users'
records return 404.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/streaks` | Current/longest streak, active days, weekly consistency |
| GET | `/api/streaks/calendar?days=` | Activity calendar (1–366 days) |
| GET | `/api/achievements` | All 14 with unlocked state + unlock dates |
| GET | `/api/achievements/progress` | Progress toward locked achievements |
| GET | `/api/gamification` | Streak + XP/level + achievements + weekly summary |
| GET | `/api/notifications?type=&unread=` | List + unread count |
| PATCH | `/api/notifications/:id/read` | Mark one read |
| PATCH | `/api/notifications/read-all` | Mark all read |
| DELETE | `/api/notifications/:id` | Delete (soft, no resurrection) |
| GET/POST | `/api/reminders` | List / create |
| PUT/DELETE | `/api/reminders/:id` | Update / delete |
| GET/PUT | `/api/user/preferences` | Read/update preferences |
| PUT | `/api/user/profile` | Name/email/avatar update |
| PUT | `/api/user/change-password` | Change password (current verified) |

Phase 7 verification: server integration tests on a real local MongoDB
(139 checks, including the 49 Phase 6 checks) plus browser E2E for guest and
logged-in flows. Real MongoDB Atlas is still pending `MONGODB_URI` via a
secure route; Phase 8 deployment has not been done.

---

## Phase 8 — Testing, Optimization & Production Deployment

FocusFlow is a productivity analytics platform that helps students track study
sessions, manage daily goals, analyze productivity, and build consistent study
habits. **Study Smarter. Stay Focused. Grow Better.**

### Live deployment

- **Frontend (Vercel):** https://focusflow-aftabalam809014-9863.vercel.app
  (verified live: all routes return 200 on refresh via SPA rewrites, guest mode
  fully functional, responsive at 1440px and 375px with no horizontal overflow)
- **Backend (Render):** `focusflow-api-aftab` service definition is ready in
  `render.yaml` (root `server/`, `npm install` / `npm start`, health check
  `/api/health`, Singapore region, free plan). It deploys as soon as the GitHub
  repository below exists, because Render builds from the repo. The frontend
  already points at `https://focusflow-api-aftab.onrender.com/api` via
  `VITE_API_URL`, so no frontend rebuild is needed when the backend goes live.
- **Database (MongoDB Atlas):** production uses a separate `focusflow`
  database on the existing Mumbai cluster, supplied only through the
  `MONGODB_URI` environment variable on Render. Never committed, never in
  frontend code.
- **GitHub:** repository `FocusFlow-Productivity-Analytics` (public) — local
  history is committed and secret-scanned; push follows repo creation.

> Render free tier note: the backend sleeps when idle, so the first request
> after a break can take ~50 seconds (cold start). This is expected.

### Production configuration

| Platform | Variable | Value |
| --- | --- | --- |
| Render | `NODE_ENV` | `production` |
| Render | `MONGODB_URI` | Atlas connection string (secret, dashboard only) |
| Render | `JWT_SECRET` | fresh production secret (dashboard only) |
| Render | `CLIENT_URL` | `https://focusflow-aftabalam809014-9863.vercel.app` |
| Vercel | `VITE_API_URL` | `https://focusflow-api-aftab.onrender.com/api` |

Cross-site auth: HttpOnly cookie with `Secure` + `SameSite=None` in
production, CORS allowlist contains only the exact production frontend origin
(localhost origins are added only outside production), credentials enabled.

### Phase 8 hardening & optimization

- Route-level lazy loading / code splitting (React.lazy per page); charts and
  PDF generation load on demand; vendor chunks for React and Recharts.
- Error boundary with a friendly recovery screen; page loading skeletons;
  professional 404; SEO meta, Open Graph, theme color, favicon.
- Removed unused demo data/components — no mock data in production.
- Backend: `trust proxy`, `x-powered-by` disabled, health endpoint reports
  `{ status, database, environment }` without secrets, partial-update
  validation for goals/tasks, indexes on all user-scoped queries, helmet,
  rate limiting, centralized errors without stack traces in production.
- `.gitignore` excludes `.env*` (except examples), `node_modules`, `dist`;
  repository secret-scanned before commit; password hashes never returned.

### Testing

- Server integration tests: **139 passed** (`cd server && npm test`, real
  local MongoDB + HTTP): auth, CRUD, idempotency, isolation, gamification,
  reminders, notifications, preferences, change password.
- Browser audit: all 12 routes at 1440/1280/768/375px (no overflow, clean
  console) plus a full register → subject → session → goal → task → analytics
  → streak/achievement/XP → reminder → notifications → preferences → PDF
  export → logout/login persistence journey, locally and (guest mode) on the
  live Vercel deployment.

### Screenshots

See `screenshots/` — phase7-achievements.png, phase7-dashboard.png,
phase7-notifications.png, phase6-login.png, phase5-reports-desktop.png,
phase4-analytics-desktop.png, phase3-goals-desktop.png,
phase2-timer-desktop.png, overview-desktop-light.png (seeded test data).

### Honest limitations

- Reminders fire while FocusFlow is open in the browser; there is no
  closed-browser push infrastructure.
- Guest mode data lives in that browser's localStorage until migrated to an
  account.
- No leaderboard, by design: study habits are private.
- XP/achievements are not clawed back if a session is later deleted
  (append-only ledger).

### Future improvements

- Web Push notifications for closed-browser reminders.
- Email verification and password reset via a transactional mail provider.
- Weekly email digest; PWA install + offline timer sync.
