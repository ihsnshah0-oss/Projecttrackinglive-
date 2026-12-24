import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardTask } from '../types/board';
import {
  DEFAULT_WIDGET_PREFERENCES,
  computeWidgetSnapshot,
  getNextToggleStatus,
  parseWidgetPreferences,
  prioritizeWidgetTasks,
  validateWidgetQuickAdd,
} from './widget';

function makeTask(overrides: Partial<BoardTask>): BoardTask {
  return {
    id: overrides.id ?? 'tsk-1',
    boardId: 'board-1',
    title: overrides.title ?? 'Sample task',
    description: '',
    status: overrides.status ?? 'todo',
    priority: overrides.priority ?? 'medium',
    category: overrides.category ?? 'Product',
    assigneeUid: '',
    assigneeName: '',
    dueDate: overrides.dueDate ?? '',
    position: 0,
    blocked: overrides.blocked ?? false,
    blockedReason: '',
    archived: overrides.archived ?? false,
    subtasks: [],
    createdBy: 'u1',
    updatedBy: 'u1',
    updatedByName: 'Alex',
    createdAt: 1000,
    updatedAt: overrides.updatedAt ?? 1000,
  };
}

test('computeWidgetSnapshot excludes archived tasks and computes counts & percentage', () => {
  const snapshot = computeWidgetSnapshot([
    makeTask({ id: '1', status: 'todo' }),
    makeTask({ id: '2', status: 'todo', blocked: true }),
    makeTask({ id: '3', status: 'in_progress', blocked: true }),
    makeTask({ id: '4', status: 'done' }),
    makeTask({ id: '5', status: 'done', blocked: true }), // done tasks should not count as active blockers
    makeTask({ id: '6', status: 'done', archived: true }), // archived excluded
  ]);

  assert.equal(snapshot.todoCount, 2);
  assert.equal(snapshot.pendingCount, 1);
  assert.equal(snapshot.doneCount, 2);
  assert.equal(snapshot.blockedCount, 2);
  assert.equal(snapshot.totalCount, 5);
  assert.equal(snapshot.completionPercent, 40);
});

test('computeWidgetSnapshot handles empty task list safely', () => {
  const snapshot = computeWidgetSnapshot([]);
  assert.equal(snapshot.totalCount, 0);
  assert.equal(snapshot.completionPercent, 0);
  assert.equal(snapshot.blockedCount, 0);
});

test('prioritizeWidgetTasks floats blocked, high priority, then soonest due date first', () => {
  const ordered = prioritizeWidgetTasks([
    makeTask({ id: 'low', priority: 'low', updatedAt: 5000 }),
    makeTask({ id: 'high-late', priority: 'high', dueDate: '2026-12-30' }),
    makeTask({ id: 'high-soon', priority: 'high', dueDate: '2026-12-25' }),
    makeTask({ id: 'blocked', priority: 'low', blocked: true }),
    makeTask({ id: 'med-nodue', priority: 'medium', updatedAt: 9000 }),
  ]);

  assert.deepEqual(
    ordered.map((t) => t.id),
    ['blocked', 'high-soon', 'high-late', 'med-nodue', 'low']
  );
});

test('getNextToggleStatus toggles between done and todo cleanly', () => {
  assert.equal(getNextToggleStatus('todo'), 'done');
  assert.equal(getNextToggleStatus('in_progress'), 'done');
  assert.equal(getNextToggleStatus('done'), 'todo');
});

test('validateWidgetQuickAdd enforces non-empty and max length', () => {
  assert.equal(validateWidgetQuickAdd('   '), 'Enter a task title first.');
  assert.equal(validateWidgetQuickAdd('Ship Android widget'), null);
  assert.ok(validateWidgetQuickAdd('x'.repeat(200))?.includes('140'));
});

test('parseWidgetPreferences falls back gracefully on invalid JSON or values', () => {
  assert.deepEqual(parseWidgetPreferences(null), DEFAULT_WIDGET_PREFERENCES);
  assert.deepEqual(parseWidgetPreferences('{bad'), DEFAULT_WIDGET_PREFERENCES);
  assert.deepEqual(
    parseWidgetPreferences(
      JSON.stringify({ size: 'large', style: 'material_glass', wallpaper: 'aurora' })
    ),
    { size: 'large', style: 'material_glass', wallpaper: 'aurora' }
  );
  assert.deepEqual(
    parseWidgetPreferences(
      JSON.stringify({ size: 'huge', style: 'glass', wallpaper: 'forest' })
    ),
    DEFAULT_WIDGET_PREFERENCES
  );
});
