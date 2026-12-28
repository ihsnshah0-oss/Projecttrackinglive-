import {
  BOARD_COLUMNS,
  TASK_CATEGORIES,
  type Board,
  type BoardActivity,
  type BoardMember,
  type BoardRef,
  type BoardTask,
  type ColumnDef,
  type TaskCategory,
  type TaskComment,
  type TaskTemplate,
} from '../types/board';
import { createSafeId } from './boardLogic';

export const FRESH_STORAGE_KEY = 'syncboard.fresh.v1';
export const LOCAL_BOARDS_STORAGE_KEY = 'syncboard.localBoards.v2';
export const FRESH_BOARD_ID = 'local-fresh-board';
export const FRESH_OWNER_UID = 'local_owner';

export interface FreshWorkspaceSnapshot {
  board: Board;
  tasks: BoardTask[];
  activity: BoardActivity[];
  comments: Record<string, TaskComment[]>;
  updatedAt: number;
}

export interface LocalBoardsStore {
  activeBoardId: string;
  boards: FreshWorkspaceSnapshot[];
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

export function createEmptyFreshWorkspace(
  now: number = Date.now(),
  overrides?: {
    id?: string;
    title?: string;
    description?: string;
    columns?: ColumnDef[];
    categories?: TaskCategory[];
    templates?: TaskTemplate[];
  }
): FreshWorkspaceSnapshot {
  const id = overrides?.id ?? FRESH_BOARD_ID;
  return {
    board: {
      id,
      title: overrides?.title ?? 'My Board',
      description:
        overrides?.description ?? 'Your personal workspace — saved automatically in this browser.',
      ownerId: FRESH_OWNER_UID,
      linkAccess: 'open',
      wipLimit: 0,
      columns: overrides?.columns ?? BOARD_COLUMNS.map((c) => ({ ...c })),
      categories: overrides?.categories ?? [...TASK_CATEGORIES],
      templates: overrides?.templates ?? [],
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

function normalizeSnapshot(
  parsed: Partial<FreshWorkspaceSnapshot>,
  fallbackId: string = FRESH_BOARD_ID
): FreshWorkspaceSnapshot {
  const ts = typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now();
  const rawBoard = parsed.board as Partial<Board> | undefined;
  const boardId =
    rawBoard && typeof rawBoard.id === 'string' && rawBoard.id.trim()
      ? rawBoard.id.trim()
      : fallbackId;
  const base = createEmptyFreshWorkspace(ts, { id: boardId });
  return {
    board: {
      ...base.board,
      ...(rawBoard ?? {}),
      id: boardId,
      ownerId: FRESH_OWNER_UID,
      columns:
        rawBoard?.columns && Array.isArray(rawBoard.columns) && rawBoard.columns.length >= 2
          ? rawBoard.columns
          : base.board.columns,
      categories:
        rawBoard?.categories && Array.isArray(rawBoard.categories) && rawBoard.categories.length > 0
          ? rawBoard.categories
          : base.board.categories,
      templates: Array.isArray(rawBoard?.templates) ? rawBoard.templates : [],
    },
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    activity: Array.isArray(parsed.activity) ? parsed.activity.slice(0, 60) : [],
    comments:
      parsed.comments && typeof parsed.comments === 'object' && !Array.isArray(parsed.comments)
        ? parsed.comments
        : {},
    updatedAt: ts,
  };
}

export function loadLocalBoardsStore(
  storage?: Pick<Storage, 'getItem'> | null
): LocalBoardsStore {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) {
    const empty = createEmptyFreshWorkspace();
    return { activeBoardId: empty.board.id, boards: [empty] };
  }

  // Try v2 multi-board store first
  try {
    const rawV2 = store.getItem(LOCAL_BOARDS_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<LocalBoardsStore>;
      if (parsed && Array.isArray(parsed.boards) && parsed.boards.length > 0) {
        const boards = parsed.boards
          .filter(
            (b): b is FreshWorkspaceSnapshot =>
              Boolean(b && typeof b === 'object' && 'board' in b && b.board)
          )
          .map((b, idx) => normalizeSnapshot(b, idx === 0 ? FRESH_BOARD_ID : createSafeId('local')));
        if (boards.length > 0) {
          const activeId =
            typeof parsed.activeBoardId === 'string' &&
            boards.some((b) => b.board.id === parsed.activeBoardId)
              ? parsed.activeBoardId
              : boards[0].board.id;
          return { activeBoardId: activeId, boards };
        }
      }
    }
  } catch {
    // Fall through to v1 migration
  }

  // Migrate smoothly from v1 single fresh board if present
  const migrated = loadFreshWorkspace(store);
  return { activeBoardId: migrated.board.id, boards: [migrated] };
}

export function saveLocalBoardsStore(
  localStore: LocalBoardsStore,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;

  try {
    const payload: LocalBoardsStore = {
      activeBoardId: localStore.activeBoardId,
      boards: localStore.boards.map((b) => ({
        ...b,
        activity: b.activity.slice(0, 60),
      })),
    };
    store.setItem(LOCAL_BOARDS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota or private mode failures gracefully
  }
}

export function toLocalBoardRefs(localStore: LocalBoardsStore): BoardRef[] {
  return localStore.boards.map((snap) => ({
    boardId: snap.board.id,
    title: snap.board.title,
    role: 'owner' as const,
    joinedAt: snap.board.createdAt,
  }));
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
    return normalizeSnapshot(parsed, FRESH_BOARD_ID);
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
        id: snapshot.board.id || FRESH_BOARD_ID,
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
    store.removeItem(LOCAL_BOARDS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
