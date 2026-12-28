import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardTask } from '../types/board';
import {
  addDaysToDateKey,
  computeNextDueDate,
  createNextRecurringTask,
  normalizeRecurrence,
  shouldSpawnNextOccurrence,
} from './recurrence';

const BASE_TASK: BoardTask = {
  id: 'tsk_1',
  boardId: 'brd_1',
  title: 'Send weekly status digest',
  description: 'Include completed items and blockers.',
  status: 'in_progress',
  priority: 'medium',
  category: 'Ops',
  assigneeUid: 'u1',
  assigneeName: 'You',
  dueDate: '2026-01-31',
  position: 1000,
  blocked: true,
  blockedReason: 'Waiting on metrics',
  archived: false,
  recurrence: 'monthly',
  subtasks: [
    { id: 's1', text: 'Collect links', done: true },
    { id: 's2', text: 'Share in channel', done: true },
  ],
  createdBy: 'u1',
  updatedBy: 'u1',
  updatedByName: 'You',
  createdAt: 1000,
  updatedAt: 2000,
};

test('normalizeRecurrence falls back to none for unknown values', () => {
  assert.equal(normalizeRecurrence('weekly'), 'weekly');
  assert.equal(normalizeRecurrence('yearly'), 'none');
  assert.equal(normalizeRecurrence(undefined), 'none');
});

test('addDaysToDateKey shifts UTC dates cleanly across month boundaries', () => {
  assert.equal(addDaysToDateKey('2026-01-30', 3), '2026-02-02');
  assert.equal(addDaysToDateKey('', 3), '');
});

test('computeNextDueDate advances daily, weekly, biweekly, and clamps monthly', () => {
  assert.equal(computeNextDueDate('2026-03-01', 'daily'), '2026-03-02');
  assert.equal(computeNextDueDate('2026-03-01', 'weekly'), '2026-03-08');
  assert.equal(computeNextDueDate('2026-03-01', 'biweekly'), '2026-03-15');
  assert.equal(computeNextDueDate('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(computeNextDueDate('2024-01-31', 'monthly'), '2024-02-29');
  assert.equal(computeNextDueDate('', 'weekly', '2026-05-10'), '2026-05-17');
});

test('shouldSpawnNextOccurrence triggers only when entering done column', () => {
  assert.equal(shouldSpawnNextOccurrence('todo', 'done', 'weekly', 'done'), true);
  assert.equal(shouldSpawnNextOccurrence('done', 'done', 'weekly', 'done'), false);
  assert.equal(shouldSpawnNextOccurrence('done', 'todo', 'weekly', 'done'), false);
  assert.equal(shouldSpawnNextOccurrence('todo', 'done', 'none', 'done'), false);
  assert.equal(shouldSpawnNextOccurrence('todo', 'shipped', 'daily', 'shipped'), true);
});

test('createNextRecurringTask resets completion flags and subtasks while keeping cadence', () => {
  const next = createNextRecurringTask(
    BASE_TASK,
    'tsk_2',
    'todo',
    3000,
    'u2',
    'Sam',
    '2026-01-31',
    5000
  );
  assert.equal(next.id, 'tsk_2');
  assert.equal(next.status, 'todo');
  assert.equal(next.position, 3000);
  assert.equal(next.dueDate, '2026-02-28');
  assert.equal(next.blocked, false);
  assert.equal(next.blockedReason, '');
  assert.equal(next.archived, false);
  assert.equal(next.recurrence, 'monthly');
  assert.equal(next.subtasks.length, 2);
  assert.equal(next.subtasks.every((s) => !s.done), true);
  assert.notEqual(next.subtasks[0].id, 's1');
  assert.equal(next.createdBy, 'u2');
  assert.equal(next.updatedAt, 5000);
});
