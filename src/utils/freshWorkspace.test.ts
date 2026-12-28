import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FRESH_BOARD_ID,
  FRESH_OWNER_UID,
  FRESH_STORAGE_KEY,
  LOCAL_BOARDS_STORAGE_KEY,
  clearFreshWorkspace,
  createEmptyFreshWorkspace,
  createLocalOwnerMember,
  loadFreshWorkspace,
  loadLocalBoardsStore,
  saveFreshWorkspace,
  saveLocalBoardsStore,
  toLocalBoardRefs,
} from './freshWorkspace.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('createEmptyFreshWorkspace starts with zero tasks, activity, or comments', () => {
  const ws = createEmptyFreshWorkspace(123456);
  assert.equal(ws.board.id, FRESH_BOARD_ID);
  assert.equal(ws.board.title, 'My Board');
  assert.equal(ws.board.ownerId, FRESH_OWNER_UID);
  assert.equal(ws.tasks.length, 0);
  assert.equal(ws.activity.length, 0);
  assert.deepEqual(ws.comments, {});
  assert.equal(ws.updatedAt, 123456);
});

test('createLocalOwnerMember returns a single local owner', () => {
  const member = createLocalOwnerMember(1000);
  assert.equal(member.uid, FRESH_OWNER_UID);
  assert.equal(member.displayName, 'You');
  assert.equal(member.role, 'owner');
});

test('saveFreshWorkspace and loadFreshWorkspace round-trip cleanly', () => {
  const storage = createMemoryStorage();
  const ws = createEmptyFreshWorkspace(1000);
  ws.board.title = 'Personal Errands';
  ws.tasks.push({
    id: 'tsk_1',
    boardId: FRESH_BOARD_ID,
    title: 'Buy groceries',
    description: '',
    status: 'todo',
    priority: 'medium',
    category: 'Product',
    assigneeUid: FRESH_OWNER_UID,
    assigneeName: 'You',
    dueDate: '',
    position: 1000,
    blocked: false,
    blockedReason: '',
    archived: false,
    subtasks: [],
    createdBy: FRESH_OWNER_UID,
    updatedBy: FRESH_OWNER_UID,
    updatedByName: 'You',
    createdAt: 1000,
    updatedAt: 1000,
  });

  saveFreshWorkspace(ws, storage);
  const loaded = loadFreshWorkspace(storage);
  assert.equal(loaded.board.title, 'Personal Errands');
  assert.equal(loaded.tasks.length, 1);
  assert.equal(loaded.tasks[0].title, 'Buy groceries');
  assert.ok(storage.getItem(FRESH_STORAGE_KEY));

  clearFreshWorkspace(storage);
  assert.equal(storage.getItem(FRESH_STORAGE_KEY), null);
});

test('loadFreshWorkspace falls back safely on malformed JSON', () => {
  const storage = createMemoryStorage();
  storage.setItem(FRESH_STORAGE_KEY, '{not-valid-json');
  const loaded = loadFreshWorkspace(storage);
  assert.equal(loaded.board.title, 'My Board');
  assert.equal(loaded.tasks.length, 0);
});

test('loadLocalBoardsStore migrates legacy v1 snapshot and persists multiple local boards', () => {
  const storage = createMemoryStorage();
  const v1 = createEmptyFreshWorkspace(2000);
  v1.board.title = 'Legacy Board';
  saveFreshWorkspace(v1, storage);

  const migrated = loadLocalBoardsStore(storage);
  assert.equal(migrated.boards.length, 1);
  assert.equal(migrated.boards[0].board.title, 'Legacy Board');
  assert.equal(migrated.activeBoardId, FRESH_BOARD_ID);

  const second = createEmptyFreshWorkspace(3000, {
    id: 'local_2',
    title: 'Second Board',
    categories: ['Marketing', 'Sales'],
  });
  saveLocalBoardsStore(
    { activeBoardId: 'local_2', boards: [migrated.boards[0], second] },
    storage
  );
  assert.ok(storage.getItem(LOCAL_BOARDS_STORAGE_KEY));

  const reloaded = loadLocalBoardsStore(storage);
  assert.equal(reloaded.boards.length, 2);
  assert.equal(reloaded.activeBoardId, 'local_2');
  assert.deepEqual(reloaded.boards[1].board.categories, ['Marketing', 'Sales']);

  const refs = toLocalBoardRefs(reloaded);
  assert.deepEqual(
    refs.map((r) => r.title),
    ['Legacy Board', 'Second Board']
  );
});
