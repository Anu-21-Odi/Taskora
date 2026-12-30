/* ============================================================================
 * TaskFlow — Application bootstrap & routing (frontend-only build)
 * Hash router + authenticated shell + global event delegation.
 * Views render HTML with data-action / data-change / data-input / data-form
 * attributes; this module handles every interaction centrally, so views can
 * re-render freely without rebinding listeners.
 * ========================================================================== */
(function () {
  'use strict';

  var S = window.TFStore;
  var U = window.TFUI;
  var V = window.TFViews;

  S.init();

  var publicRoot = document.getElementById('public-root');
  var shell = document.getElementById('app-shell');
  var viewEl = document.getElementById('view');
  var sidebar = document.getElementById('sidebar');
  var overlay = document.getElementById('sidebar-overlay');

  var PROTECTED = ['dashboard', 'projects', 'tasks', 'settings'];

  function firstName(name) { return String(name || '').split(' ')[0] || ''; }

  /* --------------------------------------------------------------------------
   * Theme
   * ------------------------------------------------------------------------ */
  function syncThemeButtons(theme) {
    var dark = theme === 'dark';
    document.querySelectorAll('[data-action="toggle-theme"]').forEach(function (btn) {
      var slot = btn.querySelector('.theme-btn-icon');
      var label = btn.querySelector('.theme-btn-label');
      if (slot) slot.innerHTML = U.icon(dark ? 'sun' : 'moon', 18);
      if (label) label.textContent = dark ? 'Light mode' : 'Dark mode';
      else if (!slot) btn.textContent = dark ? 'Switch to light mode' : 'Switch to dark mode';
    });
    var current = document.getElementById('theme-current');
    if (current) current.textContent = dark ? 'Dark' : 'Light';
  }

  function applyTheme(theme, save) {
    document.documentElement.setAttribute('data-theme', theme);
    if (save !== false) S.savePrefs({ theme: theme });
    syncThemeButtons(theme);
  }

  function toggleTheme() {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
  }

  /* --------------------------------------------------------------------------
   * Mobile sidebar
   * ------------------------------------------------------------------------ */
  function openSidebar() {
    if (sidebar) sidebar.classList.add('open');
    if (overlay) overlay.classList.add('show');
  }
  function closeSidebar() {
    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('show');
  }

  /* --------------------------------------------------------------------------
   * Router
   * ------------------------------------------------------------------------ */
  function routeParts() {
    var h = (location.hash || '#/').replace(/^#/, '');
    return h.split('/').filter(Boolean);
  }

  function finishRoute(focusMain) {
    if (!focusMain) return;
    window.scrollTo(0, 0);
    var root = publicRoot.hidden ? viewEl : publicRoot;
    var h1 = root && root.querySelector('h1');
    if (h1) {
      if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
      try { h1.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function route(focusMain) {
    var user = S.currentUser();
    var parts = routeParts();
    var seg = parts[0] || '';

    // Protected sections require a signed-in user.
    if (PROTECTED.indexOf(seg) !== -1 && !user) {
      location.hash = '#/signin';
      return;
    }

    // Public pages (landing / sign in / register / unknown when signed out).
    if (!user) {
      shell.hidden = true;
      publicRoot.hidden = false;
      closeSidebar();
      if (seg === 'signin') publicRoot.innerHTML = V.renderSignIn();
      else if (seg === 'register') publicRoot.innerHTML = V.renderRegister();
      else {
        publicRoot.innerHTML = V.renderLanding();
        document.title = 'TaskFlow — Project & Task Management';
      }
      finishRoute(focusMain);
      return;
    }

    // Signed-in users landing on public/unknown routes go to the dashboard.
    if (seg === '' || seg === 'signin' || seg === 'register' || PROTECTED.indexOf(seg) === -1) {
      location.hash = '#/dashboard';
      return;
    }

    publicRoot.hidden = true;
    shell.hidden = false;
    closeSidebar();

    if (seg === 'dashboard') viewEl.innerHTML = V.renderDashboard(user);
    else if (seg === 'projects' && parts[1]) viewEl.innerHTML = V.renderProjectWorkspace(user, parts[1]);
    else if (seg === 'projects') viewEl.innerHTML = V.renderProjects(user);
    else if (seg === 'tasks') viewEl.innerHTML = V.renderMyTasks(user);
    else if (seg === 'settings') viewEl.innerHTML = V.renderSettings(user);
    else viewEl.innerHTML = V.renderDashboard(user);

    updateShell(user, seg);
    finishRoute(focusMain);
  }

  /** Re-render the current route in place, preserving scroll position. */
  function rerender() {
    var y = window.scrollY;
    route(false);
    window.scrollTo(0, y);
  }

  function updateShell(user, section) {
    var nameEl = document.getElementById('user-name');
    var emailEl = document.getElementById('user-email');
    var avatarEl = document.getElementById('user-avatar');
    if (nameEl) nameEl.textContent = user.name;
    if (emailEl) emailEl.textContent = user.email;
    if (avatarEl) avatarEl.textContent = U.initials(user.name);

    document.querySelectorAll('#primary-nav a[data-nav]').forEach(function (a) {
      a.classList.toggle('active', a.dataset.nav === section);
    });

    var badge = document.getElementById('nav-task-count');
    if (badge) {
      var open = S.allMyTasks(user).filter(function (t) { return t.status !== 'completed'; }).length;
      badge.hidden = open === 0;
      badge.textContent = open;
    }

    var dateEl = document.getElementById('topbar-date');
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString(undefined, {
        weekday: 'long', day: 'numeric', month: 'long'
      });
    }

    syncThemeButtons(document.documentElement.getAttribute('data-theme') || 'light');
  }

  /* --------------------------------------------------------------------------
   * Action handlers (click delegation)
   * ------------------------------------------------------------------------ */
  function openCreateTask(user, projectId) {
    var projects = S.myProjects(user, false);
    if (!projects.length) {
      U.toast('Create a project first, then add tasks to it.', 'error');
      location.hash = '#/projects';
      return;
    }
    V.openTaskForm(user, { projectId: projectId || undefined });
  }

  function handleDeleteTask(user, id) {
    var r = S.getTask(id, user);
    if (!r.ok) { U.toast(r.error, 'error'); return; }
    U.confirm({
      title: 'Delete task?',
      body: '<p class="confirm-text">Delete <strong>' + U.esc(r.task.title) + '</strong>? ' +
        'This permanently removes the task from <strong>' + U.esc(r.project.name) + '</strong>. This action cannot be undone.</p>',
      confirmLabel: 'Delete task',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      var res = S.deleteTask(id, user);
      if (res.ok) { U.toast(res.message); rerender(); }
      else U.toast(res.error, 'error');
    });
  }

  function handleDeleteProject(user, id) {
    var r = S.getProject(id, user);
    if (!r.ok) { U.toast(r.error, 'error'); return; }
    var count = S.tasksForProject(id).length;
    U.confirm({
      title: 'Delete project?',
      body: '<p class="confirm-text">Delete <strong>' + U.esc(r.project.name) + '</strong>? ' +
        'This permanently deletes the project' +
        (count ? ' and its <strong>' + count + (count === 1 ? ' task' : ' tasks') + '</strong>' : '') +
        '. This action cannot be undone.</p>',
      confirmLabel: 'Delete project',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      var res = S.deleteProject(id, user);
      if (!res.ok) { U.toast(res.error, 'error'); return; }
      U.toast(res.message);
      var parts = routeParts();
      if (parts[0] === 'projects' && parts[1] === id) location.hash = '#/projects';
      else rerender();
    });
  }

  function handleRemoveMember(user, projectId, memberId) {
    var members = S.membersForProject(projectId);
    var member = null;
    members.forEach(function (m) { if (m.id === memberId) member = m; });
    if (!member) { U.toast('Member not found.', 'error'); return; }
    U.confirm({
      title: 'Remove member?',
      body: '<p class="confirm-text">Remove <strong>' + U.esc(member.name) + '</strong> from this project? ' +
        'Tasks assigned to them will become unassigned.</p>',
      confirmLabel: 'Remove member',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      var res = S.removeMember(user, projectId, memberId);
      if (res.ok) { U.toast(res.message); rerender(); }
      else U.toast(res.error, 'error');
    });
  }

  function handleDemoLogin() {
    var r = S.demoLogin();
    if (r.ok) {
      location.hash = '#/dashboard';
      route(true);
      U.toast('Signed in with the demo account.');
    } else {
      U.toast(r.error || 'Could not sign in with the demo account.', 'error');
    }
  }

  function handleDangerReset() {
    U.confirm({
      title: 'Reset demo data?',
      body: '<p class="confirm-text">This replaces <strong>all current projects and tasks</strong> with the ' +
        'original demo workspace and signs you out. This cannot be undone.</p>',
      confirmLabel: 'Reset demo data',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      S.resetAll();
      location.hash = '#/signin';
      route(true);
      U.toast('Demo data has been reset. Sign in with the demo account to explore it.');
    });
  }

  function handleDangerWipe() {
    U.confirm({
      title: 'Erase all local data?',
      body: '<p class="confirm-text">This permanently deletes <strong>every TaskFlow account, project and task</strong> ' +
        'stored in this browser. The app will start empty next time. This cannot be undone.</p>',
      confirmLabel: 'Erase everything',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      S.wipeAll();
      location.hash = '#/signin';
      route(true);
      U.toast('All local TaskFlow data has been erased from this browser.');
    });
  }

  function togglePassword(btn) {
    var input = document.getElementById(btn.dataset.target);
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.innerHTML = U.icon(show ? 'eye-off' : 'eye', 18);
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    input.focus();
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.dataset.action;
    var user = S.currentUser();

    switch (action) {
      case 'menu-open': openSidebar(); break;
      case 'menu-close': closeSidebar(); break;
      case 'toggle-theme': toggleTheme(); break;
      case 'logout':
        S.logout();
        closeSidebar();
        location.hash = '#/signin';
        route(true);
        U.toast('You have been signed out.');
        break;
      case 'create-project': if (user) V.openProjectForm(user); break;
      case 'create-task': if (user) openCreateTask(user, el.dataset.projectId); break;
      case 'open-task': {
        // Don't open details when interacting with controls inside the card.
        if (e.target.closest('select, input, textarea')) return;
        var innerBtn = e.target.closest('button');
        if (innerBtn && innerBtn !== el) return;
        if (user) V.openTaskDetail(user, el.dataset.id);
        break;
      }
      case 'edit-task': if (user) V.openTaskForm(user, { taskId: el.dataset.id }); break;
      case 'task-form-cancel': if (user) V.openTaskDetail(user, el.dataset.id); break;
      case 'duplicate-task': {
        if (!user) break;
        var dr = S.duplicateTask(el.dataset.id, user);
        if (dr.ok) { U.closeModal(); U.toast(dr.message); rerender(); }
        else U.toast(dr.error, 'error');
        break;
      }
      case 'delete-task': if (user) handleDeleteTask(user, el.dataset.id); break;
      case 'edit-project': if (user) V.openProjectForm(user, el.dataset.id); break;
      case 'archive-project': {
        if (!user) break;
        var ar = S.setProjectArchived(el.dataset.id, user, el.dataset.archive === 'true');
        if (ar.ok) { U.toast(ar.message); rerender(); }
        else U.toast(ar.error, 'error');
        break;
      }
      case 'delete-project': if (user) handleDeleteProject(user, el.dataset.id); break;
      case 'add-member': if (user) V.openMemberForm(user, el.dataset.projectId); break;
      case 'remove-member': if (user) handleRemoveMember(user, el.dataset.projectId, el.dataset.memberId); break;
      case 'view-toggle': {
        if (el.dataset.scope === 'project') {
          U.projectTaskState(el.dataset.projectId).view = el.dataset.view;
        } else {
          U.state.myTasks.view = el.dataset.view;
        }
        rerender();
        break;
      }
      case 'clear-projects-filters': U.resetProjectFilters(); rerender(); break;
      case 'clear-tasks-filters': U.resetTaskFilters(U.state.myTasks); rerender(); break;
      case 'clear-project-filters': U.resetTaskFilters(U.projectTaskState(el.dataset.projectId)); rerender(); break;
      case 'toggle-archived-projects':
        U.state.projects.showArchived = !U.state.projects.showArchived;
        rerender();
        break;
      case 'toggle-password': togglePassword(el); break;
      case 'demo-login': handleDemoLogin(); break;
      case 'modal-close': U.closeModal(); break;
      case 'toast-close': {
        var t = el.closest('.toast');
        if (t) t.remove();
        break;
      }
      case 'danger-reset': if (user) handleDangerReset(); break;
      case 'danger-wipe': if (user) handleDangerWipe(); break;
    }
  });

  /* --------------------------------------------------------------------------
   * Change delegation (status selects, filters, sort, task-form project)
   * ------------------------------------------------------------------------ */
  document.addEventListener('change', function (e) {
    var el = e.target.closest ? e.target.closest('[data-change]') : null;
    if (!el) return;
    var kind = el.dataset.change;
    var user = S.currentUser();
    if (!user) return;

    if (kind === 'task-status') {
      var res = S.setTaskStatus(el.dataset.id, user, el.value);
      if (res.ok) {
        U.toast(res.message);
        rerender();
        V.refreshTaskDetailIfOpen(user);
      } else {
        U.toast(res.error, 'error');
        rerender();
      }
      return;
    }
    if (kind === 'task-form-project') {
      V.rebuildAssigneeOptions(el.value, '');
      return;
    }
    if (kind === 'projects-status') {
      U.state.projects.status = el.value;
      V.refreshProjects(user);
      return;
    }
    if (kind === 'projects-sort') {
      U.state.projects.sort = el.value;
      V.refreshProjects(user);
      return;
    }
    if (kind === 'tasks-status' || kind === 'tasks-priority' || kind === 'tasks-due' || kind === 'tasks-project') {
      var isProject = el.dataset.scope === 'project';
      var f = isProject ? U.projectTaskState(el.dataset.projectId) : U.state.myTasks;
      if (kind === 'tasks-status') f.status = el.value;
      else if (kind === 'tasks-priority') f.priority = el.value;
      else if (kind === 'tasks-due') f.due = el.value;
      else f.project = el.value;
      if (isProject) V.refreshProjectTasks(user, el.dataset.projectId);
      else V.refreshMyTasks(user);
    }
  });

  /* --------------------------------------------------------------------------
   * Search inputs (debounced; only the results region re-renders, so the
   * input keeps focus while typing)
   * ------------------------------------------------------------------------ */
  var searchTimers = {};
  document.addEventListener('input', function (e) {
    var el = e.target.closest ? e.target.closest('[data-input]') : null;
    if (!el) return;
    var kind = el.dataset.input;
    var user = S.currentUser();
    if (!user) return;
    var key = kind + '|' + (el.dataset.scope || '') + '|' + (el.dataset.projectId || '');
    window.clearTimeout(searchTimers[key]);
    searchTimers[key] = window.setTimeout(function () {
      if (kind === 'project-search') {
        U.state.projects.query = el.value;
        V.refreshProjects(user);
      } else if (kind === 'task-search') {
        var isProject = el.dataset.scope === 'project';
        var f = isProject ? U.projectTaskState(el.dataset.projectId) : U.state.myTasks;
        f.query = el.value;
        if (isProject) V.refreshProjectTasks(user, el.dataset.projectId);
        else V.refreshMyTasks(user);
      }
    }, 120);
  });

  /* --------------------------------------------------------------------------
   * Form submissions
   * ------------------------------------------------------------------------ */
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || !form.dataset || !form.dataset.form) return;
    e.preventDefault();

    var kind = form.dataset.form;
    var data = {};
    new FormData(form).forEach(function (value, key) { data[key] = value; });

    var submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    function failAlert(message) {
      U.alertInForm(form, message, 'error');
      if (submitBtn) submitBtn.disabled = false;
    }
    function failErrors(errors) {
      U.clearFormErrors(form);
      U.showFormErrors(form, errors || {});
      if (submitBtn) submitBtn.disabled = false;
    }

    if (kind === 'signin') {
      var r = S.login(data.email, data.password);
      if (!r.ok) { failAlert(r.error); return; }
      location.hash = '#/dashboard';
      route(true);
      U.toast('Welcome back, ' + firstName(r.user.name) + '.');
    } else if (kind === 'register') {
      var rr = S.register(data);
      if (!rr.ok) { failAlert(rr.error); return; }
      location.hash = '#/dashboard';
      route(true);
      U.toast('Account created — welcome to TaskFlow, ' + firstName(rr.user.name) + '.');
    } else if (kind === 'project') {
      var user = S.currentUser();
      if (!user) return;
      var res = form.dataset.id ? S.updateProject(form.dataset.id, user, data) : S.createProject(user, data);
      if (!res.ok) { if (res.errors) failErrors(res.errors); else failAlert(res.error); return; }
      U.closeModal();
      U.toast(res.message);
      if (form.dataset.id) {
        rerender();
      } else {
        var target = '#/projects/' + res.project.id;
        if (location.hash === target) rerender();
        else location.hash = target;
      }
    } else if (kind === 'task') {
      var user2 = S.currentUser();
      if (!user2) return;
      var isEdit = !!form.dataset.id;
      var tres = isEdit ? S.updateTask(form.dataset.id, user2, data) : S.createTask(user2, data);
      if (!tres.ok) { if (tres.errors) failErrors(tres.errors); else failAlert(tres.error); return; }
      U.closeModal();
      U.toast(tres.message);
      if (isEdit) {
        rerender();
      } else {
        var t2 = '#/projects/' + tres.task.projectId;
        if (location.hash === t2) rerender();
        else location.hash = t2;
      }
    } else if (kind === 'member') {
      var user3 = S.currentUser();
      if (!user3) return;
      var mres = S.addMember(user3, form.dataset.projectId, data);
      if (!mres.ok) { if (mres.errors) failErrors(mres.errors); else failAlert(mres.error); return; }
      U.closeModal();
      U.toast(mres.message);
      rerender();
    } else if (kind === 'settings-profile') {
      var user4 = S.currentUser();
      if (!user4) return;
      var pres = S.updateUser(user4.id, data);
      if (!pres.ok) { failAlert(pres.error); return; }
      U.toast('Profile updated.');
      rerender();
    }
  });

  /* --------------------------------------------------------------------------
   * Keyboard: Escape closes modal/sidebar, Tab traps focus inside the modal,
   * Enter/Space opens a focused task card.
   * ------------------------------------------------------------------------ */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (U.isModalOpen()) U.closeModal();
      else closeSidebar();
      return;
    }
    if (e.key === 'Tab' && U.isModalOpen()) {
      var focusables = U.focusableInModal();
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList &&
        e.target.classList.contains('task-card')) {
      e.preventDefault();
      var user = S.currentUser();
      if (user) V.openTaskDetail(user, e.target.dataset.id);
    }
  });

  /* --------------------------------------------------------------------------
   * Kanban drag & drop (the status dropdown on each card is the fallback)
   * ------------------------------------------------------------------------ */
  var dragTaskId = null;

  function clearDropTargets() {
    document.querySelectorAll('.board-col.drop-target').forEach(function (c) {
      c.classList.remove('drop-target');
    });
  }

  document.addEventListener('dragstart', function (e) {
    var card = e.target.closest ? e.target.closest('.task-card[data-task-id]') : null;
    if (!card) return;
    dragTaskId = card.dataset.taskId;
    card.classList.add('dragging');
    if (e.dataTransfer) {
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', dragTaskId);
      } catch (err) {}
    }
  });

  document.addEventListener('dragover', function (e) {
    var col = e.target.closest ? e.target.closest('.board-col[data-status]') : null;
    if (!col) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    document.querySelectorAll('.board-col.drop-target').forEach(function (c) {
      if (c !== col) c.classList.remove('drop-target');
    });
    col.classList.add('drop-target');
  });

  document.addEventListener('dragleave', function (e) {
    var col = e.target.closest ? e.target.closest('.board-col[data-status]') : null;
    if (!col) return;
    if (!col.contains(e.relatedTarget)) col.classList.remove('drop-target');
  });

  document.addEventListener('drop', function (e) {
    var col = e.target.closest ? e.target.closest('.board-col[data-status]') : null;
    if (!col) return;
    e.preventDefault();
    var id = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || dragTaskId;
    var status = col.dataset.status;
    clearDropTargets();
    dragTaskId = null;
    if (!id) return;
    var user = S.currentUser();
    if (!user) return;
    var current = S.getTask(id, user);
    if (current.ok && current.task.status === status) return; // dropped on same column
    var res = S.setTaskStatus(id, user, status);
    if (res.ok) { U.toast(res.message); rerender(); }
    else U.toast(res.error, 'error');
  });

  document.addEventListener('dragend', function (e) {
    clearDropTargets();
    var card = e.target.closest ? e.target.closest('.task-card') : null;
    if (card) card.classList.remove('dragging');
    dragTaskId = null;
  });

  /* --------------------------------------------------------------------------
   * Init
   * ------------------------------------------------------------------------ */
  window.addEventListener('resize', function () {
    if (window.innerWidth > 860) closeSidebar();
  });
  window.addEventListener('hashchange', function () { route(true); });

  applyTheme((S.getPrefs() || {}).theme || 'light', false);
  route(true);
})();
