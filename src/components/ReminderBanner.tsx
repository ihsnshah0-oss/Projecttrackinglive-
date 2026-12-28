import { AlertTriangle, Bell, BellOff, Clock, X } from 'lucide-react';
import type { BoardTask } from '../types/board';
import {
  formatReminderSummary,
  type DueRemindersSummary,
} from '../utils/reminders';

interface ReminderBannerProps {
  reminders: DueRemindersSummary;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotifications: () => Promise<void> | void;
  onViewDueSoon: () => void;
  onOpenTask: (task: BoardTask) => void;
  onDismiss: () => void;
}

export function ReminderBanner({
  reminders,
  notificationPermission,
  onRequestNotifications,
  onViewDueSoon,
  onOpenTask,
  onDismiss,
}: ReminderBannerProps) {
  if (reminders.totalUrgent === 0) return null;

  const hasOverdue = reminders.overdue.length > 0;
  const firstTask = reminders.overdue[0] ?? reminders.dueToday[0];
  const summaryText = formatReminderSummary(reminders);

  return (
    <div
      role="status"
      data-testid="reminder-banner"
      className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
        hasOverdue
          ? 'border-red-200 bg-red-50 text-red-800'
          : 'border-amber-200 bg-amber-50 text-amber-800'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {hasOverdue ? (
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
        ) : (
          <Clock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <span className="font-semibold">{summaryText}</span>
          {firstTask && (
            <button
              type="button"
              onClick={() => onOpenTask(firstTask)}
              className="ml-2 underline underline-offset-2 opacity-90 hover:opacity-100 cursor-pointer truncate max-w-[260px] align-bottom"
            >
              {firstTask.title}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onViewDueSoon}
          className="inline-flex h-8 items-center rounded-lg border border-current/25 bg-white px-2.5 font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          Show due
        </button>

        {notificationPermission === 'default' && (
          <button
            type="button"
            data-testid="enable-notifications-button"
            onClick={() => void onRequestNotifications()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Bell className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>Enable alerts</span>
          </button>
        )}

        {notificationPermission === 'denied' && (
          <span
            title="Browser notifications are blocked in your browser settings."
            className="inline-flex h-8 items-center gap-1 px-2 text-[11px] opacity-75"
          >
            <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Alerts blocked</span>
          </span>
        )}

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss reminders for today"
          title="Dismiss for today"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
