import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardTask } from '../types/board.ts';
import {
  filterTasksAfterClearArchive,
  filterTasksAfterClearColumn,
  filterTasksByIds,
  popUndoEntry,
  pushUndoEntry,
  restoreRemovedTasks,
} from './undoStack.ts';

function makeTask(id: string, status: BoardTask['status'], archived = false, position = 1000): BoardTask {
  return {
    id,
    boardId: 'brd_1',
    title: `Task ${id}`,
    description: '',
    status,
    priority: 'medium',
    category: 'Product',
    assigneeUid: '',
    assigneeName: '',
    dueDate: '',
    position,
    blocked: false,
    blockedReason: '',
    archived,
    subtasks: [],
    createdBy: 'u1',
    updatedBy: 'u1',
    updatedByName: 'User',
    createdAt: 1,
    updatedAt: 1,
  };
}

test('pushUndoEntry bounds stack size and popUndoEntry returns LIFO', () => {
  let stack = [] as ReturnType<typeof pushUndoEntry>;
  for (let i = 1; i <= 5; i++) {
    stack = pushUndoEntry(stack, { id: `u${i}`, label: `Action ${i}`, undo: () => {} }, 3);
  }
  assert.equal(stack.length, 3);
  assert.deepEqual(
    stack.map((e) => e.id),
    ['u3', 'u4', 'u5']
  );

  const firstPop = popUndoEntry(stack);
  assert.equal(firstPop.entry?.id, 'u5');
  assert.equal(firstPop.rest.length, 2);

  const emptyPop = popUndoEntry([]);
  assert.equal(emptyPop.entry, null);
  assert.equal(emptyPop.rest.length, 0);
});

test('filterTasksAfterClearColumn removes only non-archived tasks in target column', () => {
  const tasks = [
    makeTask('1', 'todo'),
    makeTask('2', 'done'),
    makeTask('3', 'done', true),
    makeTask('4', 'in_progress'),
  ];
  const { remaining, removed } = filterTasksAfterClearColumn(tasks, 'done');
  assert.deepEqual(
    removed.map((t) => t.id),
    ['2']
  );
  assert.deepEqual(
    remaining.map((t) => t.id),
    ['1', '3', '4']
  );
});

test('filterTasksAfterClearArchive removes only archived tasks', () => {
  const tasks = [
    makeTask('1', 'done', false),
    makeTask('2', 'done', true),
    makeTask('3', 'done', true),
  ];
  const { remaining, removed } = filterTasksAfterClearArchive(tasks);
  assert.deepEqual(
    removed.map((t) => t.id),
    ['2', '3']
  );
  assert.deepEqual(
    remaining.map((t) => t.id),
    ['1']
  );
});

test('filterTasksByIds and restoreRemovedTasks preserve order without duplicates', () => {
  const tasks = [
    makeTask('a', 'todo', false, 1000),
    makeTask('b', 'todo', false, 2000),
    makeTask('c', 'in_progress', false, 3000),
  ];
  const { remaining, removed } = filterTasksByIds(tasks, ['b', 'c']);
  assert.deepEqual(
    remaining.map((t) => t.id),
    ['a']
  );
  const restored = restoreRemovedTasks([...remaining, makeTask('c', 'in_progress', false, 3000)], removed);
  assert.deepEqual(
    restored.map((t) => t.id),
    ['a', 'b', 'c']
  );
});
