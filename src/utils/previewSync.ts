import type { Board, BoardActivity, BoardTask, SortMode, TaskFilterState, TaskStatus } from '../types/board';
import { STATUS_LABELS } from './boardLogic';

export const PREVIEW_ROOM_PARAM = 'room';
const PREVIEW_ROOM_PREFIX = 'syncboard.room.v1.';
const ROOM_ID_REGEX = /^[a-zA-Z0-9_-]{4,48}$/;

export interface PreviewSyncPayload {
  roomId: string;
  board: Board;
  tasks: BoardTask[];
  activity: BoardActivity[];
  updatedAt: number;
  senderId: string;
  lastSummary?: string;
}

const SIMULATED_TEAMMATES = ['Priya Nair', 'David Okafor', 'Hannah Lin', 'Lucas Romero'];

export function createPreviewRoomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sb-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
  }
  return `sb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function isValidPreviewRoomId(value: string | null): value is string {
  return Boolean(value && ROOM_ID_REGEX.test(value));
}

export function readPreviewRoomFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get(PREVIEW_ROOM_PARAM);
  return isValidPreviewRoomId(raw) ? raw : null;
}

export function buildPreviewShareUrl(
  origin: string,
  pathname: string,
  roomId: string,
  filters: TaskFilterState,
  sortMode: SortMode
): string {
  const params = new URLSearchParams();
  params.set(PREVIEW_ROOM_PARAM, roomId);
  if (filters.search.trim()) params.set('q', filters.search.trim().slice(0, 80));
  if (filters.quickFilter !== 'all') params.set('qf', filters.quickFilter);
  if (filters.category !== 'all') params.set('cat', filters.category);
  if (filters.assignee !== 'all') params.set('asg', filters.assignee.slice(0, 80));
  if (sortMode !== 'manual') params.set('sort', sortMode);
  return `${origin}${pathname}?${params.toString()}`;
}

export function getPreviewRoomStorageKey(roomId: string): string {
  return `${PREVIEW_ROOM_PREFIX}${roomId}`;
}

export function loadPreviewRoomSnapshot(roomId: string): PreviewSyncPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getPreviewRoomStorageKey(roomId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PreviewSyncPayload>;
    if (
      !parsed ||
      parsed.roomId !== roomId ||
      !parsed.board ||
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.activity)
    ) {
      return null;
    }
    return parsed as PreviewSyncPayload;
  } catch {
    return null;
  }
}

export function savePreviewRoomSnapshot(payload: PreviewSyncPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getPreviewRoomStorageKey(payload.roomId),
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

const NEXT_STATUS_CYCLE: Record<TaskStatus, TaskStatus> = {
  todo: 'in_progress',
  in_progress: 'done',
  done: 'todo',
};

export interface SimulatedUpdateResult {
  tasks: BoardTask[];
  activityEntry: BoardActivity;
  summary: string;
}

/**
 * Picks a deterministic-friendly task update pretending a teammate just moved
 * a card between columns, so users can preview real-time sync in a single tab.
 */
export function createSimulatedTeammateUpdate(
  roomId: string,
  tasks: BoardTask[],
  tickIndex: number,
  now: number = Date.now()
): SimulatedUpdateResult | null {
  const active = tasks.filter((t) => !t.archived);
  if (active.length === 0) return null;

  const target = active[Math.abs(tickIndex) % active.length];
  const actorName = SIMULATED_TEAMMATES[Math.abs(tickIndex) % SIMULATED_TEAMMATES.length];
  const nextStatus = NEXT_STATUS_CYCLE[target.status];
  const sameColMax = active
    .filter((t) => t.status === nextStatus && t.id !== target.id)
    .reduce((max, t) => Math.max(max, t.position), 0);

  const nextTasks = tasks.map((task) =>
    task.id === target.id
      ? {
          ...task,
          status: nextStatus,
          position: sameColMax + 1000,
          updatedBy: `sim-${actorName.toLowerCase().replace(/\s+/g, '-')}`,
          updatedByName: actorName,
          updatedAt: now,
        }
      : task
  );

  const detail = `Moved from ${STATUS_LABELS[target.status]} to ${STATUS_LABELS[nextStatus]}`;
  const summary = `${actorName} moved "${target.title}" to ${STATUS_LABELS[nextStatus]}`;

  return {
    tasks: nextTasks,
    summary,
    activityEntry: {
      id: `sim-act-${now}-${Math.abs(tickIndex)}`,
      boardId: roomId,
      taskId: target.id,
      taskTitle: target.title,
      actorUid: `sim-${actorName.toLowerCase().replace(/\s+/g, '-')}`,
      actorName,
      action: 'moved',
      detail,
      createdAt: now,
    },
  };
}
