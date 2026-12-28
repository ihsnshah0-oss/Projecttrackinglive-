import {
  FilePlus2,
  LayoutTemplate,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  ColumnDef,
  SubtaskItem,
  TaskCategory,
  TaskPriority,
  TaskRecurrence,
  TaskTemplate,
} from '../types/board';
import { FIELD_LIMITS, TASK_PRIORITIES } from '../types/board';
import { createSafeId } from '../utils/boardLogic';
import { RECURRENCE_OPTIONS } from '../utils/recurrence';

interface TemplatesModalProps {
  open: boolean;
  templates: TaskTemplate[];
  columns: ColumnDef[];
  categories: TaskCategory[];
  canManage: boolean;
  onClose: () => void;
  onUseTemplate: (template: TaskTemplate) => Promise<void> | void;
  onSaveTemplates: (nextTemplates: TaskTemplate[]) => Promise<void> | void;
}

export function TemplatesModal({
  open,
  templates,
  columns,
  categories,
  canManage,
  onClose,
  onUseTemplate,
  onSaveTemplates,
}: TemplatesModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState(columns[0]?.id ?? 'todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState(categories[0] ?? 'Product');
  const [dueOffset, setDueOffset] = useState('');
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [subtasksText, setSubtasksText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setShowForm(false);
    setEditingId(null);
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const startCreate = () => {
    setEditingId(null);
    setName('');
    setTitle('');
    setDescription('');
    setStatus(columns[0]?.id ?? 'todo');
    setPriority('medium');
    setCategory(categories[0] ?? 'Product');
    setDueOffset('');
    setRecurrence('none');
    setSubtasksText('');
    setError(null);
    setShowForm(true);
  };

  const startEdit = (tpl: TaskTemplate) => {
    setEditingId(tpl.id);
    setName(tpl.name);
    setTitle(tpl.title);
    setDescription(tpl.description);
    setStatus(columns.some((c) => c.id === tpl.status) ? tpl.status : columns[0]?.id ?? 'todo');
    setPriority(tpl.priority);
    setCategory(categories.includes(tpl.category) ? tpl.category : categories[0] ?? 'Product');
    setDueOffset(tpl.dueOffsetDays === null ? '' : String(tpl.dueOffsetDays));
    setRecurrence(tpl.recurrence);
    setSubtasksText((tpl.subtasks ?? []).map((s) => s.text).join('\n'));
    setError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanTitle = (title.trim() || cleanName).slice(0, FIELD_LIMITS.taskTitleMax);
    if (!cleanName) {
      setError('Template name is required.');
      return;
    }

    const subtasks: SubtaskItem[] = subtasksText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.maxSubtasks)
      .map((text) => ({
        id: createSafeId('sub'),
        text: text.slice(0, FIELD_LIMITS.subtaskTextMax),
        done: false,
      }));

    const parsedOffset =
      dueOffset.trim() === ''
        ? null
        : Math.max(0, Math.min(365, Number.parseInt(dueOffset, 10) || 0));

    const nextItem: TaskTemplate = {
      id: editingId ?? createSafeId('tpl'),
      name: cleanName.slice(0, FIELD_LIMITS.templateNameMax),
      title: cleanTitle,
      description: description.trim().slice(0, FIELD_LIMITS.taskDescriptionMax),
      status,
      priority,
      category,
      dueOffsetDays: parsedOffset,
      recurrence,
      subtasks,
    };

    const nextList = editingId
      ? templates.map((t) => (t.id === editingId ? nextItem : t))
      : [...templates, nextItem].slice(0, FIELD_LIMITS.maxTemplates);

    setSaving(true);
    setError(null);
    try {
      await onSaveTemplates(nextList);
      setShowForm(false);
      setEditingId(null);
    } catch {
      setError('Could not save template. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      await onSaveTemplates(templates.filter((t) => t.id !== id));
    } catch {
      setError('Could not delete template.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="templates-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <LayoutTemplate className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
            <div>
              <h2 id="templates-modal-title" className="text-base font-semibold text-slate-900">
                Task templates
              </h2>
              <p className="text-xs text-slate-500">
                Create repeatable checklists and add tasks in one click.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close templates modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {showForm ? (
            <form onSubmit={handleSubmit} className="space-y-3">
              <p className="text-xs font-semibold text-slate-800">
                {editingId ? 'Edit template' : 'New template'}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tpl-name" className="block text-xs font-medium text-slate-700">
                    Template name
                  </label>
                  <input
                    id="tpl-name"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.templateNameMax}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Bug triage"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-title" className="block text-xs font-medium text-slate-700">
                    Task title
                  </label>
                  <input
                    id="tpl-title"
                    type="text"
                    maxLength={FIELD_LIMITS.taskTitleMax}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Defaults to template name"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tpl-desc" className="block text-xs font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  id="tpl-desc"
                  rows={2}
                  maxLength={FIELD_LIMITS.taskDescriptionMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="tpl-status" className="block text-xs font-medium text-slate-700">
                    Column
                  </label>
                  <select
                    id="tpl-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                  >
                    {columns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tpl-priority" className="block text-xs font-medium text-slate-700">
                    Priority
                  </label>
                  <select
                    id="tpl-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="tpl-category" className="block text-xs font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    id="tpl-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tpl-due" className="block text-xs font-medium text-slate-700">
                    Due in (days from today)
                  </label>
                  <input
                    id="tpl-due"
                    type="number"
                    min={0}
                    max={365}
                    value={dueOffset}
                    onChange={(e) => setDueOffset(e.target.value)}
                    placeholder="None"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-recur" className="block text-xs font-medium text-slate-700">
                    Repeat
                  </label>
                  <select
                    id="tpl-recur"
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                  >
                    {RECURRENCE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="tpl-subtasks" className="block text-xs font-medium text-slate-700">
                  Subtasks (one per line)
                </label>
                <textarea
                  id="tpl-subtasks"
                  rows={3}
                  value={subtasksText}
                  onChange={(e) => setSubtasksText(e.target.value)}
                  placeholder={'Reproduce issue\nWrite test\nVerify fix'}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                  }}
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save template'}
                </button>
              </div>
            </form>
          ) : (
            <>
              {templates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center">
                  <FilePlus2 className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-slate-800">No saved templates yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Save a task as a template from any task drawer, or create one here.
                  </p>
                  {canManage && (
                    <button
                      type="button"
                      onClick={startCreate}
                      className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Create first template
                    </button>
                  )}
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {templates.map((tpl) => (
                    <li
                      key={tpl.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {tpl.name}
                          </p>
                          {tpl.recurrence !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB]">
                              <Repeat className="h-3 w-3" aria-hidden="true" />
                              {tpl.recurrence}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {tpl.category} · {tpl.priority} priority
                          {tpl.dueOffsetDays !== null ? ` · Due +${tpl.dueOffsetDays}d` : ''}
                          {tpl.subtasks.length > 0 ? ` · ${tpl.subtasks.length} subtasks` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await onUseTemplate(tpl);
                            onClose();
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          Use
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(tpl)}
                              aria-label={`Edit template "${tpl.name}"`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(tpl.id)}
                              aria-label={`Delete template "${tpl.name}"`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </p>
              )}
            </>
          )}
        </div>

        {!showForm && canManage && templates.length > 0 && templates.length < FIELD_LIMITS.maxTemplates && (
          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3">
            <span className="text-xs text-slate-500">
              {templates.length} of {FIELD_LIMITS.maxTemplates} saved
            </span>
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New template
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
