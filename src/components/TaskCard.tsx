import { ArrowLeft, ArrowRight, Calendar } from 'lucide-react';
import type { DragEvent } from 'react';
import type { BoardTask, TaskPriority, TaskStatus } from '../types/board';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  formatShortDueDate,
  getAdjacentStatus,
  isOverdue,
} from '../utils/boardLogic';

interface TaskCardProps {
  task: BoardTask;
  isDragging: boolean;
  isDropTargetBefore: boolean;
  onDragStart: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onDragOverCard: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onDropOnCard: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onOpenDetail: (task: BoardTask) => void;
  onQuickMove: (taskId: string, targetStatus: TaskStatus) => void;
}

const PRIORITY_TEXT_CLASS: Record<TaskPriority, string> = {
  high: 'text-red-700 font-semibold',
  medium: 'text-amber-700 font-medium',
  low: 'text-slate-500',
};

export function TaskCard({
  task,
  isDragging,
  isDropTargetBefore,
  onDragStart,
  onDragEnd,
  onDragOverCard,
  onDropOnCard,
  onOpenDetail,
  onQuickMove,
}: TaskCardProps) {
  const prevStatus = getAdjacentStatus(task.status, 'prev');
  const nextStatus = getAdjacentStatus(task.status, 'next');
  const overdue = isOverdue(task.dueDate, task.status);
  const dueLabel = formatShortDueDate(task.dueDate);

  return (
    <div className="relative">
      {isDropTargetBefore && (
        <div
          aria-hidden="true"
          className="absolute -top-1.5 inset-x-1 h-0.5 rounded-full bg-[#2563EB]"
        />
      )}
      <article
        draggable
        data-testid={`task-card-${task.id}`}
        onDragStart={(e) => onDragStart(task.id, e)}
        onDragEnd={onDragEnd}
        onDragOver={(e) => onDragOverCard(task.id, e)}
        onDrop={(e) => onDropOnCard(task.id, e)}
        className={`group rounded-lg border bg-white p-3.5 transition-all duration-150 cursor-grab active:cursor-grabbing ${
          isDragging
            ? 'border-[#2563EB] opacity-50 scale-[0.98]'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        {/* Quiet unboxed metadata line */}
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className={PRIORITY_TEXT_CLASS[task.priority]}>
              {PRIORITY_LABELS[task.priority]}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="truncate">{task.category}</span>
          </div>
          {dueLabel && (
            <span
              className={`inline-flex items-center gap-1 font-mono tabular-nums whitespace-nowrap shrink-0 ${
                overdue ? 'text-red-700 font-medium' : 'text-slate-500'
              }`}
            >
              <Calendar className="h-3 w-3" aria-hidden="true" />
              {dueLabel}
            </span>
          )}
        </div>

        {/* Task title (accessible button opening detail drawer) */}
        <button
          type="button"
          onClick={() => onOpenDetail(task)}
          className="mt-1.5 block w-full text-left text-sm font-semibold leading-snug text-slate-900 hover:text-[#2563EB] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
        >
          {task.title}
        </button>

        {task.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
            {task.description}
          </p>
        )}

        {/* Footer: assignee + accessible keyboard/touch move controls */}
        <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
          <span className="text-xs text-slate-600 truncate">
            {task.assigneeName || 'Unassigned'}
          </span>

          <div className="flex items-center gap-1 shrink-0">
            {prevStatus && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickMove(task.id, prevStatus);
                }}
                aria-label={`Move "${task.title}" to ${STATUS_LABELS[prevStatus]}`}
                title={`Move to ${STATUS_LABELS[prevStatus]}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {nextStatus && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickMove(task.id, nextStatus);
                }}
                aria-label={`Move "${task.title}" to ${STATUS_LABELS[nextStatus]}`}
                title={`Move to ${STATUS_LABELS[nextStatus]}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
