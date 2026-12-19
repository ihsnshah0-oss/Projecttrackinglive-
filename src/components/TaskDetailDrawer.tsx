import { Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  BoardMember,
  BoardTask,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../types/board';
import {
  BOARD_COLUMNS,
  FIELD_LIMITS,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
} from '../types/board';
import { formatRelativeTime, validateTaskTitle } from '../utils/boardLogic';

interface TaskDetailDrawerProps {
  task: BoardTask | null;
  members: BoardMember[];
  canDelete: boolean;
  onClose: () => void;
  onSave: (
    task: BoardTask,
    updates: {
      title: string;
      description: string;
      status: TaskStatus;
      priority: TaskPriority;
      category: TaskCategory;
      assigneeUid: string;
      assigneeName: string;
      dueDate: string;
    }
  ) => Promise<void> | void;
  onDelete: (task: BoardTask) => Promise<void> | void;
}

export function TaskDetailDrawer({
  task,
  members,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: TaskDetailDrawerProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>('Product');
  const [assigneeUid, setAssigneeUid] = useState('');
  const [assigneeName, setAssigneeName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setCategory(task.category);
    setAssigneeUid(task.assigneeUid);
    setAssigneeName(task.assigneeName);
    setDueDate(task.dueDate);
    setError(null);
    setConfirmingDelete(false);
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const handleAssigneeChange = (selectedUid: string) => {
    if (!selectedUid) {
      setAssigneeUid('');
      setAssigneeName('');
      return;
    }
    const found = members.find((m) => m.uid === selectedUid);
    setAssigneeUid(selectedUid);
    setAssigneeName(found ? found.displayName : '');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateTaskTitle(title);
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(task, {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        category,
        assigneeUid,
        assigneeName,
        dueDate,
      });
      onClose();
    } catch {
      setError('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    setSaving(true);
    try {
      await onDelete(task);
      onClose();
    } catch {
      setError('Could not delete task.');
      setSaving(false);
    }
  };

  const knownAssigneeUids = new Set(members.map((m) => m.uid));
  const hasLegacyAssignee = assigneeUid && !knownAssigneeUids.has(assigneeUid);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/30 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-detail-heading"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl border-l border-slate-200"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 id="task-detail-heading" className="text-base font-semibold text-slate-900">
              Task details
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Updated {formatRelativeTime(task.updatedAt)}
              {task.updatedByName ? ` by ${task.updatedByName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <label htmlFor="detail-title" className="block text-xs font-medium text-slate-700">
              Title
            </label>
            <input
              id="detail-title"
              type="text"
              maxLength={FIELD_LIMITS.taskTitleMax}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="detail-status" className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                id="detail-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {BOARD_COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="detail-priority" className="block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                id="detail-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="detail-category" className="block text-xs font-medium text-slate-700">
                Area
              </label>
              <select
                id="detail-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="detail-due" className="block text-xs font-medium text-slate-700">
                Due date
              </label>
              <input
                id="detail-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="detail-assignee" className="block text-xs font-medium text-slate-700">
              Assignee
            </label>
            <select
              id="detail-assignee"
              value={assigneeUid}
              onChange={(e) => handleAssigneeChange(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.uid} value={member.uid}>
                  {member.displayName}
                </option>
              ))}
              {hasLegacyAssignee && (
                <option value={assigneeUid}>{assigneeName || 'Former member'}</option>
              )}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="detail-desc" className="block text-xs font-medium text-slate-700">
                Notes
              </label>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {description.length}/{FIELD_LIMITS.taskDescriptionMax}
              </span>
            </div>
            <textarea
              id="detail-desc"
              rows={5}
              maxLength={FIELD_LIMITS.taskDescriptionMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, links, or next steps for teammates..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 border border-red-200">
              {error}
            </p>
          )}

          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            {canDelete ? (
              confirmingDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleConfirmDelete}
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete task
                </button>
              )
            ) : (
              <span className="text-xs text-slate-400">
                Only the owner or creator can delete
              </span>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
