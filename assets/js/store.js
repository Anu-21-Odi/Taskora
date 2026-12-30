/* ============================================================================
 * TaskFlow — Data Adapter (FRONTEND-ONLY DEMO BUILD)
 * ----------------------------------------------------------------------------
 * This build intentionally has NO backend and NO database (per project
 * instruction). All persistence is handled by this single adapter module,
 * which currently reads/writes the browser's localStorage.
 *
 * CONTRACT: every data operation the UI needs is exposed here through a small,
 * documented API (register, login, myProjects, createProject, tasksForProject,
 * createTask, setTaskStatus, ...). To connect a real database later, replace
 * the internals of this module (or add an API-backed implementation with the
 * same function signatures) — no UI code needs to change.
 *
 * IMPORTANT LIMITATIONS (do not describe this as production storage):
 *  - Data lives only in this browser, on this device. It is not shared,
 *    not backed up and not encrypted.
 *  - Passwords are obfuscated with a client-side hash (cyrb53). This is NOT
 *    secure password storage; it only avoids keeping plain text in storage.
 *  - Anyone with DevTools access can read or modify the data.
 *  - Clearing site data erases the workspace.
 * ========================================================================== */
(function () {
  'use strict';

  var DATA_KEY = 'taskflow:data:v1';
  var SESSION_KEY = 'taskflow:session:v1';
  var PREFS_KEY = 'taskflow:prefs:v1';
  var EMPTY_FLAG = 'taskflow:empty:v1';

  var TASK_STATUSES = ['todo', 'in-progress', 'completed'];
  var PROJECT_STATUSES = ['not-started', 'active', 'on-hold', 'completed'];
  var PRIORITIES = ['low', 'medium', 'high'];
  var MEMBER_ROLES = ['Owner', 'Manager', 'Member'];

  /* --------------------------------------------------------------------------
   * Small utilities (dates are handled as local dates to avoid timezone shifts)
   * ------------------------------------------------------------------------ */
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function fmtDate(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function todayISO() { return fmtDate(new Date()); }

  /** Parse a YYYY-MM-DD string as a LOCAL date (never via new Date(str)). */
  function parseLocal(iso) {
    if (!iso) return null;
    var p = String(iso).split('-');
    if (p.length !== 3) return null;
    return new Date(+p[0], (+p[1]) - 1, +p[2]);
  }

  function isISODate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    var d = parseLocal(s);
    return !!d && fmtDate(d) === s;
  }

  function addDaysISO(iso, n) {
    var d = parseLocal(iso);
    d.setDate(d.getDate() + n);
    return fmtDate(d);
  }

  /** Whole days from today until the given date (negative = in the past). */
  function daysUntil(iso) {
    if (!iso) return null;
    var a = parseLocal(todayISO());
    var b = parseLocal(iso);
    return Math.round((b - a) / 86400000);
  }

  function formatDate(iso) {
    if (!iso) return '—';
    var d = parseLocal(iso);
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateShort(iso) {
    if (!iso) return '—';
    var d = parseLocal(iso);
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }

  function formatTimestamp(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function timeAgo(ts) {
    var diff = Date.now() - ts;
    var m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + 'm ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + 'h ago';
    var d = Math.floor(h / 24);
    if (d < 30) return d + 'd ago';
    return fmtDate(new Date(ts));
  }

  function uid(prefix) {
    var rnd = '';
    if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
      var arr = new Uint32Array(2);
      window.crypto.getRandomValues(arr);
      rnd = arr[0].toString(36) + arr[1].toString(36);
    } else {
      rnd = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    }
    return (prefix || 'id') + '-' + rnd + '-' + Date.now().toString(36);
  }

  function isEmail(s) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim());
  }

  /* Demo-grade password obfuscation (cyrb53). NOT secure storage. */
  function cyrb53(str, seed) {
    var h1 = 0xdeadbeef ^ (seed || 0);
    var h2 = 0x41c6ce57 ^ (seed || 0);
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
  }

  function hashPassword(pw) {
    return 'v1$' + cyrb53('tf::' + pw + '::salt', 42) + cyrb53(pw + '|' + pw.length, 7);
  }

  function verifyPassword(pw, stored) {
    return stored === hashPassword(pw);
  }

  /* --------------------------------------------------------------------------
   * Storage primitives
   * ------------------------------------------------------------------------ */
  var db = null;

  function emptyDb() {
    return { schema: 1, users: [], projects: [], tasks: [], members: [] };
  }

  function save() {
    try {
      window.localStorage.setItem(DATA_KEY, JSON.stringify(db));
    } catch (e) {
      // Storage full or unavailable — the UI keeps working with in-memory data.
      if (window.console) console.error('TaskFlow: unable to save data', e);
    }
  }

  function load() {
    var raw = null;
    try { raw = window.localStorage.getItem(DATA_KEY); } catch (e) { raw = null; }
    if (raw) {
      try { db = JSON.parse(raw); } catch (e) { db = null; }
    } else {
      db = null; // storage missing/wiped — never keep stale in-memory data
    }
    if (!db || db.schema !== 1) {
      var forcedEmpty = false;
      try { forcedEmpty = window.localStorage.getItem(EMPTY_FLAG) === '1'; } catch (e) {}
      db = emptyDb();
      if (!forcedEmpty) seed(db);
      save();
    }
    return db;
  }

  function getPrefs() {
    var p = { theme: 'light' };
    try {
      var raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) p = Object.assign(p, JSON.parse(raw));
    } catch (e) {}
    return p;
  }

  function savePrefs(p) {
    try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (e) {}
  }

  /* --------------------------------------------------------------------------
   * Demo seed data (relative dates so the demo always shows live states)
   * ------------------------------------------------------------------------ */
  function seed(database) {
    var today = todayISO();
    var demoId = 'u-demo';
    var now = Date.now();
    var day = 86400000;

    database.users.push({
      id: demoId,
      name: 'Demo User',
      email: 'demo@taskflow.app',
      passwordHash: hashPassword('demo1234'),
      createdAt: now - 12 * day
    });

    function project(id, name, description, status, startOff, dueOff, archived, updatedOff) {
      database.projects.push({
        id: id, ownerId: demoId, name: name, description: description,
        status: status,
        startDate: startOff === null ? '' : addDaysISO(today, startOff),
        dueDate: dueOff === null ? '' : addDaysISO(today, dueOff),
        archived: !!archived,
        createdAt: now - 12 * day,
        updatedAt: now - updatedOff * day
      });
    }

    project('p-website', 'Website Redesign',
      'Refresh the company website: new visual identity, faster pages and clearer content structure.',
      'active', -12, 18, false, 1);
    project('p-mobile', 'Mobile App Launch',
      'Prepare the first public release of the TaskFlow mobile companion app.',
      'active', -5, 32, false, 2);
    project('p-marketing', 'Marketing Campaign',
      'Plan the Q1 campaign across social, email and community channels.',
      'on-hold', -8, 24, false, 4);
    project('p-office', 'Office Relocation',
      'Move the team to the new office on the 8th floor.',
      'completed', -30, -6, false, 8);
    project('p-research', 'User Research',
      'Interview ten active users about their weekly planning habits.',
      'completed', -40, -20, true, 20);

    function member(id, projectId, name, email, role) {
      database.members.push({ id: id, projectId: projectId, name: name, email: email, role: role, createdAt: now - 11 * day });
    }
    member('m-owner-1', 'p-website', 'Demo User', 'demo@taskflow.app', 'Owner');
    member('m-amina', 'p-website', 'Amina Bello', 'amina@example.com', 'Manager');
    member('m-tunde', 'p-website', 'Tunde Adeyemi', 'tunde@example.com', 'Member');
    member('m-owner-2', 'p-mobile', 'Demo User', 'demo@taskflow.app', 'Owner');
    member('m-sara', 'p-mobile', 'Sara Musa', 'sara@example.com', 'Member');
    member('m-owner-3', 'p-marketing', 'Demo User', 'demo@taskflow.app', 'Owner');
    member('m-owner-4', 'p-office', 'Demo User', 'demo@taskflow.app', 'Owner');
    member('m-kadir', 'p-office', 'Kadir Yusuf', 'kadir@example.com', 'Member');
    member('m-owner-5', 'p-research', 'Demo User', 'demo@taskflow.app', 'Owner');

    function task(id, projectId, title, o) {
      o = o || {};
      var status = o.status || 'todo';
      database.tasks.push({
        id: id,
        projectId: projectId,
        creatorId: demoId,
        title: title,
        description: o.description || '',
        status: status,
        priority: o.priority || 'medium',
        dueDate: o.dueDate || '',
        assigneeId: o.assigneeId || '',
        createdAt: o.createdAt || now - 9 * day,
        updatedAt: o.updatedAt || now - 2 * day,
        completedAt: status === 'completed' ? (o.completedAt || now - day) : null
      });
    }

    // Website Redesign
    task('t1', 'p-website', 'Audit existing pages and content', { status: 'completed', priority: 'high', dueDate: addDaysISO(today, -6), assigneeId: 'm-amina', description: 'Review every page and list content that is outdated, duplicated or missing.' });
    task('t2', 'p-website', 'Choose new colour palette and typography', { status: 'completed', priority: 'medium', dueDate: addDaysISO(today, -2), assigneeId: 'm-tunde', completedAt: now - 2 * day });
    task('t3', 'p-website', 'Design new landing page hero', { status: 'in-progress', priority: 'high', dueDate: addDaysISO(today, 2), assigneeId: 'm-amina', updatedAt: now - 6 * 3600000, description: 'New hero with headline, product screenshot and a single primary call to action.' });
    task('t4', 'p-website', 'Rebuild navigation and footer', { status: 'in-progress', priority: 'medium', dueDate: addDaysISO(today, 5), assigneeId: 'm-tunde' });
    task('t5', 'p-website', 'Optimise images and lazy loading', { status: 'todo', priority: 'medium', dueDate: addDaysISO(today, 9) });
    task('t6', 'p-website', 'Write accessibility checklist', { status: 'todo', priority: 'low', dueDate: addDaysISO(today, 12), description: 'Contrast, focus order, labels, keyboard paths.' });
    task('t19', 'p-website', 'Prepare notes for Friday sprint demo', { status: 'todo', priority: 'medium', dueDate: today, assigneeId: 'm-tunde', updatedAt: now - 3 * 3600000 });

    // Mobile App Launch
    task('t7', 'p-mobile', 'Define app store listing copy', { status: 'in-progress', priority: 'medium', dueDate: addDaysISO(today, 3), assigneeId: 'm-sara' });
    task('t8', 'p-mobile', 'Record onboarding walkthrough video', { status: 'todo', priority: 'high', dueDate: addDaysISO(today, 8), assigneeId: 'm-sara' });
    task('t9', 'p-mobile', 'Fix crash on Android 12 devices', { status: 'todo', priority: 'high', dueDate: addDaysISO(today, -1), updatedAt: now - 20 * 3600000, description: 'Crash reported when opening the board view on Android 12.' });
    task('t10', 'p-mobile', 'Triage beta tester feedback', { status: 'in-progress', priority: 'low', dueDate: addDaysISO(today, 4) });

    // Marketing Campaign
    task('t11', 'p-marketing', 'Draft campaign tagline options', { status: 'todo', priority: 'medium', dueDate: addDaysISO(today, 6) });
    task('t12', 'p-marketing', 'Design social media kit', { status: 'todo', priority: 'low', dueDate: addDaysISO(today, 15) });
    task('t13', 'p-marketing', 'Book venue for launch event', { status: 'todo', priority: 'high', dueDate: addDaysISO(today, -3) });

    // Office Relocation
    task('t14', 'p-office', 'Confirm moving company quote', { status: 'completed', priority: 'medium', dueDate: addDaysISO(today, -8), assigneeId: 'm-kadir' });
    task('t15', 'p-office', 'Pack and label equipment', { status: 'completed', priority: 'low', dueDate: addDaysISO(today, -7) });
    task('t16', 'p-office', 'Update office address with clients', { status: 'completed', priority: 'low', dueDate: addDaysISO(today, -6) });

    // User Research (archived project)
    task('t17', 'p-research', 'Recruit interview participants', { status: 'completed', priority: 'medium', dueDate: addDaysISO(today, -22) });
    task('t18', 'p-research', 'Summarise research findings', { status: 'completed', priority: 'high', dueDate: addDaysISO(today, -21) });
  }

  /* --------------------------------------------------------------------------
   * Sessions / authentication
   * ------------------------------------------------------------------------ */
  function getSession() {
    var raw = null;
    try { raw = window.localStorage.getItem(SESSION_KEY); } catch (e) { return null; }
    if (!raw) return null;
    var s = null;
    try { s = JSON.parse(raw); } catch (e) { return null; }
    if (!s || !s.userId || !s.token) return null;
    if (s.expiresAt && Date.now() > s.expiresAt) { clearSession(); return null; }
    return s;
  }

  function saveSession(s) {
    try { window.localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
  }

  function clearSession() {
    try { window.localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  /** A fresh token on every sign-in (session identifier regeneration). */
  function startSession(user) {
    saveSession({
      userId: user.id,
      token: uid('sess'),
      createdAt: Date.now(),
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000
    });
  }

  function findUserByEmail(email) {
    var e = String(email || '').trim().toLowerCase();
    for (var i = 0; i < db.users.length; i++) {
      if (db.users[i].email.toLowerCase() === e) return db.users[i];
    }
    return null;
  }

  function findUserById(id) {
    for (var i = 0; i < db.users.length; i++) if (db.users[i].id === id) return db.users[i];
    return null;
  }

  function publicUser(u) {
    return u ? { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt } : null;
  }

  function register(input) {
    var name = String(input.name || '').trim();
    var email = String(input.email || '').trim().toLowerCase();
    var password = String(input.password || '');
    if (name.length < 2) return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
    if (!isEmail(email)) return { ok: false, error: 'Please enter a valid email address.' };
    if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters long.' };
    if (findUserByEmail(email)) return { ok: false, error: 'An account with this email already exists. Try signing in instead.' };
    var user = { id: uid('u'), name: name, email: email, passwordHash: hashPassword(password), createdAt: Date.now() };
    db.users.push(user);
    save();
    startSession(user);
    return { ok: true, user: publicUser(user) };
  }

  function login(email, password) {
    var user = findUserByEmail(email);
    if (!user || !verifyPassword(String(password || ''), user.passwordHash)) {
      return { ok: false, error: 'Incorrect email or password. Please try again.' };
    }
    startSession(user);
    return { ok: true, user: publicUser(user) };
  }

  /** Sign in (creating it first if needed) with the labelled demo account. */
  function demoLogin() {
    if (!findUserByEmail('demo@taskflow.app')) {
      try { window.localStorage.removeItem(EMPTY_FLAG); } catch (e) {}
      db = emptyDb();
      seed(db);
      save();
    }
    return login('demo@taskflow.app', 'demo1234');
  }

  function logout() { clearSession(); }

  function isForcedEmpty() {
    try { return window.localStorage.getItem(EMPTY_FLAG) === '1'; } catch (e) { return false; }
  }

  /**
   * Open-demo entry point (no sign-in). Reuses a valid session; otherwise
   * signs in with the demo account (seeding the sample workspace on first
   * run), or — after the user erased all local data — creates an empty
   * Guest workspace so "erase everything" still means an empty start.
   */
  function ensureDemoSession() {
    var existing = currentUser();
    if (existing) return existing;
    if (findUserByEmail('demo@taskflow.app')) {
      var r = login('demo@taskflow.app', 'demo1234');
      if (r.ok) return r.user;
    }
    if (isForcedEmpty()) {
      var guest = {
        id: uid('u'), name: 'Guest', email: 'guest@taskflow.demo',
        passwordHash: hashPassword(uid('pw')), createdAt: Date.now()
      };
      db.users.push(guest);
      save();
      startSession(guest);
      return publicUser(guest);
    }
    return demoLogin().user;
  }

  function currentUser() {
    var s = getSession();
    var u = s ? findUserById(s.userId) : null;
    return u ? publicUser(u) : null;
  }

  function updateUser(id, patch) {
    var user = findUserById(id);
    if (!user) return { ok: false, error: 'Account not found.' };
    var name = String(patch.name || '').trim();
    var email = String(patch.email || '').trim().toLowerCase();
    if (name.length < 2) return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
    if (!isEmail(email)) return { ok: false, error: 'Please enter a valid email address.' };
    var other = findUserByEmail(email);
    if (other && other.id !== user.id) return { ok: false, error: 'That email address is already used by another account.' };
    user.name = name;
    user.email = email;
    save();
    return { ok: true, user: publicUser(user) };
  }

  /* --------------------------------------------------------------------------
   * Projects
   * ------------------------------------------------------------------------ */
  function myProjectIds(user) {
    var ids = [];
    for (var i = 0; i < db.projects.length; i++) {
      if (db.projects[i].ownerId === user.id) ids.push(db.projects[i].id);
    }
    return ids;
  }

  function myProjects(user, includeArchived) {
    return db.projects.filter(function (p) {
      return p.ownerId === user.id && (includeArchived || !p.archived);
    }).sort(function (a, b) { return b.updatedAt - a.updatedAt; });
  }

  function getProject(id, user) {
    var p = null;
    for (var i = 0; i < db.projects.length; i++) if (db.projects[i].id === id) p = db.projects[i];
    if (!p) return { ok: false, error: 'Project not found.' };
    if (user && p.ownerId !== user.id) return { ok: false, error: 'You do not have access to this project.' };
    return { ok: true, project: p };
  }

  function validateProject(data) {
    var errors = {};
    var name = String(data.name || '').trim();
    var description = String(data.description || '').trim();
    var status = data.status || 'not-started';
    var startDate = String(data.startDate || '').trim();
    var dueDate = String(data.dueDate || '').trim();

    if (!name) errors.name = 'Project name is required.';
    else if (name.length > 80) errors.name = 'Project name must be 80 characters or fewer.';
    if (description.length > 500) errors.description = 'Description must be 500 characters or fewer.';
    if (PROJECT_STATUSES.indexOf(status) === -1) errors.status = 'Please choose a valid status.';
    if (startDate && !isISODate(startDate)) errors.startDate = 'Enter a valid start date.';
    if (dueDate && !isISODate(dueDate)) errors.dueDate = 'Enter a valid due date.';
    if (startDate && dueDate && dueDate < startDate) errors.dueDate = 'Due date cannot be earlier than the start date.';

    return {
      errors: errors,
      values: { name: name, description: description, status: status, startDate: startDate, dueDate: dueDate }
    };
  }

  function createProject(user, data) {
    var v = validateProject(data);
    if (Object.keys(v.errors).length) return { ok: false, errors: v.errors };
    var now = Date.now();
    var p = {
      id: uid('p'),
      ownerId: user.id,
      name: v.values.name,
      description: v.values.description,
      status: v.values.status,
      startDate: v.values.startDate,
      dueDate: v.values.dueDate,
      archived: false,
      createdAt: now,
      updatedAt: now
    };
    db.projects.push(p);
    // The creator is always the first (Owner) member of a new project.
    db.members.push({
      id: uid('m'), projectId: p.id, name: user.name, email: user.email,
      role: 'Owner', createdAt: now
    });
    save();
    return { ok: true, project: p, message: 'Project "' + p.name + '" created.' };
  }

  function updateProject(id, user, data) {
    var res = getProject(id, user);
    if (!res.ok) return res;
    var v = validateProject(data);
    if (Object.keys(v.errors).length) return { ok: false, errors: v.errors };
    var p = res.project;
    p.name = v.values.name;
    p.description = v.values.description;
    p.status = v.values.status;
    p.startDate = v.values.startDate;
    p.dueDate = v.values.dueDate;
    p.updatedAt = Date.now();
    save();
    return { ok: true, project: p, message: 'Project updated.' };
  }

  function setProjectArchived(id, user, archived) {
    var res = getProject(id, user);
    if (!res.ok) return res;
    res.project.archived = !!archived;
    res.project.updatedAt = Date.now();
    save();
    return { ok: true, project: res.project, message: archived ? 'Project archived.' : 'Project restored from archive.' };
  }

  /** Deletion rule: a project's tasks and member links are removed with it. */
  function deleteProject(id, user) {
    var res = getProject(id, user);
    if (!res.ok) return res;
    var pid = res.project.id;
    db.projects = db.projects.filter(function (p) { return p.id !== pid; });
    db.tasks = db.tasks.filter(function (t) { return t.projectId !== pid; });
    db.members = db.members.filter(function (m) { return m.projectId !== pid; });
    save();
    return { ok: true, message: 'Project and its tasks were deleted.' };
  }

  /* --------------------------------------------------------------------------
   * Tasks
   * ------------------------------------------------------------------------ */
  function tasksForProject(projectId) {
    return db.tasks.filter(function (t) { return t.projectId === projectId; });
  }

  function allMyTasks(user) {
    var ids = myProjectIds(user);
    return db.tasks.filter(function (t) { return ids.indexOf(t.projectId) !== -1; });
  }

  function getTask(id, user) {
    var t = null;
    for (var i = 0; i < db.tasks.length; i++) if (db.tasks[i].id === id) t = db.tasks[i];
    if (!t) return { ok: false, error: 'Task not found.' };
    var res = getProject(t.projectId, user);
    if (!res.ok) return res;
    return { ok: true, task: t, project: res.project };
  }

  function validateTask(user, data, existing) {
    var errors = {};
    var title = String(data.title || '').trim();
    var description = String(data.description || '').trim();
    var projectId = String(data.projectId || '').trim();
    var status = data.status || 'todo';
    var priority = data.priority || 'medium';
    var dueDate = String(data.dueDate || '').trim();
    var assigneeId = String(data.assigneeId || '').trim();

    if (!title) errors.title = 'Task title is required.';
    else if (title.length > 120) errors.title = 'Task title must be 120 characters or fewer.';
    if (description.length > 1000) errors.description = 'Description must be 1000 characters or fewer.';

    var projectRes = getProject(projectId, user);
    if (!projectRes.ok) errors.projectId = 'Please choose a project you have access to.';
    else if (projectRes.project.archived && !(existing && existing.projectId === projectId)) {
      errors.projectId = 'This project is archived. Unarchive it to add new tasks.';
    }

    if (TASK_STATUSES.indexOf(status) === -1) errors.status = 'Please choose a valid status.';
    if (PRIORITIES.indexOf(priority) === -1) errors.priority = 'Please choose a valid priority.';
    if (dueDate && !isISODate(dueDate)) errors.dueDate = 'Enter a valid due date.';

    if (assigneeId && projectRes.ok) {
      var isMember = db.members.some(function (m) {
        return m.projectId === projectId && m.id === assigneeId;
      });
      if (!isMember) errors.assigneeId = 'Choose a member of this project (or leave unassigned).';
    }

    return {
      errors: errors,
      values: {
        title: title, description: description, projectId: projectId,
        status: status, priority: priority, dueDate: dueDate, assigneeId: assigneeId
      }
    };
  }

  function createTask(user, data) {
    var v = validateTask(user, data, null);
    if (Object.keys(v.errors).length) return { ok: false, errors: v.errors };
    var now = Date.now();
    var t = {
      id: uid('t'),
      projectId: v.values.projectId,
      creatorId: user.id,
      title: v.values.title,
      description: v.values.description,
      status: v.values.status,
      priority: v.values.priority,
      dueDate: v.values.dueDate,
      assigneeId: v.values.assigneeId,
      createdAt: now,
      updatedAt: now,
      completedAt: v.values.status === 'completed' ? now : null
    };
    db.tasks.push(t);
    touchProject(t.projectId, now);
    save();
    return { ok: true, task: t, message: 'Task "' + t.title + '" created.' };
  }

  function updateTask(id, user, data) {
    var res = getTask(id, user);
    if (!res.ok) return res;
    var v = validateTask(user, data, res.task);
    if (Object.keys(v.errors).length) return { ok: false, errors: v.errors };
    var t = res.task;
    var statusChanged = t.status !== v.values.status;
    t.title = v.values.title;
    t.description = v.values.description;
    t.projectId = v.values.projectId;
    t.status = v.values.status;
    t.priority = v.values.priority;
    t.dueDate = v.values.dueDate;
    t.assigneeId = v.values.assigneeId;
    t.updatedAt = Date.now();
    if (statusChanged) t.completedAt = t.status === 'completed' ? t.updatedAt : null;
    touchProject(t.projectId, t.updatedAt);
    save();
    return { ok: true, task: t, message: 'Task updated.' };
  }

  function setTaskStatus(id, user, status) {
    var res = getTask(id, user);
    if (!res.ok) return res;
    if (TASK_STATUSES.indexOf(status) === -1) return { ok: false, error: 'Invalid status.' };
    var t = res.task;
    t.status = status;
    t.updatedAt = Date.now();
    t.completedAt = status === 'completed' ? t.updatedAt : null;
    touchProject(t.projectId, t.updatedAt);
    save();
    return { ok: true, task: t, message: 'Task moved to ' + statusLabel(status) + '.' };
  }

  function deleteTask(id, user) {
    var res = getTask(id, user);
    if (!res.ok) return res;
    db.tasks = db.tasks.filter(function (t) { return t.id !== id; });
    touchProject(res.task.projectId, Date.now());
    save();
    return { ok: true, message: 'Task deleted.' };
  }

  function duplicateTask(id, user) {
    var res = getTask(id, user);
    if (!res.ok) return res;
    var src = res.task;
    var now = Date.now();
    var t = {
      id: uid('t'),
      projectId: src.projectId,
      creatorId: user.id,
      title: (src.title + ' (copy)').slice(0, 120),
      description: src.description,
      status: 'todo',
      priority: src.priority,
      dueDate: src.dueDate,
      assigneeId: '',
      createdAt: now,
      updatedAt: now,
      completedAt: null
    };
    db.tasks.push(t);
    touchProject(t.projectId, now);
    save();
    return { ok: true, task: t, message: 'Task duplicated as a new To Do task.' };
  }

  function touchProject(projectId, ts) {
    for (var i = 0; i < db.projects.length; i++) {
      if (db.projects[i].id === projectId) { db.projects[i].updatedAt = ts; break; }
    }
  }

  /* --------------------------------------------------------------------------
   * Members (lightweight collaboration demo)
   * ------------------------------------------------------------------------ */
  function membersForProject(projectId) {
    return db.members.filter(function (m) { return m.projectId === projectId; });
  }

  function addMember(user, projectId, data) {
    var res = getProject(projectId, user);
    if (!res.ok) return res;
    var name = String(data.name || '').trim();
    var email = String(data.email || '').trim().toLowerCase();
    var role = MEMBER_ROLES.indexOf(data.role) !== -1 ? data.role : 'Member';
    if (name.length < 2) return { ok: false, error: 'Please enter the member name.' };
    if (!isEmail(email)) return { ok: false, error: 'Please enter a valid email address.' };
    var exists = db.members.some(function (m) {
      return m.projectId === projectId && m.email.toLowerCase() === email;
    });
    if (exists) return { ok: false, error: 'A member with this email is already on the project.' };
    var m = { id: uid('m'), projectId: projectId, name: name, email: email, role: role, createdAt: Date.now() };
    db.members.push(m);
    save();
    return { ok: true, member: m, message: name + ' added to the project.' };
  }

  function removeMember(user, projectId, memberId) {
    var res = getProject(projectId, user);
    if (!res.ok) return res;
    var member = null;
    for (var i = 0; i < db.members.length; i++) {
      if (db.members[i].id === memberId && db.members[i].projectId === projectId) member = db.members[i];
    }
    if (!member) return { ok: false, error: 'Member not found.' };
    if (member.role === 'Owner') return { ok: false, error: 'The project owner cannot be removed.' };
    db.members = db.members.filter(function (m) { return m.id !== memberId; });
    // Unassign their tasks so no task points at a missing member.
    db.tasks.forEach(function (t) {
      if (t.assigneeId === memberId) t.assigneeId = '';
    });
    save();
    return { ok: true, message: member.name + ' removed from the project.' };
  }

  /* --------------------------------------------------------------------------
   * Statistics, progress and due-date rules
   * ------------------------------------------------------------------------ */
  function taskStats(tasks) {
    var s = { total: 0, todo: 0, inProgress: 0, completed: 0, overdue: 0 };
    tasks.forEach(function (t) {
      s.total++;
      if (t.status === 'todo') s.todo++;
      else if (t.status === 'in-progress') s.inProgress++;
      else if (t.status === 'completed') s.completed++;
      if (isOverdue(t)) s.overdue++;
    });
    return s;
  }

  /** progress = completed / total * 100 (0 tasks → 0, avoids division by zero). */
  function progress(tasks) {
    if (!tasks.length) return 0;
    var done = tasks.filter(function (t) { return t.status === 'completed'; }).length;
    return Math.round((done / tasks.length) * 100);
  }

  /**
   * Due state: 'overdue' | 'today' | 'soon' (≤ 7 days) | 'future' | 'none'.
   * A completed task is never overdue; a task without a due date is never overdue.
   */
  function dueState(task) {
    if (!task.dueDate) return 'none';
    if (task.status === 'completed') return 'completed';
    var n = daysUntil(task.dueDate);
    if (n < 0) return 'overdue';
    if (n === 0) return 'today';
    if (n <= 7) return 'soon';
    return 'future';
  }

  function isOverdue(task) { return dueState(task) === 'overdue'; }

  /** A project is past due when its deadline passed and it is not completed. */
  function projectPastDue(p) {
    if (!p.dueDate || p.status === 'completed' || p.archived) return false;
    return p.dueDate < todayISO();
  }

  function activityFeed(user, limit) {
    var items = [];
    myProjects(user, true).forEach(function (p) {
      items.push({ ts: p.updatedAt, icon: 'folder', text: 'Project "' + p.name + '" was updated' });
    });
    allMyTasks(user).forEach(function (t) {
      var done = t.completedAt && Math.abs(t.completedAt - t.updatedAt) < 1000;
      items.push({
        ts: t.updatedAt,
        icon: done ? 'check-circle' : 'check-square',
        text: done ? 'Task "' + t.title + '" was completed' : 'Task "' + t.title + '" was updated'
      });
    });
    items.sort(function (a, b) { return b.ts - a.ts; });
    return items.slice(0, limit || 6);
  }

  /* --------------------------------------------------------------------------
   * Danger zone
   * ------------------------------------------------------------------------ */
  /** Reseed the demo workspace and sign out. */
  function resetAll() {
    try { window.localStorage.removeItem(EMPTY_FLAG); } catch (e) {}
    db = emptyDb();
    seed(db);
    save();
    clearSession();
  }

  /** Erase every TaskFlow key. Next launch starts with an empty workspace. */
  function wipeAll() {
    try {
      window.localStorage.removeItem(DATA_KEY);
      window.localStorage.removeItem(SESSION_KEY);
      window.localStorage.removeItem(PREFS_KEY);
      window.localStorage.setItem(EMPTY_FLAG, '1');
    } catch (e) {}
    db = emptyDb(); // clear in-memory copy too, so nothing resurrects before reload
  }

  function statusLabel(status) {
    if (status === 'todo') return 'To Do';
    if (status === 'in-progress') return 'In Progress';
    if (status === 'completed') return 'Completed';
    if (status === 'not-started') return 'Not Started';
    if (status === 'on-hold') return 'On Hold';
    return status;
  }

  /* --------------------------------------------------------------------------
   * Public adapter API
   * ------------------------------------------------------------------------ */
  window.TFStore = {
    init: load,

    // utilities
    uid: uid,
    todayISO: todayISO,
    addDaysISO: addDaysISO,
    daysUntil: daysUntil,
    formatDate: formatDate,
    formatDateShort: formatDateShort,
    formatTimestamp: formatTimestamp,
    timeAgo: timeAgo,
    statusLabel: statusLabel,

    // constants
    TASK_STATUSES: TASK_STATUSES,
    PROJECT_STATUSES: PROJECT_STATUSES,
    PRIORITIES: PRIORITIES,
    MEMBER_ROLES: MEMBER_ROLES,

    // auth
    register: register,
    login: login,
    demoLogin: demoLogin,
    ensureDemoSession: ensureDemoSession,
    logout: logout,
    currentUser: currentUser,
    updateUser: updateUser,

    // projects
    myProjects: myProjects,
    getProject: getProject,
    createProject: createProject,
    updateProject: updateProject,
    setProjectArchived: setProjectArchived,
    deleteProject: deleteProject,

    // tasks
    tasksForProject: tasksForProject,
    allMyTasks: allMyTasks,
    getTask: getTask,
    createTask: createTask,
    updateTask: updateTask,
    setTaskStatus: setTaskStatus,
    deleteTask: deleteTask,
    duplicateTask: duplicateTask,

    // members
    membersForProject: membersForProject,
    addMember: addMember,
    removeMember: removeMember,

    // stats
    taskStats: taskStats,
    progress: progress,
    dueState: dueState,
    isOverdue: isOverdue,
    projectPastDue: projectPastDue,
    activityFeed: activityFeed,

    // preferences / danger zone
    getPrefs: getPrefs,
    savePrefs: savePrefs,
    resetAll: resetAll,
    wipeAll: wipeAll
  };
})();
