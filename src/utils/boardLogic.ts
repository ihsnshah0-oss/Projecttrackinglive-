import type {
  BoardTask,
  QuickFilterMode,
  SortMode,
  SubtaskItem,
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

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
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
  return val === 'all' || (val.trim().length > 0 && val.trim().length <= FIELD_LIMITS.categoryMaxLen);
}

export function isValidQuickFilter(val: string): val is QuickFilterMode {
  return ['all', 'mine', 'high', 'due_soon', 'blocked'].includes(val);
}

export function isValidSortMode(val: string): val is SortMode {
  return ['manual', 'priority', 'due_date', 'updated'].includes(val);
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
      const haystack = `${task.title} ${task.description} ${task.assigneeName} ${task.category} ${task.priority} ${task.blocked ? 'blocked ' + task.blockedReason : ''}`.toLowerCase();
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
    } else if (filters.quickFilter === 'blocked') {
      if (!task.blocked) return false;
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
 * Deterministic sorting within a task list or column.
 */
export function sortTasks(tasks: BoardTask[], sortMode: SortMode): BoardTask[] {
  const copy = [...tasks];
  copy.sort((a, b) => {
    if (sortMode === 'priority') {
      const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (diff !== 0) return diff;
    } else if (sortMode === 'due_date') {
      const aHas = Boolean(a.dueDate);
      const bHas = Boolean(b.dueDate);
      if (aHas && !bHas) return -1;
      if (!aHas && bHas) return 1;
      if (aHas && bHas && a.dueDate !== b.dueDate) {
        return a.dueDate < b.dueDate ? -1 : 1;
      }
    } else if (sortMode === 'updated') {
      if (a.updatedAt !== b.updatedAt) return b.updatedAt - a.updatedAt;
    }
    if (a.position !== b.position) return a.position - b.position;
    return a.createdAt - b.createdAt;
  });
  return copy;
}

/**
 * Groups tasks by column status and orders each column according to `sortMode`.
 * Archived tasks are excluded by default so they live cleanly inside the Done archive.
 */
export function groupTasksByStatus(
  tasks: BoardTask[],
  sortMode: SortMode = 'manual',
  columnIds?: string[]
): Record<TaskStatus, BoardTask[]> {
  const activeCols = columnIds && columnIds.length > 0 ? columnIds : STATUS_ORDER;
  const grouped: Record<TaskStatus, BoardTask[]> = {};
  for (const colId of activeCols) {
    grouped[colId] = [];
  }
  const fallbackCol = activeCols[0] ?? 'todo';

  for (const task of tasks) {
    if (task.archived) continue;
    const key = Object.prototype.hasOwnProperty.call(grouped, task.status)
      ? task.status
      : fallbackCol;
    grouped[key].push(task);
  }

  for (const status of activeCols) {
    grouped[status] = sortTasks(grouped[status], sortMode);
  }

  return grouped;
}

export function getArchivedTasks(tasks: BoardTask[]): BoardTask[] {
  return tasks
    .filter((t) => t.archived)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getBoardProgress(
  tasks: BoardTask[],
  doneColumnId: string = 'done',
  inProgressColumnId: string = 'in_progress'
): {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  blocked: number;
  archived: number;
  completionPercent: number;
} {
  let todo = 0;
  let inProgress = 0;
  let done = 0;
  let blocked = 0;
  let archived = 0;

  for (const task of tasks) {
    if (task.archived) {
      archived += 1;
      continue;
    }
    if (task.status === doneColumnId) done += 1;
    else if (task.status === inProgressColumnId) inProgress += 1;
    else todo += 1;
    if (task.blocked && task.status !== doneColumnId) blocked += 1;
  }

  const total = todo + inProgress + done;
  const completionPercent = total === 0 ? 0 : Math.round((done / total) * 100);
  return { total, todo, inProgress, done, blocked, archived, completionPercent };
}

export function getSubtaskProgress(subtasks: SubtaskItem[]): {
  completed: number;
  total: number;
} {
  const total = subtasks.length;
  let completed = 0;
  for (const item of subtasks) {
    if (item.done) completed += 1;
  }
  return { completed, total };
}

/**
 * Computes a clean integer position for moving a task into `targetStatus` at `targetIndex`.
 * Returns the updated task list plus only the tasks whose status or position actually changed.
 */
export function computeReorder(
  tasks: BoardTask[],
  taskId: string,
  targetStatus: TaskStatus,
  targetIndex?: number,
  columnIds?: string[]
): {
  nextTasks: BoardTask[];
  changedTasks: { id: string; status: TaskStatus; position: number }[];
  movedTask: BoardTask | null;
} {
  const moving = tasks.find((t) => t.id === taskId);
  if (!moving) {
    return { nextTasks: tasks, changedTasks: [], movedTask: null };
  }

  const effectiveCols =
    columnIds && columnIds.length > 0
      ? Array.from(new Set([...columnIds, moving.status, targetStatus]))
      : Array.from(new Set([...STATUS_ORDER, moving.status, targetStatus]));

  const grouped = groupTasksByStatus(
    tasks.filter((t) => t.id !== taskId),
    'manual',
    effectiveCols
  );
  if (!grouped[targetStatus]) grouped[targetStatus] = [];
  const destList = grouped[targetStatus];
  const clampedIndex =
    targetIndex === undefined
      ? destList.length
      : Math.max(0, Math.min(targetIndex, destList.length));

  const updatedMoving: BoardTask = {
    ...moving,
    status: targetStatus,
    archived: false,
  };
  destList.splice(clampedIndex, 0, updatedMoving);

  const originalById = new Map(tasks.map((t) => [t.id, t]));
  const changedTasks: { id: string; status: TaskStatus; position: number }[] = [];
  const positionUpdates = new Map<string, { status: TaskStatus; position: number }>();

  const columnsToNormalize: TaskStatus[] =
    moving.status === targetStatus ? [targetStatus] : [moving.status, targetStatus];

  for (const col of columnsToNormalize) {
    (grouped[col] ?? []).forEach((task, idx) => {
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
    return upd ? { ...t, status: upd.status, position: upd.position, archived: t.id === taskId ? false : t.archived } : t;
  });

  const finalMoved = nextTasks.find((t) => t.id === taskId) ?? null;

  return { nextTasks, changedTasks, movedTask: finalMoved };
}

export function getNextPositionForColumn(tasks: BoardTask[], status: TaskStatus): number {
  const inCol = tasks.filter((t) => !t.archived && t.status === status);
  if (inCol.length === 0) return 1000;
  const maxPos = inCol.reduce((max, t) => Math.max(max, t.position), 0);
  return Math.min(maxPos + 1000, FIELD_LIMITS.positionMax);
}

export function sanitizeSubtasks(subtasks: SubtaskItem[] | undefined): SubtaskItem[] {
  if (!Array.isArray(subtasks)) return [];
  const clean: SubtaskItem[] = [];
  for (const item of subtasks) {
    if (clean.length >= FIELD_LIMITS.maxSubtasks) break;
    const text = String(item?.text ?? '').trim().slice(0, FIELD_LIMITS.subtaskTextMax);
    if (!text) continue;
    const id =
      item?.id && isValidFirestoreId(item.id) ? item.id : createSafeId('sub');
    clean.push({
      id,
      text,
      done: Boolean(item?.done),
    });
  }
  return clean;
}

export function sanitizeTaskPayload(input: {
  title: string;
  description?: string;
  assigneeName?: string;
  dueDate?: string;
  blocked?: boolean;
  blockedReason?: string;
  subtasks?: SubtaskItem[];
}) {
  const title = input.title.trim().slice(0, FIELD_LIMITS.taskTitleMax);
  const description = (input.description ?? '').trim().slice(0, FIELD_LIMITS.taskDescriptionMax);
  const assigneeName = (input.assigneeName ?? '').trim().slice(0, FIELD_LIMITS.displayNameMax);
  const rawDue = (input.dueDate ?? '').trim();
  const dueDate = DATE_REGEX.test(rawDue) ? rawDue : '';
  const blocked = Boolean(input.blocked);
  const blockedReason = blocked
    ? (input.blockedReason ?? '').trim().slice(0, FIELD_LIMITS.blockedReasonMax)
    : '';
  const subtasks = sanitizeSubtasks(input.subtasks);
  return { title, description, assigneeName, dueDate, blocked, blockedReason, subtasks };
}

export function sanitizeBoardPayload(input: {
  title: string;
  description?: string;
  wipLimit?: number;
}) {
  const rawWip = Number(input.wipLimit ?? 0);
  const wipLimit = Number.isFinite(rawWip)
    ? Math.max(0, Math.min(Math.round(rawWip), FIELD_LIMITS.wipLimitMax))
    : 0;
  return {
    title: input.title.trim().slice(0, FIELD_LIMITS.boardTitleMax),
    description: (input.description ?? '').trim().slice(0, FIELD_LIMITS.boardDescriptionMax),
    wipLimit,
  };
}

export function duplicateTaskDraft(
  source: BoardTask,
  newId: string,
  creatorUid: string,
  creatorName: string,
  nextPosition: number,
  nowMs: number = Date.now()
): BoardTask {
  const suffix = ' (Copy)';
  const baseTitle = source.title.slice(0, FIELD_LIMITS.taskTitleMax - suffix.length);
  return {
    ...source,
    id: newId,
    title: `${baseTitle}${suffix}`,
    position: nextPosition,
    archived: false,
    subtasks: source.subtasks.map((s) => ({
      id: createSafeId('sub'),
      text: s.text,
      done: false,
    })),
    createdBy: creatorUid,
    updatedBy: creatorUid,
    updatedByName: creatorName,
    createdAt: nowMs,
    updatedAt: nowMs,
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

export function buildShareUrl(
  origin: string,
  pathname: string,
  boardId: string,
  filters?: TaskFilterState,
  sortMode?: SortMode
): string {
  const url = new URL(pathname || '/', origin);
  url.searchParams.set('board', boardId);
  if (filters) {
    if (filters.search.trim()) url.searchParams.set('q', filters.search.trim().slice(0, 80));
    if (filters.quickFilter !== 'all') url.searchParams.set('qf', filters.quickFilter);
    if (filters.category !== 'all') url.searchParams.set('cat', filters.category);
    if (filters.assignee !== 'all') url.searchParams.set('asg', filters.assignee.slice(0, 80));
  }
  if (sortMode && sortMode !== 'manual') {
    url.searchParams.set('sort', sortMode);
  }
  return url.toString();
}

export function readBoardIdFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const boardId = params.get('board');
  if (!boardId) return null;
  const trimmed = boardId.trim();
  return isValidFirestoreId(trimmed) ? trimmed : null;
}

export function readViewStateFromSearch(search: string): {
  filters: TaskFilterState;
  sortMode: SortMode;
} {
  const params = new URLSearchParams(search);
  const rawSearch = (params.get('q') ?? '').slice(0, 80);
  const rawQf = params.get('qf') ?? 'all';
  const rawCat = params.get('cat') ?? 'all';
  const rawAsg = (params.get('asg') ?? 'all').slice(0, 80);
  const rawSort = params.get('sort') ?? 'manual';

  return {
    filters: {
      search: rawSearch,
      quickFilter: isValidQuickFilter(rawQf) ? rawQf : 'all',
      category: isValidFilterCategory(rawCat) ? rawCat : 'all',
      assignee: rawAsg || 'all',
    },
    sortMode: isValidSortMode(rawSort) ? rawSort : 'manual',
  };
}

export function getAdjacentStatus(
  status: TaskStatus,
  direction: 'prev' | 'next',
  columnIds: string[] = STATUS_ORDER
): TaskStatus | null {
  const idx = columnIds.indexOf(status);
  if (idx === -1) return null;
  const nextIdx = direction === 'prev' ? idx - 1 : idx + 1;
  return columnIds[nextIdx] ?? null;
}

export function getUniqueAssignees(tasks: BoardTask[]): string[] {
  const set = new Set<string>();
  for (const t of tasks) {
    if (t.archived) continue;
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
