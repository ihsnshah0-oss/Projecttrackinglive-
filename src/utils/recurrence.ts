import type { BoardTask, TaskRecurrence } from '../types/board';
import { DATE_REGEX } from '../types/board';
import { createSafeId, getTodayDateString } from './boardLogic';

export const RECURRENCE_OPTIONS: { id: TaskRecurrence; label: string; shortLabel: string }[] = [
  { id: 'none', label: 'Does not repeat', shortLabel: '' },
  { id: 'daily', label: 'Daily', shortLabel: 'Daily' },
  { id: 'weekly', label: 'Weekly', shortLabel: 'Weekly' },
  { id: 'biweekly', label: 'Every 2 weeks', shortLabel: 'Biweekly' },
  { id: 'monthly', label: 'Monthly', shortLabel: 'Monthly' },
];

export const RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  none: 'Does not repeat',
  daily: 'Daily',
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
  monthly: 'Monthly',
};

export function normalizeRecurrence(value: unknown): TaskRecurrence {
  if (
    value === 'daily' ||
    value === 'weekly' ||
    value === 'biweekly' ||
    value === 'monthly'
  ) {
    return value;
  }
  return 'none';
}

function parseUtcDate(dateStr: string): Date | null {
  if (!dateStr || !DATE_REGEX.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds `days` calendar days to a YYYY-MM-DD date string safely in UTC.
 */
export function addDaysToDateKey(dateStr: string, days: number): string {
  const base = parseUtcDate(dateStr);
  if (!base) return '';
  base.setUTCDate(base.getUTCDate() + days);
  return formatUtcDate(base);
}

/**
 * Advances a due date by the given recurrence cadence, clamping month-end dates
 * (e.g. Jan 31 + 1 month -> Feb 28/29).
 */
export function computeNextDueDate(
  currentDueDate: string,
  recurrence: TaskRecurrence,
  fallbackToday: string = getTodayDateString()
): string {
  if (recurrence === 'none') return currentDueDate;
  const anchorStr =
    currentDueDate && DATE_REGEX.test(currentDueDate) ? currentDueDate : fallbackToday;
  const base = parseUtcDate(anchorStr);
  if (!base) return '';

  if (recurrence === 'daily') {
    base.setUTCDate(base.getUTCDate() + 1);
    return formatUtcDate(base);
  }
  if (recurrence === 'weekly') {
    base.setUTCDate(base.getUTCDate() + 7);
    return formatUtcDate(base);
  }
  if (recurrence === 'biweekly') {
    base.setUTCDate(base.getUTCDate() + 14);
    return formatUtcDate(base);
  }

  // Monthly with month-end clamping
  const origDay = base.getUTCDate();
  const nextMonthIndex = base.getUTCMonth() + 1;
  const year = base.getUTCFullYear() + Math.floor(nextMonthIndex / 12);
  const month = nextMonthIndex % 12;
  const lastDayOfNextMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return formatUtcDate(new Date(Date.UTC(year, month, Math.min(origDay, lastDayOfNextMonth))));
}

/**
 * Returns true only when transitioning a recurring task into the Done column
 * from a non-Done column.
 */
export function shouldSpawnNextOccurrence(
  previousStatus: string,
  nextStatus: string,
  recurrence: TaskRecurrence | undefined,
  doneColumnId: string
): boolean {
  if (!recurrence || recurrence === 'none') return false;
  if (nextStatus !== doneColumnId) return false;
  return previousStatus !== doneColumnId;
}

/**
 * Builds the fresh next occurrence copy for a completed recurring task.
 */
export function createNextRecurringTask(
  source: BoardTask,
  newId: string,
  targetStatus: string,
  nextPosition: number,
  creatorUid: string,
  creatorName: string,
  today: string = getTodayDateString(),
  nowMs: number = Date.now()
): BoardTask {
  const recurrence = normalizeRecurrence(source.recurrence);
  const nextDueDate = computeNextDueDate(source.dueDate, recurrence, today);

  return {
    ...source,
    id: newId,
    status: targetStatus,
    position: nextPosition,
    archived: false,
    blocked: false,
    blockedReason: '',
    dueDate: nextDueDate,
    recurrence,
    subtasks: (source.subtasks ?? []).map((item) => ({
      id: createSafeId('sub'),
      text: item.text,
      done: false,
    })),
    createdBy: creatorUid,
    updatedBy: creatorUid,
    updatedByName: creatorName,
    createdAt: nowMs,
    updatedAt: nowMs,
  };
}
