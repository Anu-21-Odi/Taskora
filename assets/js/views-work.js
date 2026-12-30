/* ============================================================================
 * TaskFlow — Work views (frontend-only build)
 * Project workspace (board + list), My Tasks, task create/edit/detail
 * modals, project members and settings. Extends window.TFViews from
 * views-core.js. All interactions use delegation attributes handled in app.js.
 * ========================================================================== */
(function () {
  'use strict';

  var S = window.TFStore;
  var U = window.TFUI;

  function icon(name, size) { return U.icon(name, size); }
  function esc(v) { return U.esc(v); }

  function priorityWeight(p) { return p === 'high' ? 0 : p === 'medium' ? 1 : 2; }

  function findMember(projectId, memberId) {
    if (!memberId) return null;
    var members = S.membersForProject(projectId);
    for (var i = 0; i < members.length; i++) {
      if (members[i].id === memberId) return members[i];
    }
    return null;
  }

  /* --------------------------------------------------------------------------
   * Filtering & sorting (FILTER-01..09)
   * ------------------------------------------------------------------------ */
  function dueFilterMatch(task, kind) {
    var state = S.dueState(task);
    switch (kind) {
      case 'overdue': return state === 'overdue';
      case 'today': return state === 'today';
      case 'next7': return state === 'today' || state === 'soon';
      case 'none': return !task.dueDate;
      default: return true;
    }
  }

  function applyTaskFilters(tasks, f) {
    var list = tasks.slice();
    if (f.status !== 'all') list = list.filter(function (t) { return t.status === f.status; });
    if (f.priority !== 'all') list = list.filter(function (t) { return t.priority === f.priority; });
    if (f.due && f.due !== 'all') list = list.filter(function (t) { return dueFilterMatch(t, f.due); });
    if (f.query) {
      var q = f.query.toLowerCase();
      list = list.filter(function (t) {
        return (t.title + ' ' + (t.description || '')).toLowerCase().indexOf(q) !== -1;
      });
    }
    return list;
  }

  /** Board/list order: soonest due first (no-date last), then priority, then recent. */
  function sortTasks(tasks) {
    return tasks.slice().sort(function (a, b) {
      var da = a.dueDate || '9999-12-31';
      var db = b.dueDate || '9999-12-31';
      if (da !== db) return da < db ? -1 : 1;
      if (priorityWeight(a.priority) !== priorityWeight(b.priority)) {
        return priorityWeight(a.priority) - priorityWeight(b.priority);
      }
      return b.updatedAt - a.updatedAt;
    });
  }

  /* --------------------------------------------------------------------------
   * Task snippets: status select, assignee, card, board, list table
   * ------------------------------------------------------------------------ */
  function statusSelectHtml(task) {
    var opts = S.TASK_STATUSES.map(function (st) {
      return '<option value="' + st + '"' + (task.status === st ? ' selected' : '') + '>' + esc(S.statusLabel(st)) + '</option>';
    }).join('');
    return '<select class="input status-select" data-change="task-status" data-id="' + task.id + '" aria-label="Change status for ' + esc(task.title) + '">' + opts + '</select>';
  }

  function assigneeHtml(task) {
    var member = findMember(task.projectId, task.assigneeId);
    if (member) {
      return '<span style="display:inline-flex;align-items:center;gap:6px;min-width:0">' +
        U.avatar(member.name, 22) + '<span>' + esc(member.name) + '</span></span>';
    }
    return '<span class="text-muted" style="display:inline-flex;align-items:center;gap:6px">' + icon('user', 14) + 'Unassigned</span>';
  }

  function taskCardHtml(task, user, opts) {
    var projectLine = opts.showProject
      ? '<div class="t-sub" style="margin-bottom:6px">' + esc(window.TFViews.projectName(user, task.projectId)) + '</div>'
      : '';
    return '<article class="task-card" draggable="true" tabindex="0" data-action="open-task" data-id="' + task.id + '" data-task-id="' + task.id + '" aria-label="Open task: ' + esc(task.title) + '">' +
      '<button type="button" class="link-btn t-title-btn" data-action="open-task" data-id="' + task.id + '">' + esc(task.title) + '</button>' +
      projectLine +
      '<div class="t-meta">' + U.priorityBadge(task.priority) + U.dueBadge(task) + '</div>' +
      '<div class="t-foot"><span class="grow">' + assigneeHtml(task) + '</span>' + statusSelectHtml(task) + '</div>' +
      '</article>';
  }

  function boardHtml(tasks, user, opts) {
    var sorted = sortTasks(tasks);
    var cols = S.TASK_STATUSES.map(function (st) {
      var colTasks = sorted.filter(function (t) { return t.status === st; });
      var headIcon = st === 'todo' ? 'circle' : st === 'in-progress' ? 'circle-dot' : 'check-circle';
      var body = colTasks.length
        ? colTasks.map(function (t) { return taskCardHtml(t, user, opts); }).join('')
        : '<p class="board-empty">No tasks here yet.</p>' +
          (st === 'todo' && opts.addProjectId
            ? '<div style="text-align:center;padding-bottom:8px"><button type="button" class="link-btn" data-action="create-task" data-project-id="' + opts.addProjectId + '">' + icon('plus', 14) + ' Add a task</button></div>'
            : '');
      return '<section class="board-col" data-status="' + st + '" aria-label="' + esc(S.statusLabel(st)) + ' tasks">' +
        '<div class="board-col-head">' + icon(headIcon, 16) + esc(S.statusLabel(st)) +
        '<span class="count">' + colTasks.length + '</span></div>' + body + '</section>';
    }).join('');
    return '<div class="board">' + cols + '</div>';
  }

  function taskListHtml(tasks, user, opts) {
    var sorted = sortTasks(tasks);
    var rows = sorted.map(function (t) {
      var member = findMember(t.projectId, t.assigneeId);
      var assigneeCell = member
        ? '<span style="display:inline-flex;align-items:center;gap:8px">' + U.avatar(member.name, 26) + esc(member.name) + '</span>'
        : '<span class="text-muted">Unassigned</span>';
      var titleAttr = esc(t.title);
      return '<tr>' +
        '<td class="t-title-cell"><button type="button" class="link-btn t-title-btn" data-action="open-task" data-id="' + t.id + '">' + esc(t.title) + '</button>' +
        (t.description ? '<div class="t-sub">' + esc(U.truncate(t.description, 70)) + '</div>' : '') + '</td>' +
        (opts.showProject ? '<td>' + esc(TFViews.projectName(user, t.projectId)) + '</td>' : '') +
        '<td>' + statusSelectHtml(t) + '</td>' +
        '<td>' + U.priorityBadge(t.priority) + '</td>' +
        '<td><span style="display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center">' +
        esc(t.dueDate ? S.formatDate(t.dueDate) : 'No due date') + U.dueBadge(t) + '</span></td>' +
        '<td>' + assigneeCell + '</td>' +
        '<td><span style="display:inline-flex;gap:2px">' +
        '<button type="button" class="icon-btn" data-action="edit-task" data-id="' + t.id + '" title="Edit task" aria-label="Edit task ' + titleAttr + '">' + icon('pencil', 16) + '</button>' +
        '<button type="button" class="icon-btn" data-action="duplicate-task" data-id="' + t.id + '" title="Duplicate task" aria-label="Duplicate task ' + titleAttr + '">' + icon('copy', 16) + '</button>' +
        '<button type="button" class="icon-btn danger" data-action="delete-task" data-id="' + t.id + '" title="Delete task" aria-label="Delete task ' + titleAttr + '">' + icon('trash', 16) + '</button>' +
        '</span></td></tr>';
    }).join('');

    return '<div class="table-wrap"><table class="task-table"><thead><tr>' +
      '<th>Task</th>' +
      (opts.showProject ? '<th>Project</th>' : '') +
      '<th>Status</th><th>Priority</th><th>Due date</th><th>Assignee</th>' +
      '<th><span class="sr-only">Actions</span></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  /* --------------------------------------------------------------------------
   * Toolbar + results (shared by project workspace and My Tasks)
   * ------------------------------------------------------------------------ */
  function tasksToolbarHtml(user, f, opts) {
    var scopeAttrs = ' data-scope="' + opts.scope + '"' + (opts.projectId ? ' data-project-id="' + opts.projectId + '"' : '');
    var isMine = opts.scope === 'mine';

    var boardChip = '<button type="button" class="chip-btn" data-action="view-toggle" data-view="board" aria-pressed="' + (f.view === 'board') + '"' + scopeAttrs + '>' + icon('columns', 14) + 'Board</button>';
    var listChip = '<button type="button" class="chip-btn" data-action="view-toggle" data-view="list" aria-pressed="' + (f.view === 'list') + '"' + scopeAttrs + '>' + icon('list', 14) + 'List</button>';

    var projectSelect = '';
    if (isMine) {
      var projOpts = '<option value="all"' + (f.project === 'all' ? ' selected' : '') + '>All projects</option>' +
        S.myProjects(user, true).map(function (p) {
          var label = p.name + (p.archived ? ' (archived)' : '');
          return '<option value="' + p.id + '"' + (f.project === p.id ? ' selected' : '') + '>' + esc(label) + '</option>';
        }).join('');
      projectSelect = '<select class="input select" data-change="tasks-project" data-scope="mine" aria-label="Filter tasks by project">' + projOpts + '</select>';
    }

    var statusOpts = '<option value="all"' + (f.status === 'all' ? ' selected' : '') + '>All statuses</option>' +
      S.TASK_STATUSES.map(function (st) {
        return '<option value="' + st + '"' + (f.status === st ? ' selected' : '') + '>' + esc(S.statusLabel(st)) + '</option>';
      }).join('');

    var priorityOpts = '<option value="all"' + (f.priority === 'all' ? ' selected' : '') + '>All priorities</option>' +
      S.PRIORITIES.map(function (pr) {
        var label = pr.charAt(0).toUpperCase() + pr.slice(1);
        return '<option value="' + pr + '"' + (f.priority === pr ? ' selected' : '') + '>' + label + '</option>';
      }).join('');

    var dueOpts = [
      ['all', 'All due dates'], ['overdue', 'Overdue'], ['today', 'Due today'],
      ['next7', 'Due within 7 days'], ['none', 'No due date']
    ].map(function (o) {
      return '<option value="' + o[0] + '"' + (f.due === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('');

    var clearBtn = U.isTaskFilterActive(f, isMine)
      ? '<button type="button" class="link-btn" data-action="' + (opts.scope === 'project' ? 'clear-project-filters' : 'clear-tasks-filters') + '"' +
        (opts.projectId ? ' data-project-id="' + opts.projectId + '"' : '') + '>Clear filters</button>'
      : '';

    return '<div class="toolbar">' +
      '<div class="filter-row" role="group" aria-label="Task view">' + boardChip + listChip + '</div>' +
      '<div class="search-wrap input-wrap"><span class="input-icon">' + icon('search', 16) + '</span>' +
      '<input class="input" type="search" data-input="task-search"' + scopeAttrs + ' placeholder="Search tasks by title or description…" value="' + esc(f.query) + '" aria-label="Search tasks"></div>' +
      projectSelect +
      '<select class="input select" data-change="tasks-status"' + scopeAttrs + ' aria-label="Filter tasks by status">' + statusOpts + '</select>' +
      '<select class="input select" data-change="tasks-priority"' + scopeAttrs + ' aria-label="Filter tasks by priority">' + priorityOpts + '</select>' +
      '<select class="input select" data-change="tasks-due"' + scopeAttrs + ' aria-label="Filter tasks by due date">' + dueOpts + '</select>' +
      clearBtn +
      '</div>';
  }

  function tasksResultsHtml(user, allTasks, f, opts) {
    var list = applyTaskFilters(allTasks, f);
    if (!list.length) {
      if (U.isTaskFilterActive(f, opts.scope === 'mine')) {
        return U.emptyState('search', 'No tasks match',
          'No tasks match your current search or filters. Try different terms, or clear the filters to see everything.',
          '<button type="button" class="btn btn-secondary" data-action="' +
          (opts.scope === 'project' ? 'clear-project-filters' : 'clear-tasks-filters') + '"' +
          (opts.projectId ? ' data-project-id="' + opts.projectId + '"' : '') + '>Clear filters</button>');
      }
      var addBtn = opts.addProjectId
        ? '<button type="button" class="btn btn-primary" data-action="create-task" data-project-id="' + opts.addProjectId + '">' + icon('plus', 16) + 'Add your first task</button>'
        : '<button type="button" class="btn btn-primary" data-action="create-task">' + icon('plus', 16) + 'Create a task</button>';
      return U.emptyState('check-square', 'No tasks yet',
        'Tasks will appear here once you add them. Give the first one a title, a priority and a due date.',
        addBtn);
    }
    return f.view === 'list' ? taskListHtml(list, user, opts) : boardHtml(list, user, opts);
  }

  /* --------------------------------------------------------------------------
   * Project workspace
   * ------------------------------------------------------------------------ */
  function membersCardHtml(user, project) {
    var members = S.membersForProject(project.id);
    var rows = members.map(function (m) {
      var badgeClass = m.role === 'Owner' ? 'badge-active' : m.role === 'Manager' ? 'badge-in-progress' : 'badge-neutral';
      var removeBtn = m.role !== 'Owner'
        ? '<button type="button" class="icon-btn danger" data-action="remove-member" data-project-id="' + project.id + '" data-member-id="' + m.id + '" title="Remove member" aria-label="Remove ' + esc(m.name) + ' from project">' + icon('trash', 16) + '</button>'
        : '';
      return '<div class="member-row">' + U.avatar(m.name, 36) +
        '<div class="grow"><div class="name">' + esc(m.name) + '</div><div class="email">' + esc(m.email) + '</div></div>' +
        '<span class="badge ' + badgeClass + '">' + esc(m.role) + '</span>' + removeBtn + '</div>';
    }).join('');

    return '<section class="card section-gap">' +
      '<div class="card-head"><h2>Project members</h2>' +
      '<span class="text-muted" style="font-size:13px">(' + members.length + ')</span><span class="grow"></span>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="add-member" data-project-id="' + project.id + '">' + icon('user-plus', 15) + 'Add member</button></div>' +
      rows +
      '<p class="text-muted" style="font-size:12.5px;margin-top:10px">Demo members are stored locally in this browser — no invitation emails are sent and members cannot sign in.</p>' +
      '</section>';
  }

  function renderProjectWorkspace(user, projectId) {
    document.title = 'Project — TaskFlow';
    var r = S.getProject(projectId, user);
    if (!r.ok) {
      return '<div class="page-head"><div class="grow"><h1>Project not found</h1>' +
        '<p class="sub">' + esc(r.error) + '</p></div></div>' +
        U.emptyState('alert-triangle', 'We could not open this project',
          'It may have been deleted, or you may not have access to it.',
          '<a class="btn btn-primary" href="#/projects">Back to projects</a>');
    }

    var p = r.project;
    var tasks = S.tasksForProject(p.id);
    var st = S.taskStats(tasks);
    var pct = S.progress(tasks);
    var f = U.projectTaskState(p.id);

    var badges = U.projectStatusBadge(p.status) +
      (p.archived ? '<span class="badge badge-archived">' + icon('archive', 12) + 'Archived</span>' : '') +
      (S.projectPastDue(p) ? '<span class="badge badge-overdue">' + icon('alert-triangle', 12) + 'Past due</span>' : '');

    var archiveBtn = p.archived
      ? '<button type="button" class="btn btn-secondary" data-action="archive-project" data-id="' + p.id + '" data-archive="false">' + icon('restore', 16) + 'Restore</button>'
      : '<button type="button" class="btn btn-secondary" data-action="archive-project" data-id="' + p.id + '" data-archive="true">' + icon('archive', 16) + 'Archive</button>';

    var html = '<a class="link-btn" href="#/projects" style="display:inline-flex;gap:6px;align-items:center;margin-bottom:10px">' + icon('arrow-left', 15) + 'All projects</a>' +

      '<div class="page-head"><div class="grow">' +
      '<h1>' + esc(p.name) + '</h1>' +
      '<p class="sub">' + esc(p.description || 'No description yet.') + '</p>' +
      '<p style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">' + badges + '</p>' +
      '</div><div class="page-actions">' +
      '<button type="button" class="btn btn-secondary" data-action="edit-project" data-id="' + p.id + '">' + icon('pencil', 16) + 'Edit</button>' +
      archiveBtn +
      '<button type="button" class="btn btn-danger-soft" data-action="delete-project" data-id="' + p.id + '">' + icon('trash', 16) + 'Delete</button>' +
      (p.archived ? '' : '<button type="button" class="btn btn-primary" data-action="create-task" data-project-id="' + p.id + '">' + icon('plus', 16) + 'Add task</button>') +
      '</div></div>';

    if (p.archived) {
      html += '<div class="alert info">' + icon('archive', 17) +
        '<span>This project is archived and hidden from active lists. ' +
        '<button type="button" class="link-btn" data-action="archive-project" data-id="' + p.id + '" data-archive="false">Restore it</button> to add new tasks.</span></div>';
    }

    html += '<section class="card">' +
      '<div class="detail-grid">' +
      '<div class="detail-item"><div class="k">Status</div><div class="v">' + U.projectStatusBadge(p.status) + '</div></div>' +
      '<div class="detail-item"><div class="k">Due date</div><div class="v">' + esc(U.dueText(p)) + '</div></div>' +
      '<div class="detail-item"><div class="k">Start date</div><div class="v">' + esc(p.startDate ? S.formatDate(p.startDate) : 'Not set') + '</div></div>' +
      '<div class="detail-item"><div class="k">Tasks</div><div class="v">' + st.completed + ' of ' + st.total + ' completed</div></div>' +
      '</div>' +
      '<div style="margin-top:16px">' + U.progressBar(pct) + '</div>' +
      '<p class="text-muted" style="font-size:12.5px;margin-top:8px">' +
      'Progress = completed ÷ total tasks. To do: ' + st.todo + ' · In progress: ' + st.inProgress +
      ' · Completed: ' + st.completed + ' · Overdue: ' + st.overdue + '</p>' +
      '</section>';

    html += '<div class="section-gap">' +
      tasksToolbarHtml(user, f, { scope: 'project', projectId: p.id }) +
      '<div id="project-tasks-results">' +
      tasksResultsHtml(user, tasks, f, { scope: 'project', projectId: p.id, showProject: false, addProjectId: p.archived ? null : p.id }) +
      '</div></div>';

    html += membersCardHtml(user, p);
    return html;
  }

  function refreshProjectTasks(user, projectId) {
    var el = document.getElementById('project-tasks-results');
    if (!el) return;
    var r = S.getProject(projectId, user);
    if (!r.ok) return;
    el.innerHTML = tasksResultsHtml(user, S.tasksForProject(projectId), U.projectTaskState(projectId), {
      scope: 'project', projectId: projectId, showProject: false,
      addProjectId: r.project.archived ? null : projectId
    });
  }

  /* --------------------------------------------------------------------------
   * My Tasks
   * ------------------------------------------------------------------------ */
  function renderMyTasks(user) {
    document.title = 'My Tasks — TaskFlow';
    var f = U.state.myTasks;
    var all = S.allMyTasks(user);
    var st = S.taskStats(all);

    var summary = '<span class="badge badge-todo">' + icon('circle', 12) + 'To Do · ' + st.todo + '</span>' +
      '<span class="badge badge-in-progress">' + icon('circle-dot', 12) + 'In Progress · ' + st.inProgress + '</span>' +
      '<span class="badge badge-completed">' + icon('check-circle', 12) + 'Completed · ' + st.completed + '</span>' +
      '<span class="badge ' + (st.overdue ? 'badge-overdue' : 'badge-neutral') + '">' + icon('alert-triangle', 12) + 'Overdue · ' + st.overdue + '</span>';

    return '<div class="page-head"><div class="grow">' +
      '<h1>My Tasks</h1>' +
      '<p class="sub">Every task across your projects, in one place.</p></div>' +
      '<div class="page-actions">' +
      '<button type="button" class="btn btn-primary" data-action="create-task">' + icon('plus', 16) + 'New task</button>' +
      '</div></div>' +
      '<div class="filter-row" style="margin-bottom:16px" aria-label="Task summary">' + summary + '</div>' +
      tasksToolbarHtml(user, f, { scope: 'mine' }) +
      '<div id="tasks-results">' + myTasksResultsHtml(user) + '</div>';
  }

  function myTasksResultsHtml(user) {
    var f = U.state.myTasks;
    var tasks = S.allMyTasks(user);
    if (f.project !== 'all') tasks = tasks.filter(function (t) { return t.projectId === f.project; });
    return tasksResultsHtml(user, tasks, f, { scope: 'mine', showProject: true, addProjectId: null });
  }

  function refreshMyTasks(user) {
    var el = document.getElementById('tasks-results');
    if (el) el.innerHTML = myTasksResultsHtml(user || S.currentUser());
  }

  /* --------------------------------------------------------------------------
   * Task create / edit modal
   * ------------------------------------------------------------------------ */
  function assigneeOptionsHtml(projectId, selectedId) {
    var members = S.membersForProject(projectId);
    var opts = '<option value="">Unassigned</option>' + members.map(function (m) {
      return '<option value="' + m.id + '"' + (m.id === selectedId ? ' selected' : '') + '>' +
        esc(m.name) + ' — ' + esc(m.role) + '</option>';
    }).join('');
    return opts;
  }

  function rebuildAssigneeOptions(projectId, selectedId) {
    var sel = document.getElementById('tf-assignee');
    if (sel) sel.innerHTML = assigneeOptionsHtml(projectId, selectedId || '');
  }

  function openTaskForm(user, opts) {
    opts = opts || {};
    var task = null;
    var project = null;
    if (opts.taskId) {
      var r = S.getTask(opts.taskId, user);
      if (!r.ok) { U.toast(r.error, 'error'); return; }
      task = r.task;
      project = r.project;
    }
    var active = S.myProjects(user, false);
    if (!task && !active.length) {
      U.toast('Create a project first, then add tasks to it.', 'error');
      if (location.hash !== '#/projects') location.hash = '#/projects';
      return;
    }

    var preselectId = task ? task.projectId : '';
    if (!task && opts.projectId && active.some(function (p) { return p.id === opts.projectId; })) {
      preselectId = opts.projectId;
    }
    if (!preselectId) preselectId = active.length ? active[0].id : (project ? project.id : '');

    var projectOpts = active.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === preselectId ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    }).join('');
    if (task && project && project.archived) {
      projectOpts += '<option value="' + project.id + '" selected>' + esc(project.name) + ' (archived)</option>';
    }

    var statusOpts = S.TASK_STATUSES.map(function (st) {
      var selected = task ? task.status === st : st === 'todo';
      return '<option value="' + st + '"' + (selected ? ' selected' : '') + '>' + esc(S.statusLabel(st)) + '</option>';
    }).join('');
    var priorityOpts = S.PRIORITIES.map(function (pr) {
      var selected = task ? task.priority === pr : pr === 'medium';
      var label = pr.charAt(0).toUpperCase() + pr.slice(1);
      return '<option value="' + pr + '"' + (selected ? ' selected' : '') + '>' + label + '</option>';
    }).join('');

    var cancelBtn = task
      ? '<button type="button" class="btn btn-ghost" data-action="task-form-cancel" data-id="' + task.id + '">Cancel</button>'
      : '<button type="button" class="btn btn-ghost" data-action="modal-close">Cancel</button>';

    var html =
      '<div class="modal-head"><h2>' + icon('check-square', 20) + ' ' + (task ? 'Edit task' : 'Create task') + '</h2>' +
      '<button type="button" class="icon-btn" data-action="modal-close" aria-label="Close">' + icon('x', 18) + '</button></div>' +
      '<form data-form="task"' + (task ? ' data-id="' + task.id + '"' : '') + ' novalidate>' +
      '<div class="modal-body">' +
      '<div class="form-alert error" data-form-alert role="alert" hidden></div>' +

      '<div class="field"><label for="tf-title">Task title *</label>' +
      '<input class="input" type="text" id="tf-title" name="title" data-autofocus value="' + (task ? esc(task.title) : '') + '" placeholder="e.g. Design the new landing hero" maxlength="140">' +
      '<p class="error-msg" data-error-for="title"></p></div>' +

      '<div class="field"><label for="tf-project">Project *</label>' +
      '<select class="input" id="tf-project" name="projectId" data-change="task-form-project">' + projectOpts + '</select>' +
      '<p class="error-msg" data-error-for="projectId"></p></div>' +

      '<div class="field"><label for="tf-desc">Description</label>' +
      '<textarea class="input" id="tf-desc" name="description" placeholder="Details, instructions or acceptance notes (optional)">' + (task ? esc(task.description) : '') + '</textarea>' +
      '<p class="error-msg" data-error-for="description"></p></div>' +

      '<div class="form-grid cols-2">' +
      '<div class="field"><label for="tf-status">Status</label>' +
      '<select class="input" id="tf-status" name="status">' + statusOpts + '</select>' +
      '<p class="error-msg" data-error-for="status"></p></div>' +
      '<div class="field"><label for="tf-priority">Priority</label>' +
      '<select class="input" id="tf-priority" name="priority">' + priorityOpts + '</select>' +
      '<p class="error-msg" data-error-for="priority"></p></div>' +
      '</div>' +

      '<div class="form-grid cols-2">' +
      '<div class="field"><label for="tf-due">Due date</label>' +
      '<input class="input" type="date" id="tf-due" name="dueDate" value="' + (task ? esc(task.dueDate) : '') + '">' +
      '<p class="error-msg" data-error-for="dueDate"></p></div>' +
      '<div class="field"><label for="tf-assignee">Assignee</label>' +
      '<select class="input" id="tf-assignee" name="assigneeId">' + assigneeOptionsHtml(preselectId, task ? task.assigneeId : '') + '</select>' +
      '<p class="hint">Optional — members of the selected project.</p>' +
      '<p class="error-msg" data-error-for="assigneeId"></p></div>' +
      '</div>' +
      '</div>' +
      '<div class="modal-foot">' +
      cancelBtn +
      '<button type="submit" class="btn btn-primary">' + icon('check', 16) + (task ? 'Save changes' : 'Create task') + '</button>' +
      '</div></form>';

    U.openModal(html, { label: task ? 'Edit task' : 'Create task' });
  }

  /* --------------------------------------------------------------------------
   * Task detail modal
   * ------------------------------------------------------------------------ */
  function taskDetailHtml(user, task, project) {
    var member = findMember(task.projectId, task.assigneeId);
    var assignee = member
      ? '<span style="display:inline-flex;align-items:center;gap:8px">' + U.avatar(member.name, 28) + esc(member.name) +
        ' <span class="text-muted" style="font-size:12.5px">(' + esc(member.role) + ')</span></span>'
      : '<span class="text-muted">Unassigned</span>';

    var description = task.description
      ? '<div class="detail-desc">' + esc(task.description) + '</div>'
      : '<p class="text-muted">No description provided.</p>';

    return '<div class="modal-head"><h2>' + esc(task.title) + '</h2>' +
      '<button type="button" class="icon-btn" data-action="modal-close" aria-label="Close">' + icon('x', 18) + '</button></div>' +
      '<div class="modal-body">' +
      '<div class="detail-grid">' +
      '<div class="detail-item"><div class="k">Project</div><div class="v">' +
      '<a href="#/projects/' + project.id + '" data-action="modal-close">' + esc(project.name) + '</a></div></div>' +
      '<div class="detail-item"><div class="k">Status</div><div class="v">' +
      '<span style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap">' + U.taskStatusBadge(task.status) + statusSelectHtml(task) + '</span></div></div>' +
      '<div class="detail-item"><div class="k">Priority</div><div class="v">' + U.priorityBadge(task.priority) + '</div></div>' +
      '<div class="detail-item"><div class="k">Due date</div><div class="v">' + esc(U.dueText(task)) +
      (U.dueBadge(task) ? ' ' + U.dueBadge(task) : '') + '</div></div>' +
      '<div class="detail-item"><div class="k">Assignee</div><div class="v">' + assignee + '</div></div>' +
      '<div class="detail-item"><div class="k">Created</div><div class="v">' + esc(S.formatTimestamp(task.createdAt)) + '</div></div>' +
      '<div class="detail-item"><div class="k">Last updated</div><div class="v">' + esc(S.formatTimestamp(task.updatedAt)) + '</div></div>' +
      '<div class="detail-item"><div class="k">Completed</div><div class="v">' +
      (task.completedAt ? esc(S.formatTimestamp(task.completedAt)) : '<span class="text-muted">Not completed yet</span>') + '</div></div>' +
      '</div>' +
      '<div style="margin-top:16px"><div class="k" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);font-weight:700;margin-bottom:6px">Description</div>' +
      description + '</div>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button type="button" class="btn btn-danger-soft" style="margin-right:auto" data-action="delete-task" data-id="' + task.id + '">' + icon('trash', 15) + 'Delete</button>' +
      '<button type="button" class="btn btn-secondary" data-action="duplicate-task" data-id="' + task.id + '">' + icon('copy', 15) + 'Duplicate</button>' +
      '<button type="button" class="btn btn-primary" data-action="edit-task" data-id="' + task.id + '">' + icon('pencil', 15) + 'Edit task</button>' +
      '<button type="button" class="btn btn-ghost" data-action="modal-close">Close</button>' +
      '</div>';
  }

  function openTaskDetail(user, taskId) {
    var r = S.getTask(taskId, user);
    if (!r.ok) { U.toast(r.error, 'error'); return; }
    U.openModal(taskDetailHtml(user, r.task, r.project), { wide: true, label: 'Task details' });
    var m = U.modalEl();
    if (m) { m.dataset.kind = 'task-detail'; m.dataset.taskId = r.task.id; }
  }

  function refreshTaskDetailIfOpen(user) {
    var m = U.modalEl();
    if (!m || m.dataset.kind !== 'task-detail' || !m.dataset.taskId) return;
    var r = S.getTask(m.dataset.taskId, user);
    if (!r.ok) { U.closeModal(); return; }
    U.replaceModal(taskDetailHtml(user, r.task, r.project));
    var m2 = U.modalEl();
    if (m2) {
      m2.dataset.kind = 'task-detail';
      m2.dataset.taskId = r.task.id;
      var sel = m2.querySelector('[data-change="task-status"]');
      if (sel) sel.focus({ preventScroll: true });
    }
  }

  /* --------------------------------------------------------------------------
   * Add member modal
   * ------------------------------------------------------------------------ */
  function openMemberForm(user, projectId) {
    var r = S.getProject(projectId, user);
    if (!r.ok) { U.toast(r.error, 'error'); return; }
    var html =
      '<div class="modal-head"><h2>' + icon('user-plus', 20) + ' Add member</h2>' +
      '<button type="button" class="icon-btn" data-action="modal-close" aria-label="Close">' + icon('x', 18) + '</button></div>' +
      '<form data-form="member" data-project-id="' + projectId + '" novalidate>' +
      '<div class="modal-body">' +
      '<p class="text-muted" style="margin-bottom:14px;font-size:14px">Add someone to <strong style="color:var(--text)">' + esc(r.project.name) + '</strong> so tasks can be assigned to them.</p>' +
      '<div class="form-alert error" data-form-alert role="alert" hidden></div>' +
      '<div class="field"><label for="mf-name">Name *</label>' +
      '<input class="input" type="text" id="mf-name" name="name" data-autofocus placeholder="Member name">' +
      '<p class="error-msg" data-error-for="name"></p></div>' +
      '<div class="field"><label for="mf-email">Email *</label>' +
      '<input class="input" type="email" id="mf-email" name="email" placeholder="member@example.com">' +
      '<p class="error-msg" data-error-for="email"></p></div>' +
      '<div class="field"><label for="mf-role">Role</label>' +
      '<select class="input" id="mf-role" name="role">' +
      '<option value="Member" selected>Member</option><option value="Manager">Manager</option></select>' +
      '<p class="hint">Demo only: members are stored locally in this browser; no invitation is sent.</p>' +
      '<p class="error-msg" data-error-for="role"></p></div>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button type="button" class="btn btn-ghost" data-action="modal-close">Cancel</button>' +
      '<button type="submit" class="btn btn-primary">' + icon('user-plus', 15) + 'Add member</button>' +
      '</div></form>';
    U.openModal(html, { label: 'Add member' });
  }

  /* --------------------------------------------------------------------------
   * Settings
   * ------------------------------------------------------------------------ */
  function renderSettings(user) {
    document.title = 'Settings — TaskFlow';
    return '<div class="page-head"><div class="grow">' +
      '<h1>Settings</h1>' +
      '<p class="sub">Profile and preferences for your local demo workspace.</p></div></div>' +

      '<div class="settings-grid">' +

      '<section class="card"><div class="card-head"><h2>Profile</h2></div>' +
      '<form data-form="settings-profile" novalidate>' +
      '<div class="form-alert error" data-form-alert role="alert" hidden></div>' +
      '<div class="field"><label for="st-name">Full name</label>' +
      '<input class="input" type="text" id="st-name" name="name" autocomplete="name" value="' + esc(user.name) + '">' +
      '<p class="error-msg" data-error-for="name"></p></div>' +
      '<div class="field"><label for="st-email">Email address</label>' +
      '<input class="input" type="email" id="st-email" name="email" autocomplete="email" value="' + esc(user.email) + '">' +
      '<p class="error-msg" data-error-for="email"></p></div>' +
      '<button type="submit" class="btn btn-primary">' + icon('check', 16) + 'Save changes</button>' +
      '</form>' +
      '<p class="text-muted" style="font-size:12.5px;margin-top:14px">Demo build only: changes are saved in this browser (localStorage). There is no server account to update, and the demo password stays the same.</p>' +
      '</section>' +

      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<section class="card"><div class="card-head"><h2>Appearance</h2></div>' +
      '<p class="text-muted" style="margin-bottom:12px">Current theme: <strong id="theme-current">Light</strong>. Your preference is remembered on this device.</p>' +
      '<button type="button" class="btn btn-secondary" data-action="toggle-theme">' +
      '<span class="theme-btn-icon" aria-hidden="true"></span><span class="theme-btn-label">Dark mode</span></button>' +
      '</section>' +

      '<section class="card danger-zone"><div class="card-head"><h2>Danger zone</h2></div>' +
      '<div class="danger-actions">' +
      '<p><strong>Reset demo data.</strong> Restore the sample workspace and sign out. Your current projects and tasks will be replaced by the demo data.</p>' +
      '<button type="button" class="btn btn-secondary" data-action="danger-reset">' + icon('restore', 15) + 'Reset demo data</button>' +
      '<p><strong>Erase everything.</strong> Delete all TaskFlow data stored in this browser. The app will start empty next time. This cannot be undone.</p>' +
      '<button type="button" class="btn btn-danger-soft" data-action="danger-wipe">' + icon('trash', 15) + 'Erase all local data</button>' +
      '</div></section>' +
      '</div>' +
      '</div>';
  }

  /* --------------------------------------------------------------------------
   * Public view API (extends views-core.js)
   * ------------------------------------------------------------------------ */
  Object.assign(window.TFViews, {
    renderProjectWorkspace: renderProjectWorkspace,
    refreshProjectTasks: refreshProjectTasks,
    renderMyTasks: renderMyTasks,
    refreshMyTasks: refreshMyTasks,
    renderSettings: renderSettings,
    openTaskForm: openTaskForm,
    openTaskDetail: openTaskDetail,
    refreshTaskDetailIfOpen: refreshTaskDetailIfOpen,
    rebuildAssigneeOptions: rebuildAssigneeOptions,
    openMemberForm: openMemberForm
  });
})();
