import assert from 'node:assert/strict';
import test from 'node:test';
import { BOARD_COLUMNS, TASK_CATEGORIES } from '../types/board';
import { parseBoardImport, parseCsvRows } from './boardImport';

test('parseCsvRows handles BOM, quoted commas, escaped quotes, and CRLF', () => {
  const csv = '\uFEFFTitle,Description\r\n"Fix, ""header"" bug","Line 1\nLine 2"\r\nSimple,Note';
  const rows = parseCsvRows(csv);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[1], ['Fix, "header" bug', 'Line 1\nLine 2']);
  assert.deepEqual(rows[2], ['Simple', 'Note']);
});

test('parseBoardImport restores JSON backups including columns, categories, templates, and recurrence', () => {
  const payload = JSON.stringify({
    schemaVersion: 1,
    board: {
      title: 'Imported Sprint',
      description: 'Copied from backup',
      columns: [
        { id: 'backlog', title: 'Backlog', description: 'Waiting' },
        { id: 'shipped', title: 'Shipped', description: 'Done', isDone: true },
      ],
      categories: ['Growth', 'Core'],
      templates: [
        {
          id: 'tpl_1',
          name: 'Weekly review',
          title: 'Run weekly review',
          status: 'backlog',
          priority: 'medium',
          category: 'Growth',
          dueOffsetDays: 7,
          recurrence: 'weekly',
          subtasks: [{ id: 's1', text: 'Gather notes', done: false }],
        },
      ],
    },
    tasks: [
      {
        id: 't1',
        title: 'Launch newsletter',
        status: 'shipped',
        priority: 'high',
        category: 'Growth',
        dueDate: '2026-07-01',
        recurrence: 'monthly',
        subtasks: [{ id: 'sub1', text: 'Proofread', done: true }],
      },
    ],
  });

  const result = parseBoardImport(
    payload,
    'backup.json',
    'local_1',
    BOARD_COLUMNS,
    TASK_CATEGORIES,
    'u1',
    'You'
  );

  assert.equal(result.format, 'json');
  assert.equal(result.boardTitle, 'Imported Sprint');
  assert.equal(result.columns?.length, 2);
  assert.deepEqual(result.categories, ['Growth', 'Core']);
  assert.equal(result.templates.length, 1);
  assert.equal(result.tasks.length, 1);
  assert.equal(result.tasks[0].status, 'shipped');
  assert.equal(result.tasks[0].recurrence, 'monthly');
});

test('parseBoardImport restores CSV exports including subtasks and recurrence', () => {
  const csv = [
    'Title,Status,Priority,Area,Assignee,Due Date,Blocked,Blocker Reason,Archived,Subtasks,Description,Recurrence',
    '"Draft changelog",In Progress,High,Product,Unassigned,2026-08-01,No,,No,"[x] Collect PRs; [ ] Publish","Release notes",weekly',
  ].join('\r\n');

  const result = parseBoardImport(
    csv,
    'tasks.csv',
    'local_1',
    BOARD_COLUMNS,
    TASK_CATEGORIES,
    'u1',
    'You'
  );

  assert.equal(result.format, 'csv');
  assert.equal(result.tasks.length, 1);
  assert.equal(result.tasks[0].status, 'in_progress');
  assert.equal(result.tasks[0].priority, 'high');
  assert.equal(result.tasks[0].assigneeName, '');
  assert.equal(result.tasks[0].subtasks.length, 2);
  assert.equal(result.tasks[0].subtasks[0].done, true);
  assert.equal(result.tasks[0].subtasks[1].done, false);
  assert.equal(result.tasks[0].recurrence, 'weekly');
});

test('parseBoardImport rejects invalid or empty files with readable errors', () => {
  assert.throws(() =>
    parseBoardImport('', 'empty.json', 'b1', BOARD_COLUMNS, TASK_CATEGORIES, 'u1', 'You')
  );
  assert.throws(() =>
    parseBoardImport('Title\r\n', 'empty.csv', 'b1', BOARD_COLUMNS, TASK_CATEGORIES, 'u1', 'You')
  );
});
