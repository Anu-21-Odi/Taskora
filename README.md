# Taskora

A responsive project & task management web application, presented as a
marketing website with an instantly-openable live demo — built to the
Taskora SRS (v1.0).

> **Frontend-only build (by request):** this implementation intentionally uses
> **HTML, CSS and JavaScript only** — no backend server and no database of any
> kind. All data is stored in the browser via a documented localStorage data
> adapter (see [Data & limitations](#data--limitations) below).

## Try the demo

- **`index.html`** — the public Taskora website. It explains what Taskora is,
  its features and how it works, and funnels visitors to the demo.
- **“Launch the live demo”** buttons on the website open **`app.html`** in a
  **same window**. There is **no sign-in and no account creation**: the app
  opens straight into a pre-loaded sample workspace (5 projects, 19 tasks —
  including overdue and due-soon work) that you can freely click around in.
- The old sign-in / registration routes (`app.html#/signin`,
  `app.html#/register`) have been retired: they render **completely blank
  pages** that do nothing, for now.

## Running locally

No build step or dependencies. Either:

1. Open `index.html` in a browser (start at the website), then use its
   “live demo” buttons — or open `app.html` directly, **or**
2. Serve the folder with any static server, e.g.
   `python3 -m http.server 8000` then visit `http://localhost:8000`
   (recommended — matches how it is developed/tested).

## Features

- **Marketing website** (`index.html`): hero with product preview, highlights
  strip, feature grid, 4-step “how it works”, audience cards, FAQ, final CTA —
  every demo CTA opens the app in the same window.
- **Dashboard:** total/active projects, total/completed/overdue task cards,
  overall progress, recent projects, upcoming deadlines (≤ 7 days), my tasks,
  recent activity, quick actions and an empty state.
- **Projects:** create, view, edit, archive/restore and delete (with confirmation
  that explains linked tasks are deleted too). Statuses: Not Started, Active,
  On Hold, Completed. Search, status filter, sorting (updated, created, name,
  due date, progress) and an archived-projects view. Past-due projects are flagged.
- **Tasks:** create/edit/view/delete/duplicate inside a project; title,
  description, status (To Do / In Progress / Completed), priority
  (Low / Medium / High), optional due date, optional assignee from project
  members, “Unassigned” shown explicitly. Task detail modal with quick status
  change.
- **Board & list views:** Kanban columns per status with drag-and-drop **and** a
  status dropdown on every card; compact table list view; consistent state;
  view toggle keeps filters. Horizontally scrollable board on small screens.
- **Search & filters:** task search (title/description) combined with project,
  status, priority and due-date filters (overdue / today / within 7 days / no
  date), clear-all and a no-results state.
- **Progress & overdue rules:** progress = completed ÷ total × 100 (0% with no
  tasks); a task is overdue only when its due date has passed and it is not
  completed; dates compared in local time.
- **Members (demo):** add/remove project members with roles (Owner/Manager/
  Member) and assign tasks to them. Stored locally — no invitations are sent.
- **Settings:** update the workspace name/email, light/dark theme preference,
  danger zone (reset demo data / erase all local data, both confirmed).
- **Cream & brown theme:** warm cream surfaces with cocoa-brown accents
  (light), and a deep espresso + tan variant (dark, toggle in the app sidebar).
  Colour tokens live once in `assets/css/styles.css` so both pages match.
- **Accessibility/responsive:** semantic HTML, labelled fields, visible focus,
  keyboard-operable cards, status/priority conveyed by icon + text (not colour
  alone), reduced-motion support, mobile navigation.

## Project structure

```
index.html                  Marketing website (hero, features, demo section, FAQ)
app.html                    The Taskora app shell the demo buttons open (same window)
assets/css/styles.css       Shared design system (cream/brown tokens, app + base styles)
assets/css/marketing.css    Marketing-site styles (m- prefixed)
assets/js/store.js          Data adapter: session, projects, tasks, members, stats
assets/js/ui.js             Icons, escaping, toasts, modals, badges, UI state
assets/js/views-core.js     Dashboard and project list views
assets/js/views-work.js     Project workspace, My Tasks, board/list, settings
assets/js/app.js            Hash router + global event delegation (click/change/input/submit/drag-drop)
```

There is no framework and no build step — plain script tags in `app.html`.

## Data & limitations

> ⚠️ **Browser-local demo persistence only.** Data is saved in `localStorage`
> on this device/browser. It is **not secure, not shared between devices or
> users, and not production-grade**. Clearing site data erases the workspace.
> There are no real accounts or passwords in this demo build (sign-in was
> removed by request), so there is nothing sensitive to protect — but the
> stored data can be read or changed by anyone with DevTools access.

How it works:

- All persistence goes through the adapter in `assets/js/store.js`
  (`ensureDemoSession`, `myProjects`, `createTask`, `setTaskStatus`, …).
  Views never touch storage directly. `ensureDemoSession()` opens the demo
  instantly: it reuses an existing session, signs in the sample workspace, or
  — after “Erase all local data” — starts a fresh empty Guest workspace.
- Keys used: `taskora:data:v1` (users/projects/tasks/members),
  `taskora:session:v1`, `taskora:prefs:v1`.
- Because the SRS asked for the data layer to stay swappable, the UI depends
  only on that adapter's function signatures. To add a real backend later,
  reimplement `store.js` internals (e.g. with `fetch` calls) **without changing
  any view code**.

## Deliberate deviations from the SRS

The SRS describes a PHP/XAMPP backend; per the project instructions the backend
and all database work were omitted, and accounts were removed from the demo
entirely, replaced by the local adapter above:

| SRS item | This build |
|---|---|
| AUTH-01…04 registration/sign-in/protected pages | Removed by request — demo opens instantly; `#/signin` & `#/register` are blank pages |
| AUTH-05 `password_hash` / AUTH-06 server sessions | N/A (no accounts); local demo session token only; **not secure** |
| Server-side validation & CSRF (sections 9–10) | Validation lives in the store adapter (single place); no server, so no CSRF surface — but also no server enforcement |
| Prepared statements / DB (section 5, 10) | Out of scope by instruction; no schema/SQL exists in this repo |
| TEAM-01 email invitations | Members are local demo records; no email is sent |
| Notifications / integrations (3.2) | Excluded by the SRS itself |

Suggested future API shape when a backend *is* added (implement behind the
same adapter functions): `POST /api/register`, `POST /api/login`,
`POST /api/logout`, `GET/POST /api/projects`, `GET/PUT/DELETE /api/projects/:id`,
`GET/POST /api/tasks`, `GET/PUT/DELETE /api/tasks/:id`,
`POST /api/tasks/:id/status`, member endpoints under `/api/projects/:id/members`.
Use server-side password hashing, sessions, CSRF tokens and prepared statements
as the SRS requires — none of that can be done safely in the browser.

## Suggested demo flow

1. On the website, click **Launch the live demo** (opens in the same window).
2. On the dashboard, note the **Overdue tasks** card (2) and open *Upcoming deadlines*.
3. Open **Website Redesign** → drag “Rebuild navigation and footer” to Completed, or use its status dropdown; watch progress change.
4. Switch to **List**, filter by *High* priority, then clear filters.
5. Create a project (try a due date before the start date to see validation), add a task, assign it to Amina Bello.
6. Archive the project from the Projects page, then use **Show archived** to restore it.
7. In Settings, use **Reset demo data** to restore the sample workspace.

## Known limitations

- Data is per-browser/per-device; no sync, sharing, backups or collaboration.
- No email, notifications, file attachments, comments or calendar sync (excluded in SRS §3.2).
- Members added in the UI are demo records who cannot sign in.
- Search/filters are client-side over the current workspace (fine at demo scale).

## Testing performed

- JS syntax checks (`node --check`) on all modules.
- Store-layer tests: demo seed counts, progress calculation, overdue rules,
  project/task CRUD + validation, per-user isolation, archive rules, member
  removal (owner protection, task unassignment), instant demo session,
  reset/wipe.
- Browser smoke tests (jsdom): marketing page (hero, features, demo CTAs open
  `app.html` in the same window) and the app (boots straight to dashboard with no
  login, blank `#/signin`/`#/register` pages, project search, board, task
  detail + status change, create task, validation, theme toggle) — all passing
  with no page errors.
- Manual-quality checks intended for the acceptance list in SRS §13
  (create/edit/delete flows, filters, board/list consistency, responsive
  layout breakpoints, keyboard access).
