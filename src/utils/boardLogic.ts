import type {
  BoardTask,
  TaskCategory,
  TaskFilterState,
  TaskPriority,
  TaskStatus,
} from '../types/board';
import { DATE_REGEX, FIELD_LIMITS, ID_REGEX } from '../types/board';

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'done'];

/**
 * Checks whether a YYYY-MM-DD date string falls within the next `days` days
 * (including overdue dates up to today).
 */
export function isDueSoon(
  dueDate: string,
  nowDate: string = getTodayDateString(),
  days = 5
): boolean {
  if (!dueDate || !DATE_REGEX.test(dueDate)) return false;
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const nowMs = Date.parse(`${nowDate}T00:00:00Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(nowMs)) return false;
  const diffDays = (dueMs - nowMs) / (1000 * 60 * 60 * 24);
  return diffDays <= days;
}

export function isOverdue(
  dueDate: string,
  status: TaskStatus,
  nowDate: string = getTodayDateString()
): boolean {
  if (!dueDate || status === 'done' || !DATE_REGEX.test(dueDate)) return false;
  return dueDate < nowDate;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDueDate(dueDate: string): string {
  if (!dueDate || !DATE_REGEX.test(dueDate)) return '';
  const [y, m, d] = dueDate.split('-').map(Number);
  if (!y || !m || !d) return '';
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatRelativeTime(timestampMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestampMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isValidFilterCategory(val: string): val is TaskCategory | 'all' {
  return ['all', 'Product', 'Design', 'Engineering', 'QA', 'Ops'].includes(val);
}

/**
 * Pure filter function powering quick filters, search, category, and assignee controls.
 */
export function filterTasks(
  tasks: BoardTask[],
  filters: TaskFilterState,
  currentUserId: string | null,
  currentUserName: string | null = null,
  today: string = getTodayDateString()
): BoardTask[] {
  const query = filters.search.trim().toLowerCase();

  return tasks.filter((task) => {
    if (query) {
      const haystack = `${task.title} ${task.description} ${task.assigneeName} ${task.category} ${task.priority}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    if (filters.quickFilter === 'mine') {
      const matchesUid = Boolean(currentUserId && task.assigneeUid === currentUserId);
      const matchesName = Boolean(
        currentUserName &&
          task.assigneeName.trim().toLowerCase() === currentUserName.trim().toLowerCase()
      );
      if (!matchesUid && !matchesName) return false;
    } else if (filters.quickFilter === 'high') {
      if (task.priority !== 'high') return false;
    } else if (filters.quickFilter === 'due_soon') {
      if (task.status === 'done' || !isDueSoon(task.dueDate, today, 5)) return false;
    }

    if (filters.category !== 'all' && task.category !== filters.category) {
      return false;
    }

    if (filters.assignee === 'unassigned') {
      if (task.assigneeName.trim() !== '') return false;
    } else if (filters.assignee !== 'all') {
      const target = filters.assignee.toLowerCase();
      if (
        task.assigneeUid !== filters.assignee &&
        task.assigneeName.toLowerCase() !== target
      ) {
        return false;
      }
    }

    return true;
  });
}

export function hasActiveFilters(filters: TaskFilterState): boolean {
  return (
    filters.search.trim().length > 0 ||
    filters.quickFilter !== 'all' ||
    filters.category !== 'all' ||
    filters.assignee !== 'all'
  );
}

/**
 * Groups tasks by column status and orders each column deterministically by position, then createdAt.
 */
export function groupTasksByStatus(tasks: BoardTask[]): Record<TaskStatus, BoardTask[]> {
  const grouped: Record<TaskStatus, BoardTask[]> = {
    todo: [],
    in_progress: [],
    done: [],
  };

  for (const task of tasks) {
    grouped[task.status].push(task);
  }

  for (const status of STATUS_ORDER) {
    grouped[status].sort((a, b) => {
      if (a.position !== b.position) return a.position - b.position;
      return a.createdAt - b.createdAt;
    });
  }

  return grouped;
}

/**
 * Computes a clean integer position for moving a task into `targetStatus` at `targetIndex`.
 * Returns the updated task list plus only the tasks whose status or position actually changed.
 */
export function computeReorder(
  tasks: BoardTask[],
  taskId: string,
  targetStatus: TaskStatus,
  targetIndex?: number
): {
  nextTasks: BoardTask[];
  changedTasks: { id: string; status: TaskStatus; position: number }[];
  movedTask: BoardTask | null;
} {
  const moving = tasks.find((t) => t.id === taskId);
  if (!moving) {
    return { nextTasks: tasks, changedTasks: [], movedTask: null };
  }

  const grouped = groupTasksByStatus(tasks.filter((t) => t.id !== taskId));
  const destList = grouped[targetStatus];
  const clampedIndex =
    targetIndex === undefined
      ? destList.length
      : Math.max(0, Math.min(targetIndex, destList.length));

  const updatedMoving: BoardTask = {
    ...moving,
    status: targetStatus,
  };
  destList.splice(clampedIndex, 0, updatedMoving);

  const originalById = new Map(tasks.map((t) => [t.id, t]));
  const changedTasks: { id: string; status: TaskStatus; position: number }[] = [];
  const positionUpdates = new Map<string, { status: TaskStatus; position: number }>();

  const columnsToNormalize: TaskStatus[] =
    moving.status === targetStatus ? [targetStatus] : [moving.status, targetStatus];

  for (const col of columnsToNormalize) {
    grouped[col].forEach((task, idx) => {
      const pos = (idx + 1) * 1000;
      const orig = originalById.get(task.id);
      if (!orig || orig.status !== col || orig.position !== pos) {
        changedTasks.push({ id: task.id, status: col, position: pos });
        positionUpdates.set(task.id, { status: col, position: pos });
      }
    });
  }

  const nextTasks = tasks.map((t) => {
    const upd = positionUpdates.get(t.id);
    return upd ? { ...t, status: upd.status, position: upd.position } : t;
  });

  const finalMoved = nextTasks.find((t) => t.id === taskId) ?? null;

  return { nextTasks, changedTasks, movedTask: finalMoved };
}

export function getNextPositionForColumn(tasks: BoardTask[], status: TaskStatus): number {
  const inCol = tasks.filter((t) => t.status === status);
  if (inCol.length === 0) return 1000;
  const maxPos = inCol.reduce((max, t) => Math.max(max, t.position), 0);
  return Math.min(maxPos + 1000, FIELD_LIMITS.positionMax);
}

export function sanitizeTaskPayload(input: {
  title: string;
  description?: string;
  assigneeName?: string;
  dueDate?: string;
}) {
  const title = input.title.trim().slice(0, FIELD_LIMITS.taskTitleMax);
  const description = (input.description ?? '').trim().slice(0, FIELD_LIMITS.taskDescriptionMax);
  const assigneeName = (input.assigneeName ?? '').trim().slice(0, FIELD_LIMITS.displayNameMax);
  const rawDue = (input.dueDate ?? '').trim();
  const dueDate = DATE_REGEX.test(rawDue) ? rawDue : '';
  return { title, description, assigneeName, dueDate };
}

export function sanitizeBoardPayload(input: { title: string; description?: string }) {
  return {
    title: input.title.trim().slice(0, FIELD_LIMITS.boardTitleMax),
    description: (input.description ?? '').trim().slice(0, FIELD_LIMITS.boardDescriptionMax),
  };
}

export function validateTaskTitle(title: string): string | null {
  const trimmed = title.trim();
  if (!trimmed) return 'Task title is required.';
  if (trimmed.length > FIELD_LIMITS.taskTitleMax) {
    return `Task title must be ${FIELD_LIMITS.taskTitleMax} characters or fewer.`;
  }
  return null;
}

export function validateBoardTitle(title: string): string | null {
  const trimmed = title.trim();
  if (!trimmed) return 'Board name is required.';
  if (trimmed.length > FIELD_LIMITS.boardTitleMax) {
    return `Board name must be ${FIELD_LIMITS.boardTitleMax} characters or fewer.`;
  }
  return null;
}

export function isValidFirestoreId(id: string): boolean {
  return id.length >= 1 && id.length <= FIELD_LIMITS.idMax && ID_REGEX.test(id);
}

export function buildShareUrl(origin: string, pathname: string, boardId: string): string {
  const url = new URL(pathname || '/', origin);
  url.searchParams.set('board', boardId);
  return url.toString();
}

export function readBoardIdFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const boardId = params.get('board');
  if (!boardId) return null;
  const trimmed = boardId.trim();
  return isValidFirestoreId(trimmed) ? trimmed : null;
}

export function getAdjacentStatus(
  status: TaskStatus,
  direction: 'prev' | 'next'
): TaskStatus | null {
  const idx = STATUS_ORDER.indexOf(status);
  if (idx === -1) return null;
  const nextIdx = direction === 'prev' ? idx - 1 : idx + 1;
  return STATUS_ORDER[nextIdx] ?? null;
}

export function getUniqueAssignees(tasks: BoardTask[]): string[] {
  const set = new Set<string>();
  for (const t of tasks) {
    const name = t.assigneeName.trim();
    if (name) set.add(name);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function createSafeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'id';
  return `${cleanPrefix}_${rand}`;
}
