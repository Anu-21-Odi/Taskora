/* ============================================================================
 * TaskFlow — UI utilities (frontend-only build)
 * Icons, HTML escaping, toasts, modals, badges and shared UI filter state.
 * Loaded after store.js, before the view modules.
 * ========================================================================== */
(function () {
  'use strict';

  var S = window.TFStore;

  /* --------------------------------------------------------------------------
   * Icons (Lucide-style inline SVG, stroke = currentColor)
   * ------------------------------------------------------------------------ */
  var ICONS = {
    'layout-grid': '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    'folder': '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'activity': '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    'check-square': '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.6-5"/>',
    'circle': '<circle cx="12" cy="12" r="9"/>',
    'circle-dot': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    'pause-circle': '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    'sliders': '<line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.4"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.4"/>',
    'logout': '<path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'search': '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    'x': '<path d="M18 6 6 18M6 6l12 12"/>',
    'menu': '<path d="M4 7h16M4 12h16M4 17h16"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'eye': '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M10.73 5.08a10.74 10.74 0 0 1 11.21 6.57 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-1.44 2.49"/><path d="M14.08 14.16a3 3 0 0 1-4.24-4.24"/><path d="M17.48 17.5a10.75 10.75 0 0 1-15.42-5.15 1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.45-5.14"/><path d="m2 2 20 20"/>',
    'calendar': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    'alert-triangle': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
    'alert-circle': '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
    'flag': '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'user-plus': '<path d="M2 21a8 8 0 0 1 11.9-5.3"/><circle cx="10" cy="8" r="5"/><path d="M16 19h6M19 16v6"/>',
    'trash': '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
    'pencil': '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    'archive': '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    'restore': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    'copy': '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    'list': '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    'columns': '<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="11" rx="1"/><rect x="17" y="3" width="5" height="15" rx="1"/>',
    'inbox': '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7M19 12H5"/>',
    'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
    'shield': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    'monitor': '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>'
  };

  function icon(name, size) {
    var inner = ICONS[name] || ICONS['circle'];
    var s = size || 18;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  /* --------------------------------------------------------------------------
   * Escaping & text helpers — ALL user content passes through esc() before
   * being injected into HTML (XSS-safe rendering).
   * ------------------------------------------------------------------------ */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    var out = parts[0].charAt(0) + (parts.length > 1 ? parts[1].charAt(0) : (parts[0].charAt(1) || ''));
    return out.toUpperCase();
  }

  function avatar(name, size) {
    var style = size ? ' style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.4) + 'px"' : '';
    return '<span class="avatar" aria-hidden="true"' + style + '>' + esc(initials(name)) + '</span>';
  }

  function truncate(text, n) {
    var t = String(text || '');
    return t.length > n ? t.slice(0, n - 1).trim() + '…' : t;
  }

  /* --------------------------------------------------------------------------
   * Badges (status/priority always conveyed with icon + text, not colour alone)
   * ------------------------------------------------------------------------ */
  function taskStatusBadge(status) {
    if (status === 'in-progress') return '<span class="badge badge-in-progress">' + icon('circle-dot', 12) + 'In Progress</span>';
    if (status === 'completed') return '<span class="badge badge-completed">' + icon('check-circle', 12) + 'Completed</span>';
    return '<span class="badge badge-todo">' + icon('circle', 12) + 'To Do</span>';
  }

  function projectStatusBadge(status) {
    if (status === 'active') return '<span class="badge badge-active">' + icon('activity', 12) + 'Active</span>';
    if (status === 'on-hold') return '<span class="badge badge-on-hold">' + icon('pause-circle', 12) + 'On Hold</span>';
    if (status === 'completed') return '<span class="badge badge-completed">' + icon('check-circle', 12) + 'Completed</span>';
    return '<span class="badge badge-not-started">' + icon('circle', 12) + 'Not Started</span>';
  }

  function priorityBadge(priority) {
    var label = priority === 'high' ? 'High' : priority === 'low' ? 'Low' : 'Medium';
    return '<span class="badge badge-' + esc(priority) + '">' + icon('flag', 12) + label + '</span>';
  }

  function dueBadge(task) {
    var state = S.dueState(task);
    var days = S.daysUntil(task.dueDate);
    if (state === 'overdue') {
      var behind = Math.abs(days);
      return '<span class="badge badge-overdue">' + icon('alert-triangle', 12) + 'Overdue' + (behind > 0 ? ' ' + behind + 'd' : '') + '</span>';
    }
    if (state === 'today') return '<span class="badge badge-due-soon">' + icon('clock', 12) + 'Due today</span>';
    if (state === 'soon') return '<span class="badge badge-due-soon">' + icon('clock', 12) + 'Due in ' + days + 'd</span>';
    if (state === 'future') {
      return '<span class="badge badge-neutral">' + icon('calendar', 12) + S.formatDateShort(task.dueDate) + '</span>';
    }
    return '';
  }

  /** Human-readable due label for detail views. */
  function dueText(task) {
    if (!task.dueDate) return 'No due date';
    if (task.status === 'completed') return S.formatDate(task.dueDate) + ' (completed)';
    var days = S.daysUntil(task.dueDate);
    if (days < 0) return 'Overdue by ' + Math.abs(days) + (Math.abs(days) === 1 ? ' day' : ' days') + ' · ' + S.formatDate(task.dueDate);
    if (days === 0) return 'Due today · ' + S.formatDate(task.dueDate);
    if (days === 1) return 'Due tomorrow · ' + S.formatDate(task.dueDate);
    return 'Due in ' + days + ' days · ' + S.formatDate(task.dueDate);
  }

  function progressBar(pct, label) {
    var p = Math.max(0, Math.min(100, pct || 0));
    return '<div class="progress">' +
      '<div class="progress-track" role="progressbar" aria-valuenow="' + p + '" aria-valuemin="0" aria-valuemax="100" aria-label="Project progress">' +
      '<div class="progress-fill' + (p === 100 ? ' done' : '') + '" style="width:' + p + '%"></div></div>' +
      '<span class="progress-label">' + (label != null ? esc(label) : p + '%') + '</span></div>';
  }

  function emptyState(iconName, title, text, actionsHtml) {
    return '<div class="empty-state">' +
      '<span class="empty-icon">' + icon(iconName, 26) + '</span>' +
      '<h3>' + esc(title) + '</h3>' +
      '<p>' + esc(text) + '</p>' +
      (actionsHtml ? '<div>' + actionsHtml + '</div>' : '') +
      '</div>';
  }

  /* --------------------------------------------------------------------------
   * Toasts
   * ------------------------------------------------------------------------ */
  function toast(message, type) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' error' : '');
    el.innerHTML = '<span aria-hidden="true">' + icon(type === 'error' ? 'alert-triangle' : 'check-circle', 18) + '</span>' +
      '<span>' + esc(message) + '</span>' +
      '<button type="button" class="icon-btn toast-close" data-action="toast-close" aria-label="Dismiss notification">' + icon('x', 16) + '</button>';
    root.appendChild(el);
    window.setTimeout(function () { if (el.parentNode) el.remove(); }, 4200);
  }

  /* --------------------------------------------------------------------------
   * Modal (single modal at a time; content replaced on each open)
   * ------------------------------------------------------------------------ */
  var modalRoot = null;
  var modalResolver = null;
  var lastFocused = null;

  function root() {
    if (!modalRoot) modalRoot = document.getElementById('modal-root');
    return modalRoot;
  }

  function openModal(html, opts) {
    opts = opts || {};
    var r = root();
    if (!r) return;
    lastFocused = document.activeElement;
    r.innerHTML = '<div class="modal-overlay"><div class="modal' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.label || 'Dialog') + '">' + html + '</div></div>';
    var overlay = r.querySelector('.modal-overlay');
    overlay.addEventListener('mousedown', function (e) {
      if (e.target === overlay) closeModal(undefined);
    });
    var target = r.querySelector('[data-autofocus]') || r.querySelector('input, select, textarea, button');
    if (target) target.focus({ preventScroll: true });
  }

  function replaceModal(html) {
    var m = root() && root().querySelector('.modal');
    if (m) m.innerHTML = html;
  }

  function closeModal(result) {
    var r = root();
    if (r) r.innerHTML = '';
    if (modalResolver) {
      var resolve = modalResolver;
      modalResolver = null;
      resolve(result);
    }
    if (lastFocused && typeof lastFocused.focus === 'function') {
      try { lastFocused.focus({ preventScroll: true }); } catch (e) {}
    }
    lastFocused = null;
  }

  function isModalOpen() {
    var r = root();
    return !!(r && r.querySelector('.modal'));
  }

  function focusableInModal() {
    var r = root();
    if (!r) return [];
    var nodes = r.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!n.disabled && n.offsetParent !== null) out.push(n);
    }
    return out;
  }

  function modalEl() {
    var r = root();
    return r ? r.querySelector('.modal') : null;
  }

  /** Promise-based confirmation dialog. Resolves true/false. */
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      modalResolver = resolve;
      var html =
        '<div class="modal-head"><h2 id="confirm-title">' + esc(opts.title) + '</h2>' +
        '<button type="button" class="icon-btn" data-action="modal-close" aria-label="Cancel">' + icon('x', 18) + '</button></div>' +
        '<div class="modal-body">' + opts.body + '</div>' +
        '<div class="modal-foot">' +
        '<button type="button" class="btn btn-ghost" data-action="modal-close">Cancel</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" id="modal-confirm-btn">' + esc(opts.confirmLabel || 'Confirm') + '</button>' +
        '</div>';
      openModal(html, { label: opts.title });
      var btn = document.getElementById('modal-confirm-btn');
      if (btn) btn.addEventListener('click', function () { closeModal(true); });
    });
  }

  /* --------------------------------------------------------------------------
   * Form helpers: field-level errors + form alert bar
   * ------------------------------------------------------------------------ */
  function showFormErrors(form, errors) {
    if (!form || !errors) return;
    var firstInvalid = null;
    Object.keys(errors).forEach(function (key) {
      var span = form.querySelector('[data-error-for="' + key + '"]');
      if (span) span.textContent = errors[key];
      var input = form.querySelector('[name="' + key + '"]');
      if (input) {
        var field = input.closest('.field');
        if (field) field.classList.add('invalid');
        input.setAttribute('aria-invalid', 'true');
        if (!firstInvalid) firstInvalid = input;
      }
    });
    if (firstInvalid) firstInvalid.focus({ preventScroll: true });
  }

  function clearFormErrors(form) {
    if (!form) return;
    form.querySelectorAll('[data-error-for]').forEach(function (s) { s.textContent = ''; });
    form.querySelectorAll('.field.invalid').forEach(function (f) { f.classList.remove('invalid'); });
    form.querySelectorAll('[aria-invalid]').forEach(function (i) { i.removeAttribute('aria-invalid'); });
  }

  function alertInForm(form, message, type) {
    if (!form) return;
    var box = form.querySelector('[data-form-alert]');
    if (!box) return;
    box.className = 'form-alert ' + (type === 'success' ? 'success' : 'error');
    box.textContent = message;
    box.hidden = false;
  }

  function hideFormAlert(form) {
    if (!form) return;
    var box = form.querySelector('[data-form-alert]');
    if (box) { box.hidden = true; box.textContent = ''; }
  }

  /* --------------------------------------------------------------------------
   * Shared UI state (filters/view preferences survive re-renders)
   * ------------------------------------------------------------------------ */
  var state = {
    projects: { query: '', status: 'all', sort: 'updated', showArchived: false },
    myTasks: { query: '', project: 'all', status: 'all', priority: 'all', due: 'all', view: 'board' },
    projectTasks: {}
  };

  function projectTaskState(projectId) {
    if (!state.projectTasks[projectId]) {
      state.projectTasks[projectId] = { query: '', status: 'all', priority: 'all', due: 'all', view: 'board' };
    }
    return state.projectTasks[projectId];
  }

  function isTaskFilterActive(f, includeProject) {
    return !!(f.query || f.status !== 'all' || f.priority !== 'all' || f.due !== 'all' ||
      (includeProject && f.project && f.project !== 'all'));
  }

  function resetTaskFilters(f) {
    f.query = ''; f.status = 'all'; f.priority = 'all'; f.due = 'all';
    if ('project' in f) f.project = 'all';
  }

  function resetProjectFilters() {
    state.projects.query = '';
    state.projects.status = 'all';
    state.projects.sort = 'updated';
  }

  /* --------------------------------------------------------------------------
   * Public UI API
   * ------------------------------------------------------------------------ */
  window.TFUI = {
    esc: esc,
    icon: icon,
    initials: initials,
    avatar: avatar,
    truncate: truncate,
    taskStatusBadge: taskStatusBadge,
    projectStatusBadge: projectStatusBadge,
    priorityBadge: priorityBadge,
    dueBadge: dueBadge,
    dueText: dueText,
    progressBar: progressBar,
    emptyState: emptyState,
    toast: toast,
    openModal: openModal,
    replaceModal: replaceModal,
    closeModal: closeModal,
    isModalOpen: isModalOpen,
    focusableInModal: focusableInModal,
    modalEl: modalEl,
    confirm: confirmDialog,
    showFormErrors: showFormErrors,
    clearFormErrors: clearFormErrors,
    alertInForm: alertInForm,
    hideFormAlert: hideFormAlert,
    state: state,
    projectTaskState: projectTaskState,
    isTaskFilterActive: isTaskFilterActive,
    resetTaskFilters: resetTaskFilters,
    resetProjectFilters: resetProjectFilters
  };
})();
