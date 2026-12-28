import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardTask } from '../types/board';
import {
  buildNotificationDedupKey,
  formatReminderSummary,
  getDueReminders,
} from './reminders';

function makeTask(id: string, dueDate: string, status = 'todo', archived = false): BoardTask {
  return {
    id,
    boardId: 'b1',
    title: `Task ${id}`,
    description: '',
    status,
    priority: 'medium',
    category: 'Product',
    assigneeUid: '',
    assigneeName: '',
    dueDate,
    position: 1000,
    blocked: false,
    blockedReason: '',
    archived,
    subtasks: [],
    createdBy: 'u1',
    updatedBy: 'u1',
    updatedByName: 'You',
    createdAt: 1000,
    updatedAt: 1000,
  };
}

test('getDueReminders classifies overdue, due today, and due soon while skipping done/archived', () => {
  const tasks = [
    makeTask('a', '2026-06-08', 'todo'), // overdue
    makeTask('b', '2026-06-10', 'in_progress'), // due today
    makeTask('c', '2026-06-12', 'todo'), // due in 2 days
    makeTask('d', '2026-06-20', 'todo'), // later
    makeTask('e', '2026-06-01', 'done'), // done -> ignored
    makeTask('f', '2026-06-01', 'shipped'), // custom done -> ignored
    makeTask('g', '2026-06-01', 'todo', true), // archived -> ignored
  ];

  const summary = getDueReminders(tasks, '2026-06-10', 'shipped');
  assert.deepEqual(
    summary.overdue.map((t) => t.id),
    ['e', 'a']
  );
  assert.deepEqual(
    summary.dueToday.map((t) => t.id),
    ['b']
  );
  assert.deepEqual(
    summary.dueSoon.map((t) => t.id),
    ['c']
  );
  assert.equal(summary.totalUrgent, 3);
});

test('formatReminderSummary produces concise human-readable strings', () => {
  assert.equal(
    formatReminderSummary({
      overdue: [makeTask('1', '2026-06-01')],
      dueToday: [makeTask('2', '2026-06-10')],
      dueSoon: [],
      totalUrgent: 2,
    }),
    '1 overdue task · 1 due today'
  );
  assert.equal(
    formatReminderSummary({
      overdue: [],
      dueToday: [],
      dueSoon: [makeTask('3', '2026-06-12')],
      totalUrgent: 0,
    }),
    '1 due within 3 days'
  );
});

test('buildNotificationDedupKey is order-independent for urgent tasks', () => {
  const k1 = buildNotificationDedupKey('b1', '2026-06-10', {
    overdue: [makeTask('x', '2026-06-01')],
    dueToday: [makeTask('y', '2026-06-10')],
    dueSoon: [],
    totalUrgent: 2,
  });
  const k2 = buildNotificationDedupKey('b1', '2026-06-10', {
    overdue: [makeTask('y', '2026-06-01')],
    dueToday: [makeTask('x', '2026-06-10')],
    dueSoon: [],
    totalUrgent: 2,
  });
  assert.equal(k1, k2);
});
