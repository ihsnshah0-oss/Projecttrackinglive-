import test from 'node:test';
import assert from 'node:assert/strict';
import type { BoardTask } from '../types/board';
import {
  BOARD_THEMES,
  formatTaskClipboardText,
  isValidBoardTheme,
  readStoredTheme,
} from './theme';

test('isValidBoardTheme accepts only known theme identifiers', () => {
  assert.equal(isValidBoardTheme('neon'), true);
  assert.equal(isValidBoardTheme('classic'), true);
  assert.equal(isValidBoardTheme('studio'), true);
  assert.equal(isValidBoardTheme('spatial'), true);
  assert.equal(isValidBoardTheme('cyber'), false);
  assert.equal(isValidBoardTheme(null), false);
  assert.equal(BOARD_THEMES.length, 4);
  assert.equal(BOARD_THEMES[0].id, 'neon');
  assert.equal(readStoredTheme(), 'neon');
});

test('formatTaskClipboardText formats task details, blockers, and subtasks cleanly', () => {
  const task: BoardTask = {
    id: 't1',
    boardId: 'b1',
    title: 'Ship keyboard shortcuts',
    description: 'Support N, /, and 1-3.',
    status: 'in_progress',
    priority: 'high',
    category: 'Product',
    assigneeUid: 'u1',
    assigneeName: 'Hannah Lin',
    dueDate: '2026-12-22',
    position: 1000,
    blocked: true,
    blockedReason: 'Need QA review',
    archived: false,
    subtasks: [
      { id: 's1', text: 'Build modal', done: true },
      { id: 's2', text: 'Test mobile', done: false },
    ],
    createdBy: 'u1',
    updatedBy: 'u1',
    updatedByName: 'Hannah Lin',
    createdAt: 1000,
    updatedAt: 2000,
  };

  const formatted = formatTaskClipboardText(task);
  assert.ok(formatted.includes('Ship keyboard shortcuts [In Progress · High · Product]'));
  assert.ok(formatted.includes('Assignee: Hannah Lin'));
  assert.ok(formatted.includes('Due: 2026-12-22'));
  assert.ok(formatted.includes('Blocked: Need QA review'));
  assert.ok(formatted.includes('[x] Build modal'));
  assert.ok(formatted.includes('[ ] Test mobile'));
});
