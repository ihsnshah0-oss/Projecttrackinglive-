import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTaskInputFromTemplate,
  getColumnTitle,
  getDoneColumnId,
  sanitizeCategories,
  sanitizeColumns,
  sanitizeTemplates,
} from './boardStructure';

test('sanitizeColumns deduplicates ids, enforces at least 2 columns, and keeps one Done column', () => {
  const cols = sanitizeColumns([
    { id: 'backlog', title: 'Backlog', description: 'Ideas' },
    { id: 'backlog', title: 'Review', description: 'QA check' },
    { id: 'shipped', title: 'Shipped', description: 'Live', isDone: true },
  ]);
  assert.equal(cols.length, 3);
  assert.equal(new Set(cols.map((c) => c.id)).size, 3);
  assert.equal(getDoneColumnId(cols), 'shipped');
  assert.equal(getColumnTitle(cols, 'shipped'), 'Shipped');

  // Falls back to defaults if fewer than 2 valid columns
  const fallback = sanitizeColumns([{ id: 'only', title: 'Only One', description: '' }]);
  assert.equal(fallback.length, 3);
  assert.equal(getDoneColumnId(fallback), 'done');
});

test('sanitizeCategories deduplicates case-insensitively and preserves order', () => {
  assert.deepEqual(
    sanitizeCategories(['Design', 'design', ' Marketing ', '', 'Support']),
    ['Design', 'Marketing', 'Support']
  );
  assert.equal(sanitizeCategories([]).length, 5);
});

test('sanitizeTemplates and buildTaskInputFromTemplate compute due offsets and fresh subtasks', () => {
  const templates = sanitizeTemplates(
    [
      {
        id: 'tpl_release',
        name: 'Release Checklist',
        title: 'Run release smoke test',
        description: 'Verify key flows.',
        status: 'missing',
        priority: 'high',
        category: 'QA',
        dueOffsetDays: 3,
        recurrence: 'weekly',
        subtasks: [{ id: 's1', text: 'Check login', done: true }],
      },
    ],
    ['backlog', 'doing', 'shipped'],
    ['QA', 'Ops']
  );
  assert.equal(templates.length, 1);
  assert.equal(templates[0].status, 'backlog');

  const input = buildTaskInputFromTemplate(
    templates[0],
    '2026-06-10',
    ['backlog', 'doing', 'shipped'],
    ['QA', 'Ops']
  );
  assert.equal(input.dueDate, '2026-06-13');
  assert.equal(input.recurrence, 'weekly');
  assert.equal(input.subtasks.length, 1);
  assert.equal(input.subtasks[0].done, false);
});
