import type { BoardTask, TaskStatus } from '../types/board';

export const MAX_UNDO_ENTRIES = 20;

export interface UndoEntry {
  id: string;
  label: string;
  undo: () => Promise<void> | void;
}

export function pushUndoEntry(
  stack: UndoEntry[],
  entry: UndoEntry,
  max: number = MAX_UNDO_ENTRIES
): UndoEntry[] {
  const next = [...stack, entry];
  if (next.length <= max) return next;
  return next.slice(next.length - max);
}

export function popUndoEntry(stack: UndoEntry[]): {
  entry: UndoEntry | null;
  rest: UndoEntry[];
} {
  if (stack.length === 0) {
    return { entry: null, rest: [] };
  }
  return {
    entry: stack[stack.length - 1],
    rest: stack.slice(0, -1),
  };
}

export function filterTasksAfterClearColumn(
  tasks: BoardTask[],
  status: TaskStatus
): { remaining: BoardTask[]; removed: BoardTask[] } {
  const remaining: BoardTask[] = [];
  const removed: BoardTask[] = [];
  for (const task of tasks) {
    if (!task.archived && task.status === status) {
      removed.push(task);
    } else {
      remaining.push(task);
    }
  }
  return { remaining, removed };
}

export function filterTasksAfterClearArchive(
  tasks: BoardTask[]
): { remaining: BoardTask[]; removed: BoardTask[] } {
  const remaining: BoardTask[] = [];
  const removed: BoardTask[] = [];
  for (const task of tasks) {
    if (task.archived) {
      removed.push(task);
    } else {
      remaining.push(task);
    }
  }
  return { remaining, removed };
}

export function filterTasksByIds(
  tasks: BoardTask[],
  ids: Iterable<string>
): { remaining: BoardTask[]; removed: BoardTask[] } {
  const idSet = new Set(ids);
  const remaining: BoardTask[] = [];
  const removed: BoardTask[] = [];
  for (const task of tasks) {
    if (idSet.has(task.id)) {
      removed.push(task);
    } else {
      remaining.push(task);
    }
  }
  return { remaining, removed };
}

export function restoreRemovedTasks(
  currentTasks: BoardTask[],
  removed: BoardTask[]
): BoardTask[] {
  const existingIds = new Set(currentTasks.map((t) => t.id));
  const additions = removed.filter((t) => !existingIds.has(t.id));
  return [...currentTasks, ...additions].sort((a, b) => a.position - b.position);
}
