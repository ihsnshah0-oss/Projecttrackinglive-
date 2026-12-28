import type {
  Board,
  BoardActivity,
  BoardMember,
  BoardTask,
  TaskComment,
} from '../types/board';

export const FRESH_STORAGE_KEY = 'syncboard.fresh.v1';
export const FRESH_BOARD_ID = 'local-fresh-board';
export const FRESH_OWNER_UID = 'local_owner';

export interface FreshWorkspaceSnapshot {
  board: Board;
  tasks: BoardTask[];
  activity: BoardActivity[];
  comments: Record<string, TaskComment[]>;
  updatedAt: number;
}

export function createLocalOwnerMember(joinedAt: number = Date.now()): BoardMember {
  return {
    uid: FRESH_OWNER_UID,
    displayName: 'You',
    photoURL: '',
    role: 'owner',
    joinedAt,
  };
}

export function createEmptyFreshWorkspace(now: number = Date.now()): FreshWorkspaceSnapshot {
  return {
    board: {
      id: FRESH_BOARD_ID,
      title: 'My Board',
      description: 'Your personal workspace — saved automatically in this browser.',
      ownerId: FRESH_OWNER_UID,
      linkAccess: 'open',
      wipLimit: 0,
      createdAt: now,
      updatedAt: now,
    },
    tasks: [],
    activity: [],
    comments: {},
    updatedAt: now,
  };
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadFreshWorkspace(
  storage?: Pick<Storage, 'getItem'> | null
): FreshWorkspaceSnapshot {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return createEmptyFreshWorkspace();

  try {
    const raw = store.getItem(FRESH_STORAGE_KEY);
    if (!raw) return createEmptyFreshWorkspace();
    const parsed = JSON.parse(raw) as Partial<FreshWorkspaceSnapshot>;
    if (!parsed || typeof parsed !== 'object' || !parsed.board) {
      return createEmptyFreshWorkspace();
    }
    const base = createEmptyFreshWorkspace(
      typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now()
    );
    return {
      board: {
        ...base.board,
        ...parsed.board,
        id: FRESH_BOARD_ID,
        ownerId: FRESH_OWNER_UID,
      },
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      activity: Array.isArray(parsed.activity) ? parsed.activity.slice(0, 60) : [],
      comments:
        parsed.comments && typeof parsed.comments === 'object' && !Array.isArray(parsed.comments)
          ? parsed.comments
          : {},
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return createEmptyFreshWorkspace();
  }
}

export function saveFreshWorkspace(
  snapshot: FreshWorkspaceSnapshot,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;

  try {
    const payload: FreshWorkspaceSnapshot = {
      ...snapshot,
      board: {
        ...snapshot.board,
        id: FRESH_BOARD_ID,
        ownerId: FRESH_OWNER_UID,
      },
      activity: snapshot.activity.slice(0, 60),
      updatedAt: Date.now(),
    };
    store.setItem(FRESH_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function clearFreshWorkspace(
  storage?: Pick<Storage, 'removeItem'> | null
): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;
  try {
    store.removeItem(FRESH_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
