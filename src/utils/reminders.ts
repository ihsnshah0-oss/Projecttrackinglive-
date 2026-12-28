import type { BoardTask } from '../types/board';

export interface DueRemindersSummary {
  overdue: BoardTask[];
  dueToday: BoardTask[];
  dueSoon: BoardTask[];
  totalUrgent: number;
}

export const REMINDER_SNOOZE_KEY = 'syncboard.reminders.snoozedDate';
export const REMINDER_NOTIFIED_KEY = 'syncboard.reminders.notifiedKey';

/**
 * Splits active, incomplete tasks into overdue, due today, and due within 3 days.
 */
export function getDueReminders(
  tasks: BoardTask[],
  today: string,
  doneColumnId: string = 'done'
): DueRemindersSummary {
  const overdue: BoardTask[] = [];
  const dueToday: BoardTask[] = [];
  const dueSoon: BoardTask[] = [];

  for (const task of tasks) {
    if (task.archived || task.status === doneColumnId || !task.dueDate) continue;
    if (task.dueDate < today) {
      overdue.push(task);
    } else if (task.dueDate === today) {
      dueToday.push(task);
    } else {
      const dueMs = Date.parse(`${task.dueDate}T00:00:00Z`);
      const nowMs = Date.parse(`${today}T00:00:00Z`);
      if (!Number.isNaN(dueMs) && !Number.isNaN(nowMs)) {
        const diffDays = (dueMs - nowMs) / (1000 * 60 * 60 * 24);
        if (diffDays <= 3) dueSoon.push(task);
      }
    }
  }

  overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  dueToday.sort((a, b) => a.title.localeCompare(b.title));
  dueSoon.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return {
    overdue,
    dueToday,
    dueSoon,
    totalUrgent: overdue.length + dueToday.length,
  };
}

export function formatReminderSummary(summary: DueRemindersSummary): string {
  const parts: string[] = [];
  if (summary.overdue.length > 0) {
    parts.push(
      `${summary.overdue.length} overdue ${summary.overdue.length === 1 ? 'task' : 'tasks'}`
    );
  }
  if (summary.dueToday.length > 0) {
    parts.push(`${summary.dueToday.length} due today`);
  }
  if (parts.length === 0 && summary.dueSoon.length > 0) {
    parts.push(`${summary.dueSoon.length} due within 3 days`);
  }
  return parts.join(' · ');
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function buildNotificationDedupKey(
  boardId: string,
  today: string,
  summary: DueRemindersSummary
): string {
  const ids = [...summary.overdue, ...summary.dueToday]
    .map((t) => t.id)
    .sort()
    .join(',');
  return `${boardId}:${today}:${ids}`;
}

export function readStoredString(key: string): string {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) ?? '' : '';
  } catch {
    return '';
  }
}

export function writeStoredString(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors gracefully
  }
}

export function maybeSendUrgentNotification(
  boardId: string,
  boardTitle: string,
  today: string,
  summary: DueRemindersSummary
): boolean {
  if (summary.totalUrgent === 0) return false;
  if (getBrowserNotificationPermission() !== 'granted') return false;

  const dedupKey = buildNotificationDedupKey(boardId, today, summary);
  if (readStoredString(REMINDER_NOTIFIED_KEY) === dedupKey) return false;

  try {
    const firstTask = summary.overdue[0] ?? summary.dueToday[0];
    const body = `${formatReminderSummary(summary)}${firstTask ? ` — "${firstTask.title}"` : ''}`;
    new Notification(`SyncBoard · ${boardTitle}`, {
      body,
      icon: '/icon.svg',
      tag: `syncboard-reminder-${boardId}`,
    });
    writeStoredString(REMINDER_NOTIFIED_KEY, dedupKey);
    return true;
  } catch {
    return false;
  }
}
