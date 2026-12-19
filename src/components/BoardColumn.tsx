import { Plus } from 'lucide-react';
import { useState, type DragEvent, type FormEvent } from 'react';
import type { BoardTask, ColumnDef, TaskCategory, TaskPriority, TaskStatus } from '../types/board';
import { FIELD_LIMITS, TASK_CATEGORIES, TASK_PRIORITIES } from '../types/board';
import { validateTaskTitle } from '../utils/boardLogic';
import { TaskCard } from './TaskCard';

interface BoardColumnProps {
  column: ColumnDef;
  tasks: BoardTask[];
  isFilteredEmpty: boolean;
  draggedTaskId: string | null;
  isColumnDragOver: boolean;
  dropTargetTaskId: string | null;
  onCardDragStart: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onCardDragEnd: () => void;
  onCardDragOver: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onCardDrop: (taskId: string, targetStatus: TaskStatus, e: DragEvent<HTMLElement>) => void;
  onColumnDragOver: (status: TaskStatus, e: DragEvent<HTMLElement>) => void;
  onColumnDragLeave: (status: TaskStatus) => void;
  onColumnDrop: (status: TaskStatus, e: DragEvent<HTMLElement>) => void;
  onOpenDetail: (task: BoardTask) => void;
  onQuickMove: (taskId: string, targetStatus: TaskStatus) => void;
  onCreateTask: (input: {
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: TaskCategory;
  }) => Promise<void> | void;
}

const COLUMN_ACCENT_BAR: Record<TaskStatus, string> = {
  todo: 'bg-slate-400',
  in_progress: 'bg-amber-600',
  done: 'bg-emerald-700',
};

export function BoardColumn({
  column,
  tasks,
  isFilteredEmpty,
  draggedTaskId,
  isColumnDragOver,
  dropTargetTaskId,
  onCardDragStart,
  onCardDragEnd,
  onCardDragOver,
  onCardDrop,
  onColumnDragOver,
  onColumnDragLeave,
  onColumnDrop,
  onOpenDetail,
  onQuickMove,
  onCreateTask,
}: BoardColumnProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>('Product');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetComposer = () => {
    setTitle('');
    setPriority('medium');
    setCategory('Product');
    setError(null);
    setIsAdding(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErr = validateTaskTitle(title);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreateTask({
        title: title.trim(),
        status: column.id,
        priority,
        category,
      });
      resetComposer();
    } catch {
      setError('Could not add task. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label={`${column.title} column`}
      data-testid={`column-${column.id}`}
      onDragOver={(e) => onColumnDragOver(column.id, e)}
      onDragLeave={() => onColumnDragLeave(column.id)}
      onDrop={(e) => onColumnDrop(column.id, e)}
      className={`flex h-full min-h-[440px] flex-col rounded-xl p-3 transition-colors duration-150 ${
        isColumnDragOver
          ? 'bg-[#EFF6FF] ring-2 ring-[#2563EB]/40'
          : 'bg-[#F1F3F6]'
      }`}
    >
      {/* Column header */}
      <div className="mb-2.5 flex items-start justify-between gap-2 px-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-sm ${COLUMN_ACCENT_BAR[column.id]}`}
            />
            <h2 className="text-sm font-semibold text-slate-900">{column.title}</h2>
            <span
              data-testid={`column-count-${column.id}`}
              className="font-mono text-xs font-medium text-slate-500 tabular-nums"
            >
              {tasks.length}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{column.description}</p>
        </div>
      </div>

      {/* Cards stack */}
      <div className="flex flex-1 flex-col gap-2">
        {tasks.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300/90 px-4 py-10 text-center">
            <p className="text-xs font-medium text-slate-600">
              {isFilteredEmpty ? 'No matching tasks' : `No tasks in ${column.title}`}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {isFilteredEmpty
                ? 'Adjust filters or drag a card here.'
                : 'Drag a card here or add one below.'}
            </p>
          </div>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              isDragging={draggedTaskId === task.id}
              isDropTargetBefore={dropTargetTaskId === task.id && draggedTaskId !== task.id}
              onDragStart={onCardDragStart}
              onDragEnd={onCardDragEnd}
              onDragOverCard={onCardDragOver}
              onDropOnCard={(targetId, e) => onCardDrop(targetId, column.id, e)}
              onOpenDetail={onOpenDetail}
              onQuickMove={onQuickMove}
            />
          ))
        )}
      </div>

      {/* Inline quick-add composer */}
      <div className="mt-3 pt-1">
        {isAdding ? (
          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5"
          >
            <label htmlFor={`add-task-${column.id}`} className="sr-only">
              Task title for {column.title}
            </label>
            <input
              id={`add-task-${column.id}`}
              type="text"
              autoFocus
              maxLength={FIELD_LIMITS.taskTitleMax}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') resetComposer();
              }}
              placeholder="Write a task title..."
              className="w-full rounded-md border border-slate-200 px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
            {error && (
              <p role="alert" className="text-xs text-red-700">
                {error}
              </p>
            )}
            <div className="flex items-center gap-2">
              <select
                aria-label={`Priority for new ${column.title} task`}
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#2563EB] focus:outline-none"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} priority
                  </option>
                ))}
              </select>
              <select
                aria-label={`Area for new ${column.title} task`}
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#2563EB] focus:outline-none"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={resetComposer}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Adding...' : 'Add task'}
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add task to {column.title}</span>
          </button>
        )}
      </div>
    </section>
  );
}
