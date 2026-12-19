import test from 'node:test';
import assert from 'node:assert/strict';
import type { BoardTask } from '../types/board';
import {
  buildShareUrl,
  computeReorder,
  duplicateTaskDraft,
  filterTasks,
  getAdjacentStatus,
  getArchivedTasks,
  getBoardProgress,
  getNextPositionForColumn,
  getSubtaskProgress,
  groupTasksByStatus,
  hasActiveFilters,
  isDueSoon,
  isOverdue,
  readBoardIdFromSearch,
  readViewStateFromSearch,
  sanitizeBoardPayload,
  sanitizeTaskPayload,
  sortTasks,
  validateBoardTitle,
  validateTaskTitle,
} from './boardLogic';

function makeTask(overrides: Partial<BoardTask> = {}): BoardTask {
  return {
    id: overrides.id ?? 'task_1',
    boardId: overrides.boardId ?? 'board_1',
    title: overrides.title ?? 'Sample task',
    description: overrides.description ?? '',
    status: overrides.status ?? 'todo',
    priority: overrides.priority ?? 'medium',
    category: overrides.category ?? 'Engineering',
    assigneeUid: overrides.assigneeUid ?? '',
    assigneeName: overrides.assigneeName ?? '',
    dueDate: overrides.dueDate ?? '',
    position: overrides.position ?? 1000,
    blocked: overrides.blocked ?? false,
    blockedReason: overrides.blockedReason ?? '',
    archived: overrides.archived ?? false,
    subtasks: overrides.subtasks ?? [],
    createdBy: overrides.createdBy ?? 'user_1',
    updatedBy: overrides.updatedBy ?? 'user_1',
    updatedByName: overrides.updatedByName ?? 'Alex',
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 1000,
  };
}

test('filterTasks handles search, quick filters including blocked, category, and assignee', () => {
  const tasks: BoardTask[] = [
    makeTask({ id: 't1', title: 'Fix API timeout', priority: 'high', category: 'Engineering', assigneeUid: 'u1', assigneeName: 'Maya Chen', dueDate: '2026-12-20', blocked: true, blockedReason: 'Waiting on credentials' }),
    makeTask({ id: 't2', title: 'Polish onboarding copy', priority: 'low', category: 'Product', assigneeUid: 'u2', assigneeName: 'Daniel Park', dueDate: '2026-12-30' }),
    makeTask({ id: 't3', title: 'QA checkout flow', priority: 'high', category: 'QA', status: 'done', assigneeName: '', dueDate: '2026-12-19' }),
  ];

  assert.deepEqual(
    filterTasks(tasks, { search: 'credentials', quickFilter: 'all', category: 'all', assignee: 'all' }, 'u1', 'Maya Chen', '2026-12-18').map((t) => t.id),
    ['t1']
  );
  assert.deepEqual(
    filterTasks(tasks, { search: '', quickFilter: 'blocked', category: 'all', assignee: 'all' }, 'u1', 'Maya Chen', '2026-12-18').map((t) => t.id),
    ['t1']
  );
  assert.deepEqual(
    filterTasks(tasks, { search: '', quickFilter: 'due_soon', category: 'all', assignee: 'all' }, 'u1', 'Maya Chen', '2026-12-18').map((t) => t.id),
    ['t1']
  );
  assert.deepEqual(
    filterTasks(tasks, { search: '', quickFilter: 'all', category: 'Product', assignee: 'all' }, null, null, '2026-12-18').map((t) => t.id),
    ['t2']
  );
  assert.deepEqual(
    filterTasks(tasks, { search: '', quickFilter: 'all', category: 'all', assignee: 'unassigned' }, null, null, '2026-12-18').map((t) => t.id),
    ['t3']
  );
});

test('sortTasks supports priority, due_date, updated, and manual modes', () => {
  const tasks = [
    makeTask({ id: 'a', priority: 'low', dueDate: '2026-12-25', position: 1000, updatedAt: 10 }),
    makeTask({ id: 'b', priority: 'high', dueDate: '', position: 2000, updatedAt: 30 }),
    makeTask({ id: 'c', priority: 'medium', dueDate: '2026-12-19', position: 3000, updatedAt: 20 }),
  ];

  assert.deepEqual(sortTasks(tasks, 'manual').map((t) => t.id), ['a', 'b', 'c']);
  assert.deepEqual(sortTasks(tasks, 'priority').map((t) => t.id), ['b', 'c', 'a']);
  assert.deepEqual(sortTasks(tasks, 'due_date').map((t) => t.id), ['c', 'a', 'b']);
  assert.deepEqual(sortTasks(tasks, 'updated').map((t) => t.id), ['b', 'c', 'a']);
});

test('groupTasksByStatus excludes archived tasks and getArchivedTasks isolates them', () => {
  const tasks = [
    makeTask({ id: 'a', status: 'done', archived: false }),
    makeTask({ id: 'b', status: 'done', archived: true, updatedAt: 200 }),
    makeTask({ id: 'c', status: 'done', archived: true, updatedAt: 500 }),
  ];
  const grouped = groupTasksByStatus(tasks);
  assert.deepEqual(grouped.done.map((t) => t.id), ['a']);
  assert.deepEqual(getArchivedTasks(tasks).map((t) => t.id), ['c', 'b']);
});

test('getBoardProgress and getSubtaskProgress compute accurate counts', () => {
  const tasks = [
    makeTask({ id: '1', status: 'todo', blocked: true }),
    makeTask({ id: '2', status: 'in_progress', blocked: false }),
    makeTask({ id: '3', status: 'done', blocked: true }), // Done tasks not counted as active blockers
    makeTask({ id: '4', status: 'done', archived: true }),
  ];
  const progress = getBoardProgress(tasks);
  assert.equal(progress.total, 3);
  assert.equal(progress.todo, 1);
  assert.equal(progress.inProgress, 1);
  assert.equal(progress.done, 1);
  assert.equal(progress.blocked, 1);
  assert.equal(progress.archived, 1);
  assert.equal(progress.completionPercent, 33);

  assert.deepEqual(
    getSubtaskProgress([
      { id: 's1', text: 'One', done: true },
      { id: 's2', text: 'Two', done: false },
      { id: 's3', text: 'Three', done: true },
    ]),
    { completed: 2, total: 3 }
  );
});

test('computeReorder moves cards across columns and normalizes positions', () => {
  const tasks = [
    makeTask({ id: 't1', status: 'todo', position: 1000 }),
    makeTask({ id: 't2', status: 'todo', position: 2000 }),
    makeTask({ id: 't3', status: 'in_progress', position: 1000 }),
  ];

  const moved = computeReorder(tasks, 't1', 'in_progress', 0);
  const grouped = groupTasksByStatus(moved.nextTasks);
  assert.deepEqual(grouped.todo.map((t) => t.id), ['t2']);
  assert.deepEqual(grouped.in_progress.map((t) => t.id), ['t1', 't3']);
  assert.equal(grouped.in_progress[0].position, 1000);
  assert.equal(grouped.in_progress[1].position, 2000);
  assert.ok(moved.changedTasks.some((c) => c.id === 't1' && c.status === 'in_progress'));
});

test('duplicateTaskDraft resets subtask completion and appends (Copy)', () => {
  const orig = makeTask({
    id: 'orig_1',
    title: 'Prepare launch deck',
    subtasks: [{ id: 's1', text: 'Draft slides', done: true }],
  });
  const dup = duplicateTaskDraft(orig, 'copy_1', 'u2', 'Omar', 2000, 9999);
  assert.equal(dup.id, 'copy_1');
  assert.equal(dup.title, 'Prepare launch deck (Copy)');
  assert.equal(dup.createdBy, 'u2');
  assert.equal(dup.subtasks[0].done, false);
  assert.notEqual(dup.subtasks[0].id, 's1');
});

test('share URL builders and readers round-trip filters and sort mode', () => {
  const url = buildShareUrl(
    'https://relay.example.com',
    '/',
    'board_abc123',
    { search: 'API', quickFilter: 'blocked', category: 'Engineering', assignee: 'Omar' },
    'due_date'
  );
  const parsedUrl = new URL(url);
  assert.equal(readBoardIdFromSearch(parsedUrl.search), 'board_abc123');
  const view = readViewStateFromSearch(parsedUrl.search);
  assert.deepEqual(view.filters, {
    search: 'API',
    quickFilter: 'blocked',
    category: 'Engineering',
    assignee: 'Omar',
  });
  assert.equal(view.sortMode, 'due_date');
  assert.equal(readBoardIdFromSearch('?board=../evil'), null);
});

test('validation and sanitization clamp WIP limits, blocked reason, and subtasks', () => {
  assert.equal(validateTaskTitle('   '), 'Task title is required.');
  assert.equal(validateBoardTitle(''), 'Board name is required.');

  const boardClean = sanitizeBoardPayload({ title: '  My Board  ', wipLimit: 999 });
  assert.equal(boardClean.title, 'My Board');
  assert.equal(boardClean.wipLimit, 50);

  const taskClean = sanitizeTaskPayload({
    title: '  Task  ',
    dueDate: 'invalid',
    blocked: false,
    blockedReason: 'Should clear',
    subtasks: [{ id: 'sub_1', text: '  Step 1  ', done: true }, { id: 'sub_2', text: '   ', done: false }],
  });
  assert.equal(taskClean.dueDate, '');
  assert.equal(taskClean.blockedReason, '');
  assert.equal(taskClean.subtasks.length, 1);
  assert.equal(taskClean.subtasks[0].text, 'Step 1');
});

test('due date, active filters, and adjacent helpers work cleanly', () => {
  assert.equal(isDueSoon('2026-12-21', '2026-12-18', 5), true);
  assert.equal(isOverdue('2026-12-17', 'todo', '2026-12-18'), true);
  assert.equal(isOverdue('2026-12-17', 'done', '2026-12-18'), false);
  assert.equal(hasActiveFilters({ search: '', quickFilter: 'all', category: 'all', assignee: 'all' }), false);
  assert.equal(hasActiveFilters({ search: '', quickFilter: 'blocked', category: 'all', assignee: 'all' }), true);
  assert.equal(getAdjacentStatus('todo', 'next'), 'in_progress');
  assert.equal(getNextPositionForColumn([], 'todo'), 1000);
});
