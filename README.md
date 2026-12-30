# TaskFlow

A responsive project & task management web application built to the TaskFlow SRS (v1.0).

> **Frontend-only build (by request):** this implementation intentionally uses
> **HTML, CSS and JavaScript only** — no backend server and no database of any
> kind. All data is stored in the browser via a documented localStorage data
> adapter (see [Data & limitations](#data--limitations) below).

## Try the demo

- **Demo account:** `demo@taskflow.app` / `demo1234` — or click
  **“Sign in with demo account”** on the sign-in page. It loads a sample
  workspace with 5 projects and 19 tasks (including overdue and due-soon work).
- You can also register your own account; each account keeps its projects and
  tasks separate *within the same browser*.

## Running locally

No build step or dependencies. Either:

1. Open `index.html` directly in a browser, **or**
2. Serve the folder with any static server, e.g.
   `python3 -m http.server 8000` then visit `http://localhost:8000`
   (recommended — matches how it is developed/tested).

## Features

- **Accounts:** register, sign in, sign out; protected routes redirect signed-out
  users to sign-in. Password visibility toggle. *(AUTH-01…04, 06)*
- **Dashboard:** total/active projects, total/completed/overdue task cards,
  overall progress, recent projects, upcoming deadlines (≤ 7 days), my tasks,
  recent activity, quick actions and an empty state. *(DASH-01…08)*
- **Projects:** create, view, edit, archive/restore and delete (with confirmation
  that explains linked tasks are deleted too). Statuses: Not Started, Active,
  On Hold, Completed. Search, status filter, sorting (updated, created, name,
  due date, progress) and an archived-projects view. Past-due projects are flagged. *(PROJ-01…10)*
- **Tasks:** create/edit/view/delete/duplicate inside a project; title,
  description, status (To Do / In Progress / Completed), priority
  (Low / Medium / High), optional due date, optional assignee from project
  members, “Unassigned” shown explicitly. Task detail modal with quick status
  change. *(TASK-01…13)*
- **Board & list views:** Kanban columns per status with drag-and-drop **and** a
  status dropdown on every card; compact table list view; consistent state;
  view toggle keeps filters. Horizontally scrollable board on small screens. *(VIEW-01…07)*
- **Search & filters:** task search (title/description) combined with project,
  status, priority and due-date filters (overdue / today / within 7 days / no
  date), clear-all and a no-results state. *(FILTER-01…09)*
- **Progress & overdue rules:** progress = completed ÷ total × 100 (0% with no
  tasks); a task is overdue only when its due date has passed and it is not
  completed; dates compared in local time. *(REPORT-01…08)*
- **Members (demo):** add/remove project members with roles (Owner/Manager/
  Member) and assign tasks to them. Stored locally — no invitations are sent. *(TEAM-02, 03)*
- **Settings:** update name/email, light/dark theme preference, danger zone
  (reset demo data / erase all local data, both confirmed).
- **Accessibility/responsive:** semantic HTML, labelled fields, visible focus,
  keyboard-operable cards, status/priority conveyed by icon + text (not colour
  alone), reduced-motion support, mobile navigation.

## Project structure

```
index.html                  App shell (sidebar/topbar) + static mount points
assets/css/styles.css       Design system (tokens for light/dark themes)
assets/js/store.js          Data adapter: auth, projects, tasks, members, stats
assets/js/ui.js             Icons, escaping, toasts, modals, badges, UI state
assets/js/views-core.js     Landing, sign-in/register, dashboard, project list
assets/js/views-work.js     Project workspace, My Tasks, board/list, settings
assets/js/app.js            Hash router + global event delegation (click/change/input/submit/drag-drop)
```

There is no framework and no build step — plain script tags in `index.html`.

## Data & limitations

> ⚠️ **Browser-local demo persistence only.** Data is saved in `localStorage`
> on this device/browser. It is **not secure, not shared between devices or
> users, and not production-grade**. Clearing site data erases the workspace.
> Passwords are only obfuscated with a demo-grade client-side hash (so plain
> text is not sitting in storage) — **do not reuse a real password**. Anyone
> with browser DevTools access can read or change the data.

How it works:

- All persistence goes through the adapter in `assets/js/store.js`
  (`register`, `login`, `myProjects`, `createTask`, `setTaskStatus`, …).
  Views never touch storage directly.
- Keys used: `taskflow:data:v1` (users/projects/tasks/members),
  `taskflow:session:v1`, `taskflow:prefs:v1`.
- Because the SRS asked for the data layer to stay swappable, the UI depends
  only on that adapter's function signatures. To add a real backend later,
  reimplement `store.js` internals (e.g. with `fetch` calls) **without changing
  any view code**.

## Deliberate deviations from the SRS

The SRS describes a PHP/XAMPP backend; per the project instruction the backend
and all database work were omitted, replaced by the local adapter above:

| SRS item | This build |
|---|---|
| AUTH-05 `password_hash` / AUTH-06 server sessions | Demo-grade client hash + local session token with expiry; **not secure** |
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

1. Sign in with the demo account.
2. On the dashboard, note the **Overdue tasks** card (2) and open *Upcoming deadlines*.
3. Open **Website Redesign** → drag “Rebuild navigation and footer” to Completed, or use its status dropdown; watch progress change.
4. Switch to **List**, filter by *High* priority, then clear filters.
5. Create a project (try a due date before the start date to see validation), add a task, assign it to Amina Bello.
6. Archive the project from the Projects page, then use **Show archived** to restore it.

## Known limitations

- Data is per-browser/per-device; no sync, sharing, backups or collaboration.
- No email, notifications, file attachments, comments or calendar sync (excluded in SRS §3.2).
- Members added in the UI are demo records who cannot sign in.
- Search/filters are client-side over the current workspace (fine at demo scale).
- `password` handling is obfuscation only — see warning above.

## Testing performed

- JS syntax checks (`node --check`) on all modules.
- Store-layer tests: demo seed counts, progress calculation, overdue rules,
  project/task CRUD + validation, auth failures, per-user isolation, archive
  rules, member removal (owner protection, task unassignment), reset/wipe.
- Browser smoke test (jsdom): landing → sign-in → demo login → dashboard →
  project workspace board → task detail modal, with no console errors.
- Manual-quality checks intended for the acceptance list in SRS §13
  (create/edit/delete flows, filters, board/list consistency, responsive
  layout breakpoints, keyboard access).
