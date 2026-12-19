import test from 'node:test';
import assert from 'node:assert/strict';
import type { Board, BoardTask } from '../types/board';
import {
  buildBoardCsvBackup,
  buildBoardJsonBackup,
  buildExportFilename,
  escapeCsvCell,
} from './boardExport';

const sampleBoard: Board = {
  id: 'board_spring',
  title: 'Spring Release Board!',
  description: 'Launch checklist & QA.',
  ownerId: 'owner_1',
  linkAccess: 'open',
  wipLimit: 3,
  createdAt: 1700000000000,
  updatedAt: 1700000001000,
};

const sampleTasks: BoardTask[] = [
  {
    id: 't_done_arch',
    boardId: 'board_spring',
    title: 'Archived item',
    description: '',
    status: 'done',
    priority: 'low',
    category: 'Ops',
    assigneeUid: '',
    assigneeName: '',
    dueDate: '',
    position: 1000,
    blocked: false,
    blockedReason: '',
    archived: true,
    subtasks: [],
    createdBy: 'owner_1',
    updatedBy: 'owner_1',
    updatedByName: 'Hannah Lin',
    createdAt: 1700000000000,
    updatedAt: 1700000002000,
  },
  {
    id: 't_todo_1',
    boardId: 'board_spring',
    title: 'Fix "quotes", commas\nand =formula',
    description: 'Check CSV escaping',
    status: 'todo',
    priority: 'high',
    category: 'Engineering',
    assigneeUid: 'u1',
    assigneeName: 'Omar Farooq',
    dueDate: '2026-12-20',
    position: 1000,
    blocked: true,
    blockedReason: '+Wait on creds',
    archived: false,
    subtasks: [
      { id: 's1', text: 'Reproduce bug', done: true },
      { id: 's2', text: 'Add test', done: false },
    ],
    createdBy: 'owner_1',
    updatedBy: 'u1',
    updatedByName: 'Omar Farooq',
    createdAt: 1700000000000,
    updatedAt: 1700000003000,
  },
];

test('buildExportFilename sanitizes title and appends ISO date', () => {
  assert.equal(
    buildExportFilename('Spring Release / Q4!!', 'json', '2026-12-18T16:00:00.000Z'),
    'spring-release-q4-2026-12-18.json'
  );
  assert.equal(
    buildExportFilename('   ', 'csv', '2026-12-18T16:00:00.000Z'),
    'relayboard-2026-12-18.csv'
  );
});

test('escapeCsvCell handles quoting and neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell('-cmd'), "'-cmd");
  assert.equal(escapeCsvCell('@eval'), "'@eval");
  assert.equal(escapeCsvCell('hello, "world"'), '"hello, ""world"""');
  assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(escapeCsvCell(0), '0');
});

test('buildBoardJsonBackup outputs structured board, summary, and ordered tasks without PII', () => {
  const raw = buildBoardJsonBackup(sampleBoard, sampleTasks, '2026-12-18T16:00:00.000Z');
  const parsed = JSON.parse(raw);

  assert.equal(parsed.schemaVersion, 1);
  assert.equal(parsed.exportedAt, '2026-12-18T16:00:00.000Z');
  assert.equal(parsed.board.title, 'Spring Release Board!');
  assert.equal(parsed.board.wipLimit, 3);
  assert.deepEqual(parsed.summary, {
    activeCount: 1,
    archivedCount: 1,
    totalCount: 2,
    doneCount: 0,
    blockedCount: 1,
  });
  // Active task sorted before archived task
  assert.deepEqual(
    parsed.tasks.map((t: { id: string }) => t.id),
    ['t_todo_1', 't_done_arch']
  );
  assert.equal(parsed.tasks[0].subtasks.length, 2);
  assert.equal('ownerId' in parsed.board, false);
});

test('buildBoardCsvBackup includes UTF-8 BOM, headers, escaped cells, and subtask summary', () => {
  const csv = buildBoardCsvBackup(sampleTasks);
  assert.ok(csv.startsWith('\uFEFFID,Title,Status,Priority,Area'));
  assert.ok(csv.includes('"[x] Reproduce bug; [ ] Add test"'.slice(1, -1)));
  assert.ok(csv.includes("'+Wait on creds"));
  assert.ok(csv.includes('"Fix ""quotes"", commas\nand =formula"'));
  assert.ok(csv.includes('Unassigned'));
  assert.ok(csv.includes('Yes'));
});

test('buildBoardCsvBackup with zero tasks still emits header row', () => {
  const csv = buildBoardCsvBackup([]);
  const lines = csv.replace(/^\uFEFF/, '').split('\r\n');
  assert.equal(lines.length, 1);
  assert.ok(lines[0].startsWith('ID,Title,Status'));
});
