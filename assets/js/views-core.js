/* ============================================================================
 * TaskFlow — Core views (frontend-only build)
 * Public landing page, sign-in / registration, dashboard and project list.
 * Work-focused views (project workspace, tasks, settings) live in views-work.js.
 * All rendering uses event delegation (see app.js) via data-action /
 * data-change / data-input / data-form attributes, so views can re-render
 * freely without re-binding listeners.
 * ========================================================================== */
(function () {
  'use strict';

  var S = window.TFStore;
  var U = window.TFUI;

  function icon(name, size) { return U.icon(name, size); }
  function esc(v) { return U.esc(v); }

  /* --------------------------------------------------------------------------
   * Shared helpers
   * ------------------------------------------------------------------------ */

  /** Map of projectId -> tasks for every project the user owns. */
  function tasksByProject(user) {
    var map = {};
    S.myProjects(user, true).forEach(function (p) { map[p.id] = []; });
    S.allMyTasks(user).forEach(function (t) {
      if (!map[t.projectId]) map[t.projectId] = [];
      map[t.projectId].push(t);
    });
    return map;
  }

  function projectName(user, projectId) {
    var r = S.getProject(projectId, user);
    return r.ok ? r.project.name : 'Unknown project';
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* --------------------------------------------------------------------------
   * Public landing page
   * ------------------------------------------------------------------------ */
  function brandHtml() {
    return '<a class="brand" href="#/" aria-label="TaskFlow home">' +
      '<span class="brand-mark" aria-hidden="true">' + icon('layout-grid', 20) + '</span>' +
      '<span>TaskFlow</span></a>';
  }

  function renderLanding() {
    var today = S.todayISO();
    var sampleTasks = [
      { title: 'Design new landing page hero', status: 'in-progress', priority: 'high', dueDate: S.addDaysISO(today, 2) },
      { title: 'Audit existing pages and content', status: 'completed', priority: 'medium', dueDate: S.addDaysISO(today, -2) },
      { title: 'Prepare notes for Friday sprint demo', status: 'todo', priority: 'medium', dueDate: today },
      { title: 'Optimise images and lazy loading', status: 'todo', priority: 'low', dueDate: S.addDaysISO(today, 9) }
    ];
    var rows = sampleTasks.map(function (t) {
      return '<div class="mini-row"><span class="grow">' + esc(t.title) + '</span>' +
        U.priorityBadge(t.priority) + U.dueBadge(t) + '</div>';
    }).join('');

    var features = [
      { icon: 'folder', title: 'Projects & progress', text: 'Create projects with deadlines and statuses, and watch progress update automatically as tasks are completed.' },
      { icon: 'columns', title: 'Kanban board view', text: 'See work by status — To Do, In Progress and Completed — and move cards by dragging them or using the status dropdown.' },
      { icon: 'flag', title: 'Priorities & deadlines', text: 'Set Low, Medium or High priority plus due dates. Overdue and due-soon work is flagged with text and icons, never colour alone.' },
      { icon: 'search', title: 'Search & filters', text: 'Find work fast with combined search and filters for status, priority, project and due date — cleared in one click.' },
      { icon: 'monitor', title: 'Works everywhere', text: 'A responsive layout that adapts from phone to desktop, with keyboard-accessible controls and visible focus states.' },
      { icon: 'shield', title: 'Private on your device', text: 'This frontend-only demo stores everything locally in your browser. No database, no server — your data never leaves the device.' }
    ];
    var featureCards = features.map(function (f) {
      return '<div class="feature-card"><span class="feature-icon">' + icon(f.icon, 20) + '</span>' +
        '<h3>' + esc(f.title) + '</h3><p>' + esc(f.text) + '</p></div>';
    }).join('');

    return '' +
      '<header class="public-nav">' + brandHtml() +
      '<nav class="nav-links" aria-label="Public">' +
      '<a href="#/signin">Sign in</a>' +
      '<a class="btn btn-primary btn-sm" href="#/register">Get started</a>' +
      '</nav></header>' +

      '<main>' +
      '<section class="hero">' +
      '<div>' +
      '<h1>Plan projects.<br><span class="accent">Finish the work.</span></h1>' +
      '<p class="lede">TaskFlow helps students, freelancers and small teams organise projects, break work into tasks, set priorities and deadlines, and see progress at a glance.</p>' +
      '<div class="hero-actions">' +
      '<a class="btn btn-primary btn-lg" href="#/register">Create free account</a>' +
      '<a class="btn btn-secondary btn-lg" href="#/signin">Sign in</a>' +
      '</div>' +
      '<p class="hero-note">Frontend-only demo build · HTML, CSS &amp; JavaScript · No database, no backend</p>' +
      '</div>' +
      '<div class="hero-preview" aria-label="Preview of the TaskFlow board">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">' +
      '<h3 style="margin:0;flex:1">Website Redesign</h3>' + U.projectStatusBadge('active') + '</div>' +
      U.progressBar(50, '50%') +
      '<p style="font-size:12.5px;margin:6px 0 4px" class="text-muted">3 of 6 tasks completed</p>' +
      rows +
      '</div>' +
      '</section>' +

      '<section class="feature-grid" id="features" aria-label="Key features">' + featureCards + '</section>' +
      '</main>' +

      '<p class="footer-note">TaskFlow is a frontend-only demo: data is stored in this browser only (localStorage) and is not secure, shared or production-grade.</p>';
  }

  /* --------------------------------------------------------------------------
   * Authentication screens
   * ------------------------------------------------------------------------ */
  function authShell(title, cardHtml) {
    document.title = title + ' — TaskFlow';
    return '<div class="auth-wrap">' +
      '<header class="public-nav">' + brandHtml() +
      '<nav class="nav-links" aria-label="Public"><a href="#/">Back to home</a></nav></header>' +
      '<main class="auth-main"><div class="auth-card">' + cardHtml + '</div></main>' +
      '</div>';
  }

  function passwordField(id, label, name, autocomplete, hint) {
    return '<div class="field"><label for="' + id + '">' + label + '</label>' +
      '<div class="password-wrap">' +
      '<input class="input" type="password" id="' + id + '" name="' + name + '" autocomplete="' + autocomplete + '" placeholder="••••••••" required>' +
      '<button type="button" class="password-toggle" data-action="toggle-password" data-target="' + id + '" aria-label="Show password">' + icon('eye', 18) + '</button>' +
      '</div>' +
      (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') +
      '<p class="error-msg" data-error-for="' + name + '"></p></div>';
  }

  function renderSignIn() {
    var card =
      '<h1>Welcome back</h1>' +
      '<p class="sub">Sign in to access your projects and tasks.</p>' +
      '<form data-form="signin" novalidate>' +
      '<div class="form-alert error" data-form-alert role="alert" hidden></div>' +
      '<div class="field"><label for="si-email">Email address</label>' +
      '<input class="input" type="email" id="si-email" name="email" autocomplete="email" placeholder="you@example.com" required>' +
      '<p class="error-msg" data-error-for="email"></p></div>' +
      passwordField('si-password', 'Password', 'password', 'current-password') +
      '<button type="submit" class="btn btn-primary btn-block">' + icon('check', 16) + 'Sign in</button>' +
      '</form>' +
      '<div class="demo-box">' +
      '<p><strong>Just looking?</strong> Use the demo account — it loads a sample workspace with projects and tasks.</p>' +
      '<p style="margin:6px 0 10px">Email <code>demo@taskflow.app</code> · Password <code>demo1234</code></p>' +
      '<button type="button" class="btn btn-secondary btn-sm btn-block" data-action="demo-login">' + icon('activity', 15) + 'Sign in with demo account</button>' +
      '</div>' +
      '<p class="auth-switch">New to TaskFlow? <a href="#/register">Create an account</a></p>' +
      '<p class="text-muted" style="font-size:12.5px;margin-top:14px;text-align:center">Demo build: accounts and data are stored only in this browser. Not secure or production-grade.</p>';
    return authShell('Sign in', card);
  }

  function renderRegister() {
    var card =
      '<h1>Create your account</h1>' +
      '<p class="sub">Start organising projects and tasks in minutes.</p>' +
      '<form data-form="register" novalidate>' +
      '<div class="form-alert error" data-form-alert role="alert" hidden></div>' +
      '<div class="field"><label for="rg-name">Full name</label>' +
      '<input class="input" type="text" id="rg-name" name="name" autocomplete="name" placeholder="Your name" required>' +
      '<p class="error-msg" data-error-for="name"></p></div>' +
      '<div class="field"><label for="rg-email">Email address</label>' +
      '<input class="input" type="email" id="rg-email" name="email" autocomplete="email" placeholder="you@example.com" required>' +
      '<p class="error-msg" data-error-for="email"></p></div>' +
      passwordField('rg-password', 'Password', 'password', 'new-password', 'At least 6 characters.') +
      '<button type="submit" class="btn btn-primary btn-block">' + icon('check', 16) + 'Create account</button>' +
      '</form>' +
      '<p class="auth-switch">Already registered? <a href="#/signin">Sign in</a></p>' +
      '<p class="text-muted" style="font-size:12.5px;margin-top:14px;text-align:center">Demo build: your account is stored only in this browser. Not secure or production-grade.</p>';
    return authShell('Create account', card);
  }

  /* --------------------------------------------------------------------------
   * Dashboard
   * ------------------------------------------------------------------------ */
  function statCard(iconName, tone, value, label, href) {
    var inner = '<span class="stat-icon ' + tone + '">' + icon(iconName, 20) + '</span>' +
      '<span class="stat-value">' + value + '</span>' +
      '<span class="stat-label">' + esc(label) + '</span>';
    if (href) return '<a class="card stat-card clickable" href="' + href + '" aria-label="' + esc(label) + ': ' + value + '">' + inner + '</a>';
    return '<div class="card stat-card">' + inner + '</div>';
  }

  function priorityWeight(p) { return p === 'high' ? 0 : p === 'medium' ? 1 : 2; }

  function renderDashboard(user) {
    document.title = 'Dashboard — TaskFlow';
    var activeProjects = S.myProjects(user, false);
    var allProjects = S.myProjects(user, true);
    var hasProjects = allProjects.length > 0;
    var map = tasksByProject(user);

    var activeTasks = [];
    activeProjects.forEach(function (p) { activeTasks = activeTasks.concat(map[p.id] || []); });
    var stats = S.taskStats(activeTasks);
    var totalProjects = activeProjects.length;
    var activeCount = activeProjects.filter(function (p) { return p.status !== 'completed'; }).length;
    var overallPct = S.progress(activeTasks);
    var firstName = String(user.name || 'there').split(' ')[0];

    var html = '<div class="page-head"><div class="grow">' +
      '<h1>Welcome back, ' + esc(firstName) + '</h1>' +
      '<p class="sub">' + esc(S.formatDate(S.todayISO())) + ' · ' +
      plural(activeCount, 'active project', 'active projects') + ' · ' +
      plural(stats.total - stats.completed, 'open task', 'open tasks') + '</p></div>' +
      '<div class="page-actions">' +
      '<button type="button" class="btn btn-secondary" data-action="create-task">' + icon('plus', 16) + 'New task</button>' +
      '<button type="button" class="btn btn-primary" data-action="create-project">' + icon('plus', 16) + 'New project</button>' +
      '</div></div>';

    html += '<div class="grid cols-5">' +
      statCard('folder', 'brand', totalProjects, 'Total projects', '#/projects') +
      statCard('activity', 'info', activeCount, 'Active projects', '#/projects') +
      statCard('check-square', 'warning', stats.total, 'Total tasks', '#/tasks') +
      statCard('check-circle', 'success', stats.completed, 'Completed tasks', '#/tasks') +
      statCard('alert-triangle', 'danger', stats.overdue, 'Overdue tasks', '#/tasks') +
      '</div>';

    if (!hasProjects) {
      html += '<div class="section-gap">' + U.emptyState('folder', 'Create your first project',
        'Projects hold your tasks, deadlines and progress. Create one to get started — it only takes a moment.',
        '<button type="button" class="btn btn-primary" data-action="create-project">' + icon('plus', 16) + 'Create project</button>') + '</div>';
      return html;
    }

    html += '<div class="card section-gap" style="display:flex;align-items:center;gap:20px;flex-wrap:wrap">' +
      '<div><h2 style="font-size:15px">Overall progress</h2>' +
      '<p class="text-muted" style="font-size:13px">' + stats.completed + ' of ' + stats.total + ' tasks completed across active projects</p></div>' +
      '<div style="flex:1;min-width:220px">' + U.progressBar(overallPct) + '</div>' +
      '<a class="btn btn-secondary btn-sm" href="#/tasks">View tasks</a></div>';

    // Recent projects
    var recent = activeProjects.slice(0, 5).map(function (p) {
      var pct = S.progress(map[p.id] || []);
      return '<div class="row-item"><div class="grow">' +
        '<a class="title" href="#/projects/' + p.id + '">' + esc(p.name) + '</a>' +
        '<div class="sub">Updated ' + esc(S.timeAgo(p.updatedAt)) +
        (p.dueDate ? ' · Due ' + esc(S.formatDateShort(p.dueDate)) : '') + '</div></div>' +
        '<div style="width:110px;flex-shrink:0" aria-hidden="true">' + U.progressBar(pct) + '</div>' +
        U.projectStatusBadge(p.status) + '</div>';
    }).join('');

    // Upcoming deadlines (not completed, due within 7 days incl. overdue)
    var upcoming = activeTasks
      .filter(function (t) {
        if (!t.dueDate || t.status === 'completed') return false;
        var d = S.daysUntil(t.dueDate);
        return d !== null && d <= 7;
      })
      .sort(function (a, b) {
        if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
        return priorityWeight(a.priority) - priorityWeight(b.priority);
      })
      .slice(0, 6)
      .map(function (t) {
        return '<div class="row-item"><div class="grow">' +
          '<button type="button" class="link-btn t-title-btn" data-action="open-task" data-id="' + t.id + '">' + esc(t.title) + '</button>' +
          '<div class="sub">' + esc(projectName(user, t.projectId)) + '</div></div>' +
          U.dueBadge(t) + '</div>';
      }).join('');
    if (!upcoming) upcoming = '<p class="text-muted">Nothing due in the next 7 days. Enjoy the calm — or plan ahead.</p>';

    // My tasks (open tasks, most urgent first)
    var mine = activeTasks
      .filter(function (t) { return t.status !== 'completed'; })
      .sort(function (a, b) {
        var da = a.dueDate || '9999-12-31';
        var db = b.dueDate || '9999-12-31';
        if (da !== db) return da < db ? -1 : 1;
        if (priorityWeight(a.priority) !== priorityWeight(b.priority)) return priorityWeight(a.priority) - priorityWeight(b.priority);
        return b.updatedAt - a.updatedAt;
      })
      .slice(0, 6)
      .map(function (t) {
        return '<div class="row-item"><div class="grow">' +
          '<button type="button" class="link-btn t-title-btn" data-action="open-task" data-id="' + t.id + '">' + esc(t.title) + '</button>' +
          '<div class="sub">' + esc(projectName(user, t.projectId)) + ' · ' + esc(U.dueText(t)) + '</div></div>' +
          U.priorityBadge(t.priority) + '</div>';
      }).join('');
    if (!mine) mine = '<p class="text-muted">All caught up — no open tasks in your active projects.</p>';

    // Recent activity
    var activity = S.activityFeed(user, 6).map(function (a) {
      return '<div class="row-item"><span aria-hidden="true" style="color:var(--brand)">' + icon(a.icon, 18) + '</span>' +
        '<div class="grow">' + esc(a.text) + '<div class="sub">' + esc(S.timeAgo(a.ts)) + '</div></div></div>';
    }).join('');
    if (!activity) activity = '<p class="text-muted">No activity yet.</p>';

    html += '<div class="grid cols-2 section-gap">' +
      '<section class="card"><div class="card-head"><h2>Recent projects</h2><span class="grow"></span><a class="link-btn" href="#/projects">View all</a></div>' +
      '<div class="row-list">' + recent + '</div></section>' +
      '<section class="card"><div class="card-head"><h2>Upcoming deadlines</h2><span class="grow"></span><a class="link-btn" href="#/tasks">All tasks</a></div>' +
      '<div class="row-list">' + upcoming + '</div></section>' +
      '</div>' +

      '<div class="grid cols-2 section-gap">' +
      '<section class="card"><div class="card-head"><h2>My tasks</h2><span class="grow"></span><a class="link-btn" href="#/tasks">View all</a></div>' +
      '<div class="row-list">' + mine + '</div></section>' +
      '<section class="card"><div class="card-head"><h2>Recent activity</h2></div>' +
      '<div class="row-list">' + activity + '</div></section>' +
      '</div>';

    return html;
  }

  /* --------------------------------------------------------------------------
   * Project list
   * ------------------------------------------------------------------------ */
  function filteredProjects(user, map) {
    var f = U.state.projects;
    var list = S.myProjects(user, true);
    if (!f.showArchived) list = list.filter(function (p) { return !p.archived; });
    if (f.status !== 'all') list = list.filter(function (p) { return p.status === f.status; });
    if (f.query) {
      var q = f.query.toLowerCase();
      list = list.filter(function (p) {
        return (p.name + ' ' + (p.description || '')).toLowerCase().indexOf(q) !== -1;
      });
    }
    switch (f.sort) {
      case 'created':
        list.sort(function (a, b) { return b.createdAt - a.createdAt; });
        break;
      case 'name':
        list.sort(function (a, b) { return a.name.localeCompare(b.name); });
        break;
      case 'due':
        list.sort(function (a, b) {
          var da = a.dueDate || '9999-12-31';
          var db = b.dueDate || '9999-12-31';
          return da < db ? -1 : da > db ? 1 : 0;
        });
        break;
      case 'progress':
        list.sort(function (a, b) {
          var pa = S.progress(map[a.id] || []);
          var pb = S.progress(map[b.id] || []);
          return pb - pa || a.name.localeCompare(b.name);
        });
        break;
      default: // 'updated' — myProjects already sorts by updatedAt desc
        list.sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    }
    return list;
  }

  function projectCard(user, p, map) {
    var tasks = map[p.id] || [];
    var st = S.taskStats(tasks);
    var pct = S.progress(tasks);
    var nameAttr = esc(p.name);

    var badges = '';
    if (p.archived) badges += '<span class="badge badge-archived">' + icon('archive', 12) + 'Archived</span>';
    if (S.projectPastDue(p)) badges += '<span class="badge badge-overdue">' + icon('alert-triangle', 12) + 'Past due</span>';

    return '<article class="project-card' + (p.archived ? ' archived' : '') + '">' +
      '<div class="title-row"><h3><a href="#/projects/' + p.id + '">' + esc(p.name) + '</a></h3>' +
      U.projectStatusBadge(p.status) + '</div>' +
      '<p class="desc">' + esc(p.description || 'No description yet.') + '</p>' +
      '<div class="meta">' + badges +
      '<span class="badge badge-neutral">' + icon('calendar', 12) + (p.dueDate ? esc(S.formatDate(p.dueDate)) : 'No due date') + '</span>' +
      '<span class="badge badge-neutral">' + icon('check-square', 12) + st.completed + '/' + st.total + ' tasks done</span>' +
      '</div>' +
      U.progressBar(pct) +
      '<div class="foot">' +
      '<a class="btn btn-secondary btn-sm" href="#/projects/' + p.id + '">Open project</a>' +
      '<span class="spacer"></span>' +
      '<button type="button" class="icon-btn" data-action="edit-project" data-id="' + p.id + '" title="Edit project" aria-label="Edit project ' + nameAttr + '">' + icon('pencil', 17) + '</button>' +
      (p.archived
        ? '<button type="button" class="icon-btn" data-action="archive-project" data-id="' + p.id + '" data-archive="false" title="Restore project" aria-label="Restore project ' + nameAttr + '">' + icon('restore', 17) + '</button>'
        : '<button type="button" class="icon-btn" data-action="archive-project" data-id="' + p.id + '" data-archive="true" title="Archive project" aria-label="Archive project ' + nameAttr + '">' + icon('archive', 17) + '</button>') +
      '<button type="button" class="icon-btn danger" data-action="delete-project" data-id="' + p.id + '" title="Delete project" aria-label="Delete project ' + nameAttr + '">' + icon('trash', 17) + '</button>' +
      '</div></article>';
  }

  function projectsResultsHtml(user) {
    var f = U.state.projects;
    var map = tasksByProject(user);
    var list = filteredProjects(user, map);

    var countEl = document.getElementById('projects-count');
    if (countEl) {
      countEl.textContent = f.showArchived
        ? plural(list.length, 'archived project', 'archived projects')
        : plural(list.length, 'project', 'projects') + (list.length !== S.myProjects(user, false).length ? ' matching' : '');
    }

    if (!list.length) {
      if (f.query || f.status !== 'all') {
        return U.emptyState('search', 'No projects match',
          'No projects match your current search or filters. Try different terms, or clear the filters to see everything.',
          '<button type="button" class="btn btn-secondary" data-action="clear-projects-filters">' + icon('x', 15) + 'Clear filters</button>');
      }
      if (f.showArchived) {
        return U.emptyState('archive', 'No archived projects',
          'Projects you archive will appear here. Archiving hides a project without deleting it.',
          '<button type="button" class="btn btn-secondary" data-action="toggle-archived-projects">Back to active projects</button>');
      }
      return U.emptyState('folder', 'No projects yet',
        'Create your first project to start organising tasks, deadlines and progress all in one place.',
        '<button type="button" class="btn btn-primary" data-action="create-project">' + icon('plus', 16) + 'Create project</button>');
    }

    return '<div class="project-grid">' + list.map(function (p) {
      return projectCard(user, p, map);
    }).join('') + '</div>';
  }

  function refreshProjects(user) {
    var el = document.getElementById('projects-results');
    if (el) el.innerHTML = projectsResultsHtml(user || S.currentUser());
  }

  function renderProjects(user) {
    document.title = 'Projects — TaskFlow';
    var f = U.state.projects;
    var statusOpts = '<option value="all"' + (f.status === 'all' ? ' selected' : '') + '>All statuses</option>' +
      S.PROJECT_STATUSES.map(function (st) {
        return '<option value="' + st + '"' + (f.status === st ? ' selected' : '') + '>' + esc(S.statusLabel(st)) + '</option>';
      }).join('');
    var sortOpts = [
      ['updated', 'Recently updated'],
      ['created', 'Newest created'],
      ['name', 'Name A–Z'],
      ['due', 'Due date (soonest)'],
      ['progress', 'Progress (highest)']
    ].map(function (o) {
      return '<option value="' + o[0] + '"' + (f.sort === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('');

    return '<div class="page-head"><div class="grow">' +
      '<h1>Projects</h1>' +
      '<p class="sub" id="projects-count"></p></div>' +
      '<div class="page-actions">' +
      '<button type="button" class="btn btn-secondary" data-action="create-project">' + icon('plus', 16) + 'New project</button>' +
      '</div></div>' +

      '<div class="toolbar">' +
      '<div class="search-wrap input-wrap"><span class="input-icon">' + icon('search', 16) + '</span>' +
      '<input class="input" type="search" data-input="project-search" placeholder="Search projects by name or description…" value="' + esc(f.query) + '" aria-label="Search projects"></div>' +
      '<select class="input select" data-change="projects-status" aria-label="Filter projects by status">' + statusOpts + '</select>' +
      '<select class="input select" data-change="projects-sort" aria-label="Sort projects">' + sortOpts + '</select>' +
      '<button type="button" class="chip-btn" data-action="toggle-archived-projects" aria-pressed="' + (f.showArchived ? 'true' : 'false') + '">' +
      icon('archive', 14) + (f.showArchived ? 'Showing archived' : 'Show archived') + '</button>' +
      '</div>' +

      '<div id="projects-results">' + projectsResultsHtml(user) + '</div>';
  }

  /* --------------------------------------------------------------------------
   * Create / edit project modal
   * ------------------------------------------------------------------------ */
  function openProjectForm(user, projectId) {
    var p = null;
    if (projectId) {
      var r = S.getProject(projectId, user);
      if (!r.ok) { U.toast(r.error, 'error'); return; }
      p = r.project;
    }
    var isEdit = !!p;
    var currentStatus = p ? p.status : 'not-started';
    var statusOpts = S.PROJECT_STATUSES.map(function (st) {
      return '<option value="' + st + '"' + (currentStatus === st ? ' selected' : '') + '>' + esc(S.statusLabel(st)) + '</option>';
    }).join('');

    var html =
      '<div class="modal-head"><h2>' + icon('folder', 20) + ' ' + (isEdit ? 'Edit project' : 'Create project') + '</h2>' +
      '<button type="button" class="icon-btn" data-action="modal-close" aria-label="Close">' + icon('x', 18) + '</button></div>' +
      '<form data-form="project"' + (p ? ' data-id="' + p.id + '"' : '') + novalidateAttr() + '>' +
      '<div class="modal-body">' +
      '<div class="form-alert error" data-form-alert role="alert" hidden></div>' +

      '<div class="field"><label for="pf-name">Project name *</label>' +
      '<input class="input" type="text" id="pf-name" name="name" data-autofocus value="' + (p ? esc(p.name) : '') + '" placeholder="e.g. Website Redesign" maxlength="120">' +
      '<p class="error-msg" data-error-for="name"></p></div>' +

      '<div class="field"><label for="pf-desc">Description</label>' +
      '<textarea class="input" id="pf-desc" name="description" placeholder="What is this project about? (optional)">' + (p ? esc(p.description) : '') + '</textarea>' +
      '<p class="error-msg" data-error-for="description"></p></div>' +

      '<div class="field"><label for="pf-status">Status</label>' +
      '<select class="input" id="pf-status" name="status">' + statusOpts + '</select>' +
      '<p class="error-msg" data-error-for="status"></p></div>' +

      '<div class="form-grid cols-2">' +
      '<div class="field"><label for="pf-start">Start date</label>' +
      '<input class="input" type="date" id="pf-start" name="startDate" value="' + (p ? esc(p.startDate) : '') + '">' +
      '<p class="error-msg" data-error-for="startDate"></p></div>' +
      '<div class="field"><label for="pf-due">Due date</label>' +
      '<input class="input" type="date" id="pf-due" name="dueDate" value="' + (p ? esc(p.dueDate) : '') + '">' +
      '<p class="hint">Optional. Cannot be earlier than the start date.</p>' +
      '<p class="error-msg" data-error-for="dueDate"></p></div>' +
      '</div>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button type="button" class="btn btn-ghost" data-action="modal-close">Cancel</button>' +
      '<button type="submit" class="btn btn-primary">' + icon('check', 16) + (isEdit ? 'Save changes' : 'Create project') + '</button>' +
      '</div></form>';

    U.openModal(html, { label: isEdit ? 'Edit project' : 'Create project' });
  }

  function novalidateAttr() { return ' novalidate'; }

  /* --------------------------------------------------------------------------
   * Public view API (extended by views-work.js)
   * ------------------------------------------------------------------------ */
  window.TFViews = {
    renderLanding: renderLanding,
    renderSignIn: renderSignIn,
    renderRegister: renderRegister,
    renderDashboard: renderDashboard,
    renderProjects: renderProjects,
    refreshProjects: refreshProjects,
    openProjectForm: openProjectForm,
    // shared with views-work.js
    tasksByProject: tasksByProject,
    projectName: projectName,
    plural: plural
  };
})();
