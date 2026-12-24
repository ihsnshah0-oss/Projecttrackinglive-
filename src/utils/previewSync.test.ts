import test from 'node:test';
import assert from 'node:assert/strict';
import type { BoardTask } from '../types/board';
import {
  buildPreviewShareUrl,
  createPreviewRoomId,
  createSimulatedTeammateUpdate,
  isValidPreviewRoomId,
  readPreviewRoomFromSearch,
} from './previewSync';

test('preview room IDs generate and validate cleanly', () => {
  const id1 = createPreviewRoomId();
  const id2 = createPreviewRoomId();
  assert.equal(isValidPreviewRoomId(id1), true);
  assert.equal(isValidPreviewRoomId(id2), true);
  assert.notEqual(id1, id2);
  assert.equal(isValidPreviewRoomId('x'), false);
  assert.equal(isValidPreviewRoomId('../bad'), false);
});

test('preview share URL round-trips room ID and filters', () => {
  const url = buildPreviewShareUrl(
    'https://example.com',
    '/',
    'sb-abc12345',
    { search: 'launch', quickFilter: 'high', category: 'Design', assignee: 'all' },
    'priority'
  );
  const parsed = new URL(url);
  assert.equal(readPreviewRoomFromSearch(parsed.search), 'sb-abc12345');
  assert.equal(parsed.searchParams.get('q'), 'launch');
  assert.equal(parsed.searchParams.get('qf'), 'high');
  assert.equal(parsed.searchParams.get('cat'), 'Design');
  assert.equal(parsed.searchParams.get('sort'), 'priority');
});

test('createSimulatedTeammateUpdate moves an active task and logs activity', () => {
  const sampleTasks: BoardTask[] = [
    {
      id: 't1',
      boardId: 'sb-123456',
      title: 'Polish neon glow',
      description: '',
      status: 'todo',
      priority: 'high',
      category: 'Design',
      assigneeUid: 'u1',
      assigneeName: 'Priya Nair',
      dueDate: '',
      position: 1000,
      blocked: false,
      blockedReason: '',
      archived: false,
      subtasks: [],
      createdBy: 'u1',
      updatedBy: 'u1',
      updatedByName: 'Priya Nair',
      createdAt: 100,
      updatedAt: 100,
    },
  ];

  const res = createSimulatedTeammateUpdate('sb-123456', sampleTasks, 0, 5000);
  assert.ok(res);
  assert.equal(res.tasks[0].status, 'in_progress');
  assert.equal(res.activityEntry.action, 'moved');
  assert.equal(res.activityEntry.taskId, 't1');
  assert.ok(res.summary.includes('Polish neon glow'));
  assert.equal(createSimulatedTeammateUpdate('sb-123456', [], 0, 5000), null);
});
