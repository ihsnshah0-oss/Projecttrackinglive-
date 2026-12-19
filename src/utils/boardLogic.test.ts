import test from 'node:test';
import assert from 'node:assert/strict';
import type { BoardTask } from '../types/board';
import {
  buildShareUrl,
  computeReorder,
  filterTasks,
  getAdjacentStatus,
  getNextPositionForColumn,
  groupTasksByStatus,
  hasActiveFilters,
  isDueSoon,
  isOverdue,
  readBoardIdFromSearch,
  sanitizeTaskPayload,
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
    createdBy: overrides.createdBy ?? 'user_1',
    updatedBy: overrides.updatedBy ?? 'user_1',
    updatedByName: overrides.updatedByName ?? 'Alex',
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 1000,
  };
}

test('filterTasks handles search, quick filters, category, and assignee', () => {
  const tasks: BoardTask[] = [
    makeTask({ id: 't1', title: 'Fix API timeout', priority: 'high', category: 'Engineering', assigneeUid: 'u1', assigneeName: 'Maya Chen', dueDate: '2026-12-20' }),
    makeTask({ id: 't2', title: 'Polish onboarding copy', priority: 'low', category: 'Product', assigneeUid: 'u2', assigneeName: 'Daniel Park', dueDate: '2026-12-30' }),
    makeTask({ id: 't3', title: 'QA checkout flow', priority: 'high', category: 'QA', status: 'done', assigneeName: '', dueDate: '2026-12-19' }),
  ];

  assert.deepEqual(
    filterTasks(tasks, { search: 'api', quickFilter: 'all', category: 'all', assignee: 'all' }, 'u1', 'Maya Chen', '2026-12-18').map((t) => t.id),
    ['t1']
  );
  assert.deepEqual(
    filterTasks(tasks, { search: '', quickFilter: 'mine', category: 'all', assignee: 'all' }, 'u1', 'Maya Chen', '2026-12-18').map((t) => t.id),
    ['t1']
  );
  assert.deepEqual(
    filterTasks(tasks, { search: '', quickFilter: 'high', category: 'all', assignee: 'all' }, 'u1', 'Maya Chen', '2026-12-18').map((t) => t.id),
    ['t1', 't3']
  );
  // Done tasks should not appear under due_soon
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

test('hasActiveFilters reports correctly', () => {
  assert.equal(hasActiveFilters({ search: '', quickFilter: 'all', category: 'all', assignee: 'all' }), false);
  assert.equal(hasActiveFilters({ search: 'bug', quickFilter: 'all', category: 'all', assignee: 'all' }), true);
  assert.equal(hasActiveFilters({ search: '', quickFilter: 'high', category: 'all', assignee: 'all' }), true);
  assert.equal(hasActiveFilters({ search: '', quickFilter: 'all', category: 'QA', assignee: 'all' }), true);
  assert.equal(hasActiveFilters({ search: '', quickFilter: 'all', category: 'all', assignee: 'Maya' }), true);
});

test('groupTasksByStatus sorts by position then createdAt', () => {
  const tasks = [
    makeTask({ id: 'b', status: 'todo', position: 2000, createdAt: 10 }),
    makeTask({ id: 'a', status: 'todo', position: 1000, createdAt: 20 }),
    makeTask({ id: 'c', status: 'in_progress', position: 1000, createdAt: 5 }),
    makeTask({ id: 'd', status: 'done', position: 1000, createdAt: 1 }),
  ];
  const grouped = groupTasksByStatus(tasks);
  assert.deepEqual(grouped.todo.map((t) => t.id), ['a', 'b']);
  assert.deepEqual(grouped.in_progress.map((t) => t.id), ['c']);
  assert.deepEqual(grouped.done.map((t) => t.id), ['d']);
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

test('computeReorder handles within-column reordering', () => {
  const tasks = [
    makeTask({ id: 't1', status: 'todo', position: 1000 }),
    makeTask({ id: 't2', status: 'todo', position: 2000 }),
    makeTask({ id: 't3', status: 'todo', position: 3000 }),
  ];

  const moved = computeReorder(tasks, 't3', 'todo', 0);
  const grouped = groupTasksByStatus(moved.nextTasks);
  assert.deepEqual(grouped.todo.map((t) => t.id), ['t3', 't1', 't2']);
});

test('due date helpers handle soon, overdue, and done states', () => {
  assert.equal(isDueSoon('2026-12-21', '2026-12-18', 5), true);
  assert.equal(isDueSoon('2026-12-29', '2026-12-18', 5), false);
  assert.equal(isOverdue('2026-12-17', 'todo', '2026-12-18'), true);
  assert.equal(isOverdue('2026-12-17', 'done', '2026-12-18'), false);
  assert.equal(isOverdue('2026-12-19', 'in_progress', '2026-12-18'), false);
});

test('validation and sanitization obey blueprint constraints', () => {
  assert.equal(validateTaskTitle('   '), 'Task title is required.');
  assert.equal(validateTaskTitle('Ship release notes'), null);
  assert.ok(validateTaskTitle('x'.repeat(141)) !== null);
  assert.equal(validateBoardTitle(''), 'Board name is required.');

  const sanitized = sanitizeTaskPayload({
    title: `  ${'A'.repeat(200)}  `,
    description: '  desc  ',
    dueDate: 'not-a-date',
  });
  assert.equal(sanitized.title.length, 140);
  assert.equal(sanitized.description, 'desc');
  assert.equal(sanitized.dueDate, '');
});

test('share URL builders and readers validate IDs safely', () => {
  const url = buildShareUrl('https://relay.example.com', '/', 'board_abc123');
  assert.equal(url, 'https://relay.example.com/?board=board_abc123');
  assert.equal(readBoardIdFromSearch('?board=board_abc123'), 'board_abc123');
  assert.equal(readBoardIdFromSearch('?board=../evil'), null);
  assert.equal(readBoardIdFromSearch(''), null);
});

test('getAdjacentStatus and getNextPositionForColumn', () => {
  assert.equal(getAdjacentStatus('todo', 'prev'), null);
  assert.equal(getAdjacentStatus('todo', 'next'), 'in_progress');
  assert.equal(getAdjacentStatus('in_progress', 'next'), 'done');
  assert.equal(getAdjacentStatus('done', 'next'), null);
  assert.equal(getNextPositionForColumn([], 'todo'), 1000);
  assert.equal(getNextPositionForColumn([makeTask({ status: 'todo', position: 3000 })], 'todo'), 4000);
});
