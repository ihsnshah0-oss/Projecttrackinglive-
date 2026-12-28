import test from 'node:test';
import assert from 'node:assert/strict';
import { Timestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  getSafeDisplayName,
  getSafePhotoUrl,
  parseBoard,
  parseTask,
  toMillis,
} from './boardService';
import { isPermissionDeniedError, isQuotaExceededError } from './firebase';

test('toMillis converts Timestamp, numbers, and fallbacks cleanly', () => {
  const ts = Timestamp.fromMillis(1700000000000);
  assert.equal(toMillis(ts), 1700000000000);
  assert.equal(toMillis(1650000000000), 1650000000000);

  const before = Date.now();
  const fallback = toMillis('invalid_date_type');
  const after = Date.now();
  assert.ok(fallback >= before && fallback <= after);
});

test('getSafeDisplayName handles user display name, email prefix, and fallback', () => {
  const user1 = { displayName: '  Alex Smith  ', email: 'alex@example.com' } as User;
  assert.equal(getSafeDisplayName(user1), 'Alex Smith');

  const user2 = { displayName: '', email: 'developer@example.com' } as User;
  assert.equal(getSafeDisplayName(user2), 'developer');

  const user3 = { displayName: null, email: null } as unknown as User;
  assert.equal(getSafeDisplayName(user3), 'Teammate');

  const longName = 'A'.repeat(200);
  const user4 = { displayName: longName, email: 'long@example.com' } as User;
  assert.equal(getSafeDisplayName(user4).length, 80);
});

test('getSafePhotoUrl clamps photoURL length safely', () => {
  const user = { photoURL: 'https://example.com/avatar.png' } as User;
  assert.equal(getSafePhotoUrl(user), 'https://example.com/avatar.png');

  const longUser = { photoURL: 'https://example.com/' + 'x'.repeat(600) } as User;
  assert.equal(getSafePhotoUrl(longUser).length, 500);

  const emptyUser = { photoURL: null } as unknown as User;
  assert.equal(getSafePhotoUrl(emptyUser), '');
});

test('parseBoard parses valid board and provides resilient defaults on missing fields', () => {
  const board = parseBoard('brd_1', {
    title: 'Sprint 24 Board',
    description: 'Track Q1 deliverables',
    ownerId: 'usr_owner',
    linkAccess: 'restricted',
    wipLimit: 8,
    createdAt: 1700000000000,
    updatedAt: 1700000100000,
  });

  assert.equal(board.id, 'brd_1');
  assert.equal(board.title, 'Sprint 24 Board');
  assert.equal(board.description, 'Track Q1 deliverables');
  assert.equal(board.ownerId, 'usr_owner');
  assert.equal(board.linkAccess, 'restricted');
  assert.equal(board.wipLimit, 8);
  assert.equal(board.createdAt, 1700000000000);
  assert.equal(board.updatedAt, 1700000100000);

  // Missing / corrupt fields
  const fallback = parseBoard('brd_empty', {});
  assert.equal(fallback.id, 'brd_empty');
  assert.equal(fallback.title, 'Untitled Board');
  assert.equal(fallback.description, '');
  assert.equal(fallback.linkAccess, 'open');
  assert.equal(fallback.wipLimit, 0);

  // Clamped WIP limit
  const overWip = parseBoard('brd_wip', { wipLimit: 999 });
  assert.equal(overWip.wipLimit, 50);
  const negWip = parseBoard('brd_wip2', { wipLimit: -10 });
  assert.equal(negWip.wipLimit, 0);
});

test('parseTask parses task data and validates enums, positions, and subtasks', () => {
  const task = parseTask('tsk_1', 'brd_1', {
    title: 'Deploy to staging',
    description: 'Verify release checklist',
    status: 'in_progress',
    priority: 'high',
    category: 'Engineering',
    assigneeUid: 'usr_dev',
    assigneeName: 'Dev Lead',
    dueDate: '2026-12-30',
    position: 2000,
    blocked: true,
    blockedReason: 'Waiting for certificate',
    subtasks: [
      { id: 'sub_1', text: 'Build container', done: true },
      { id: 'sub_2', text: 'Run migrations', done: false },
    ],
    createdBy: 'usr_owner',
    updatedBy: 'usr_dev',
    updatedByName: 'Dev Lead',
    createdAt: 1700000000000,
    updatedAt: 1700000200000,
  });

  assert.equal(task.id, 'tsk_1');
  assert.equal(task.boardId, 'brd_1');
  assert.equal(task.status, 'in_progress');
  assert.equal(task.priority, 'high');
  assert.equal(task.category, 'Engineering');
  assert.equal(task.blocked, true);
  assert.equal(task.blockedReason, 'Waiting for certificate');
  assert.equal(task.subtasks.length, 2);
  assert.equal(task.subtasks[0].done, true);

  // Custom column ID and category are preserved; malformed values fall back safely
  const customTask = parseTask('tsk_custom', 'brd_1', {
    status: 'review',
    priority: 'ultra_critical',
    category: 'Marketing',
    recurrence: 'weekly',
  });
  assert.equal(customTask.status, 'review');
  assert.equal(customTask.priority, 'medium');
  assert.equal(customTask.category, 'Marketing');
  assert.equal(customTask.recurrence, 'weekly');
  assert.equal(customTask.position, 1000);

  const badEnums = parseTask('tsk_bad', 'brd_1', {
    status: 'bad status!',
    priority: 'ultra_critical',
    category: '',
    recurrence: 'yearly',
  });
  assert.equal(badEnums.status, 'todo');
  assert.equal(badEnums.priority, 'medium');
  assert.equal(badEnums.category, 'Product');
  assert.equal(badEnums.recurrence, 'none');
});

test('isPermissionDeniedError and isQuotaExceededError detect Firestore error variants', () => {
  assert.equal(isPermissionDeniedError(new Error('Missing or insufficient permissions.')), true);
  assert.equal(isPermissionDeniedError(new Error('FirebaseError: permission-denied')), true);
  assert.equal(isPermissionDeniedError(new Error('Network error')), false);
  assert.equal(isPermissionDeniedError(null), false);

  assert.equal(isQuotaExceededError(new Error('Quota exceeded for database')), true);
  assert.equal(isQuotaExceededError(new Error('FirebaseError: resource-exhausted')), true);
  assert.equal(isQuotaExceededError(new Error('Invalid argument')), false);
  assert.equal(isQuotaExceededError(null), false);
});
