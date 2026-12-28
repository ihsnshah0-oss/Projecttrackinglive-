import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  CopyPlus,
  LayoutTemplate,
  ListChecks,
  MessageSquare,
  Plus,
  Repeat,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  BoardMember,
  BoardTask,
  ColumnDef,
  SubtaskItem,
  TaskCategory,
  TaskComment,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from '../types/board';
import {
  BOARD_COLUMNS,
  FIELD_LIMITS,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
} from '../types/board';
import {
  createSafeId,
  formatRelativeTime,
  getSubtaskProgress,
  validateTaskTitle,
} from '../utils/boardLogic';
import { RECURRENCE_OPTIONS, normalizeRecurrence } from '../utils/recurrence';
import { Avatar } from './Avatar';

interface TaskDetailDrawerProps {
  task: BoardTask | null;
  members: BoardMember[];
  columns?: ColumnDef[];
  categories?: TaskCategory[];
  comments: TaskComment[];
  commentsLoading: boolean;
  currentUserId: string | null;
  isOwner: boolean;
  isPreviewMode: boolean;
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
      blocked: boolean;
      blockedReason: string;
      archived: boolean;
      recurrence: TaskRecurrence;
      subtasks: SubtaskItem[];
    }
  ) => Promise<void> | void;
  onSaveAsTemplate?: (task: BoardTask) => Promise<void> | void;
  onDuplicate: (task: BoardTask) => Promise<void> | void;
  onCopy?: (task: BoardTask) => void;
  onToggleArchive: (task: BoardTask, archived: boolean) => Promise<void> | void;
  onDelete: (task: BoardTask) => Promise<void> | void;
  onAddComment: (task: BoardTask, text: string) => Promise<void> | void;
  onDeleteComment: (task: BoardTask, commentId: string) => Promise<void> | void;
}

export function TaskDetailDrawer({
  task,
  members,
  columns = BOARD_COLUMNS,
  categories = TASK_CATEGORIES,
  comments,
  commentsLoading,
  currentUserId,
  isOwner,
  isPreviewMode,
  canDelete,
  onClose,
  onSave,
  onSaveAsTemplate,
  onDuplicate,
  onCopy,
  onToggleArchive,
  onDelete,
  onAddComment,
  onDeleteComment,
}: TaskDetailDrawerProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(columns[0]?.id ?? 'todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>(categories[0] ?? 'Product');
  const [assigneeUid, setAssigneeUid] = useState('');
  const [assigneeName, setAssigneeName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [blocked, setBlocked] = useState(false);
  const [blockedReason, setBlockedReason] = useState('');
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [newSubtaskText, setNewSubtaskText] = useState('');
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [justCopied, setJustCopied] = useState(false);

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
    setRecurrence(normalizeRecurrence(task.recurrence));
    setBlocked(task.blocked);
    setBlockedReason(task.blockedReason);
    setSubtasks(task.subtasks ?? []);
    setNewSubtaskText('');
    setCommentText('');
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

  const subtaskStats = getSubtaskProgress(subtasks);
  const knownAssigneeUids = new Set(members.map((m) => m.uid));
  const hasLegacyAssignee = assigneeUid && !knownAssigneeUids.has(assigneeUid);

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

  const handleAddSubtask = () => {
    const text = newSubtaskText.trim().slice(0, FIELD_LIMITS.subtaskTextMax);
    if (!text || subtasks.length >= FIELD_LIMITS.maxSubtasks) return;
    setSubtasks((prev) => [...prev, { id: createSafeId('sub'), text, done: false }]);
    setNewSubtaskText('');
  };

  const handleToggleSubtask = (subId: string) => {
    setSubtasks((prev) =>
      prev.map((item) => (item.id === subId ? { ...item, done: !item.done } : item))
    );
  };

  const handleDeleteSubtask = (subId: string) => {
    setSubtasks((prev) => prev.filter((item) => item.id !== subId));
  };

  const handlePostComment = async () => {
    const trimmed = commentText.trim();
    if (!trimmed || postingComment) return;
    setPostingComment(true);
    setError(null);
    try {
      await onAddComment(task, trimmed);
      setCommentText('');
    } catch {
      setError('Could not post comment. Please try again.');
    } finally {
      setPostingComment(false);
    }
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
        blocked,
        blockedReason: blocked ? blockedReason.trim() : '',
        archived: task.archived,
        recurrence,
        subtasks,
      });
      onClose();
    } catch {
      setError('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateClick = async () => {
    setSaving(true);
    try {
      await onDuplicate(task);
      onClose();
    } catch {
      setError('Could not duplicate task.');
      setSaving(false);
    }
  };

  const handleArchiveClick = async () => {
    setSaving(true);
    try {
      await onToggleArchive(task, !task.archived);
      onClose();
    } catch {
      setError('Could not update archive status.');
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
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl border-l border-slate-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 id="task-detail-heading" className="text-base font-semibold text-slate-900">
                Task details
              </h2>
              {task.archived && (
                <span className="text-xs font-medium text-slate-500">· Archived</span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Updated {formatRelativeTime(task.updatedAt)}
              {task.updatedByName ? ` by ${task.updatedByName}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onCopy && (
              <button
                type="button"
                onClick={() => {
                  onCopy(task);
                  setJustCopied(true);
                  window.setTimeout(() => setJustCopied(false), 1600);
                }}
                title={justCopied ? 'Copied to clipboard' : 'Copy task summary (paste with V)'}
                aria-label="Copy task"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
              >
                {justCopied ? (
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
            {onSaveAsTemplate && (
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void onSaveAsTemplate({
                    ...task,
                    title: title.trim() || task.title,
                    description: description.trim(),
                    status,
                    priority,
                    category,
                    recurrence,
                    subtasks,
                  })
                }
                title="Save as reusable template"
                aria-label="Save as template"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleDuplicateClick}
              title="Duplicate task"
              aria-label="Duplicate task"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              <CopyPlus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleArchiveClick}
              title={task.archived ? 'Restore from archive' : 'Archive task'}
              aria-label={task.archived ? 'Restore from archive' : 'Archive task'}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {task.archived ? (
                <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Archive className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close task details"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-y-auto px-6 py-5 space-y-5"
        >
          {/* Title */}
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

          {/* Core metadata grid */}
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
                {columns.map((col) => (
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
                {!categories.includes(category) && (
                  <option value={category}>{category}</option>
                )}
                {categories.map((c) => (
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

            <div>
              <label htmlFor="detail-recurrence" className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <Repeat className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Repeat
              </label>
              <select
                id="detail-recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {RECURRENCE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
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
          </div>

          {/* Blocked flag & reason */}
          <div className={`rounded-lg border p-3.5 transition-colors ${blocked ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-slate-50/50'}`}>
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={blocked}
                onChange={(e) => setBlocked(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
              />
              <AlertTriangle
                className={`h-4 w-4 ${blocked ? 'text-amber-700' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              Mark task as blocked
            </label>
            {blocked && (
              <div className="mt-2.5">
                <label htmlFor="detail-blocked-reason" className="sr-only">
                  Blocker reason
                </label>
                <input
                  id="detail-blocked-reason"
                  type="text"
                  maxLength={FIELD_LIMITS.blockedReasonMax}
                  value={blockedReason}
                  onChange={(e) => setBlockedReason(e.target.value)}
                  placeholder="Short blocker reason (e.g. Waiting on API credentials)"
                  className="h-9 w-full rounded-md border border-amber-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>
            )}
          </div>

          {/* Notes */}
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
              rows={3}
              maxLength={FIELD_LIMITS.taskDescriptionMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, links, or next steps for teammates..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          {/* Subtask checklist */}
          <section aria-label="Checklist" className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <h3 className="text-xs font-semibold text-slate-800">Checklist</h3>
              </div>
              {subtaskStats.total > 0 && (
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {subtaskStats.completed}/{subtaskStats.total} done
                </span>
              )}
            </div>

            {subtasks.length > 0 && (
              <ul className="mt-2.5 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {subtasks.map((item) => (
                  <li key={item.id} className="flex items-center gap-2.5 px-3 py-2">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => handleToggleSubtask(item.id)}
                      aria-label={`Mark "${item.text}" ${item.done ? 'incomplete' : 'complete'}`}
                      className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                    />
                    <span
                      className={`flex-1 text-xs leading-snug ${
                        item.done ? 'text-slate-400 line-through' : 'text-slate-800'
                      }`}
                    >
                      {item.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubtask(item.id)}
                      aria-label={`Remove subtask "${item.text}"`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-2.5 flex items-center gap-2">
              <label htmlFor="new-subtask-input" className="sr-only">
                Add checklist item
              </label>
              <input
                id="new-subtask-input"
                type="text"
                maxLength={FIELD_LIMITS.subtaskTextMax}
                value={newSubtaskText}
                onChange={(e) => setNewSubtaskText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                disabled={subtasks.length >= FIELD_LIMITS.maxSubtasks}
                placeholder={
                  subtasks.length >= FIELD_LIMITS.maxSubtasks
                    ? 'Maximum 20 subtasks reached'
                    : 'Add checklist item...'
                }
                className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:bg-slate-50"
              />
              <button
                type="button"
                disabled={!newSubtaskText.trim() || subtasks.length >= FIELD_LIMITS.maxSubtasks}
                onClick={handleAddSubtask}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add
              </button>
            </div>
          </section>

          {/* Live comment thread */}
          <section aria-label="Comments" className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <h3 className="text-xs font-semibold text-slate-800">Comments</h3>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {comments.length}
              </span>
            </div>

            {commentsLoading ? (
              <div className="mt-3 space-y-2">
                <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : comments.length === 0 ? (
              <p className="mt-2.5 text-xs text-slate-400">
                No comments yet. Share a status update or question with your team.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {comments.map((comment) => {
                  const canDeleteComment =
                    isPreviewMode || isOwner || comment.authorUid === currentUserId;
                  return (
                    <li key={comment.id} className="flex items-start gap-2.5">
                      <Avatar
                        name={comment.authorName}
                        photoURL={comment.authorPhotoURL}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2 min-w-0">
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {comment.authorName}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                              {formatRelativeTime(comment.createdAt)}
                            </span>
                          </div>
                          {canDeleteComment && (
                            <button
                              type="button"
                              onClick={() => onDeleteComment(task, comment.id)}
                              aria-label={`Delete comment by ${comment.authorName}`}
                              className="rounded p-0.5 text-slate-400 hover:text-red-700 cursor-pointer"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                          {comment.text}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-3 flex items-start gap-2">
              <label htmlFor="new-comment-input" className="sr-only">
                Write a comment
              </label>
              <textarea
                id="new-comment-input"
                rows={2}
                maxLength={FIELD_LIMITS.commentTextMax}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handlePostComment();
                  }
                }}
                placeholder="Write a comment for teammates..."
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
              <button
                type="button"
                disabled={!commentText.trim() || postingComment}
                onClick={handlePostComment}
                aria-label="Post comment"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Post
              </button>
            </div>
          </section>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 border border-red-200"
            >
              {error}
            </p>
          )}

          {/* Footer actions */}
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
                  Delete
                </button>
              )
            ) : (
              <span className="text-xs text-slate-400">
                Archive anytime · Owner or creator deletes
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
