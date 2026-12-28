import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  FileJson,
  FileSpreadsheet,
  Globe,
  LayoutTemplate,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Board, ColumnDef, LinkAccess, TaskCategory } from '../types/board';
import { FIELD_LIMITS } from '../types/board';
import type { ExportFormat } from '../utils/boardExport';
import { validateBoardTitle } from '../utils/boardLogic';
import {
  getBoardCategories,
  getBoardColumns,
  sanitizeCategories,
  sanitizeColumnId,
  sanitizeColumns,
} from '../utils/boardStructure';
import { BOARD_THEMES, type BoardTheme } from '../utils/theme';
import { PWAInstallButton } from './PWAInstallButton';

interface BoardSettingsDrawerProps {
  open: boolean;
  board: Board;
  isOwner: boolean;
  isPreviewMode: boolean;
  onClose: () => void;
  onSaveSettings: (updates: {
    title: string;
    description: string;
    wipLimit: number;
    linkAccess: LinkAccess;
    columns?: ColumnDef[];
    categories?: TaskCategory[];
  }) => Promise<void> | void;
  onDeleteBoard: () => Promise<void> | void;
  onClearAllTasks?: () => Promise<void> | void;
  onResetDemoBoard?: () => void;
  totalTaskCount?: number;
  isDemoMode?: boolean;
  onExportBoard: (format: ExportFormat) => void;
  onOpenImport?: () => void;
  onOpenTemplates?: () => void;
  theme: BoardTheme;
  onChangeTheme: (theme: BoardTheme) => void;
}

export function BoardSettingsDrawer({
  open,
  board,
  isOwner,
  isPreviewMode,
  onClose,
  onSaveSettings,
  onDeleteBoard,
  onClearAllTasks,
  onResetDemoBoard,
  totalTaskCount = 0,
  isDemoMode = false,
  onExportBoard,
  onOpenImport,
  onOpenTemplates,
  theme,
  onChangeTheme,
}: BoardSettingsDrawerProps) {
  const [title, setTitle] = useState(board.title);
  const [description, setDescription] = useState(board.description);
  const [wipLimit, setWipLimit] = useState(String(board.wipLimit ?? 0));
  const [linkAccess, setLinkAccess] = useState<LinkAccess>(board.linkAccess);
  const [columns, setColumns] = useState<ColumnDef[]>(() => getBoardColumns(board));
  const [categories, setCategories] = useState<TaskCategory[]>(() => getBoardCategories(board));
  const [newColTitle, setNewColTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingClearAll, setConfirmingClearAll] = useState(false);

  const canEdit = isOwner || isPreviewMode;

  useEffect(() => {
    if (!open) return;
    setTitle(board.title);
    setDescription(board.description);
    setWipLimit(String(board.wipLimit ?? 0));
    setLinkAccess(board.linkAccess);
    setColumns(getBoardColumns(board).map((c) => ({ ...c })));
    setCategories([...getBoardCategories(board)]);
    setNewColTitle('');
    setNewCategory('');
    setError(null);
    setConfirmingDelete(false);
    setConfirmingClearAll(false);
  }, [open, board]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleAddColumn = () => {
    const cleanTitle = newColTitle.trim().slice(0, FIELD_LIMITS.columnTitleMax);
    if (!cleanTitle || columns.length >= FIELD_LIMITS.maxColumns) return;
    let id = sanitizeColumnId(cleanTitle);
    if (columns.some((c) => c.id === id)) {
      id = `${id}_${columns.length + 1}`.slice(0, FIELD_LIMITS.columnIdMax);
    }
    setColumns((prev) => [...prev, { id, title: cleanTitle, description: '' }]);
    setNewColTitle('');
  };

  const handleMoveColumn = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= columns.length) return;
    setColumns((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleMarkDoneColumn = (targetId: string) => {
    setColumns((prev) =>
      prev.map((c) =>
        c.id === targetId
          ? { ...c, isDone: true }
          : { id: c.id, title: c.title, description: c.description }
      )
    );
  };

  const handleDeleteColumn = (targetId: string) => {
    if (columns.length <= FIELD_LIMITS.minColumns) return;
    setColumns((prev) => {
      const next = prev.filter((c) => c.id !== targetId);
      if (!next.some((c) => c.isDone)) {
        next[next.length - 1] = { ...next[next.length - 1], isDone: true };
      }
      return next;
    });
  };

  const handleAddCategory = () => {
    const clean = newCategory.trim().slice(0, FIELD_LIMITS.categoryMaxLen);
    if (!clean || categories.length >= FIELD_LIMITS.maxCategories) return;
    if (categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setNewCategory('');
      return;
    }
    setCategories((prev) => [...prev, clean]);
    setNewCategory('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const titleErr = validateBoardTitle(title);
    if (titleErr) {
      setError(titleErr);
      return;
    }
    const parsedWip = Math.max(
      0,
      Math.min(Number.parseInt(wipLimit || '0', 10) || 0, FIELD_LIMITS.wipLimitMax)
    );
    setSaving(true);
    setError(null);
    try {
      await onSaveSettings({
        title: title.trim(),
        description: description.trim(),
        wipLimit: parsedWip,
        linkAccess,
        columns: sanitizeColumns(columns),
        categories: sanitizeCategories(categories),
      });
      onClose();
    } catch {
      setError('Could not update board settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError(null);
    try {
      await onDeleteBoard();
      onClose();
    } catch {
      setError('Could not delete board. Please try again.');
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
        aria-labelledby="board-settings-heading"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="board-settings-heading" className="text-base font-semibold text-slate-900">
              Board settings
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {canEdit
                ? 'Manage board details, WIP limits, and sharing rules.'
                : 'Only the board owner can change these settings.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close board settings"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto px-6 py-5 space-y-5">
          {/* Switchable visual theme selector */}
          <div>
            <div className="flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <p className="text-xs font-medium text-slate-700">Appearance theme</p>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Switch immediately between glowing neon, minimal light, vibrant 3D studio, and dark spatial glass.
            </p>
            <div
              role="radiogroup"
              aria-label="Board appearance theme"
              className="mt-2.5 grid grid-cols-1 gap-2"
            >
              {BOARD_THEMES.map((option) => {
                const selected = theme === option.id;
                const isNeonSwatch = option.id === 'neon';
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChangeTheme(option.id)}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[#2563EB] bg-blue-50/40 ring-1 ring-[#2563EB]/25'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {/* Mini 3-column preview swatch */}
                    <span
                      aria-hidden="true"
                      style={{
                        backgroundColor: option.swatchBg,
                        boxShadow: isNeonSwatch
                          ? '0 0 12px rgba(0, 240, 255, 0.35), inset 0 0 8px rgba(224, 64, 251, 0.18)'
                          : undefined,
                      }}
                      className={`flex h-11 w-16 shrink-0 items-center justify-center gap-1 rounded-lg border p-1.5 shadow-inner ${
                        isNeonSwatch ? 'border-cyan-400/50' : 'border-slate-300/60'
                      }`}
                    >
                      {option.swatchAccents.map((accent, idx) => (
                        <span
                          key={idx}
                          style={{
                            backgroundColor: option.swatchCard,
                            boxShadow: isNeonSwatch ? `0 0 6px ${accent}99` : undefined,
                          }}
                          className="flex h-full flex-1 flex-col overflow-hidden rounded-[3px] shadow-xs"
                        >
                          <span
                            style={{ backgroundColor: accent }}
                            className="h-1 w-full shrink-0"
                          />
                        </span>
                      ))}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900">{option.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                        {option.description}
                      </p>
                    </div>

                    {selected && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <label htmlFor="settings-board-title" className="block text-xs font-medium text-slate-700">
              Board name
            </label>
            <input
              id="settings-board-title"
              type="text"
              disabled={!canEdit}
              maxLength={FIELD_LIMITS.boardTitleMax}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="settings-board-desc" className="block text-xs font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="settings-board-desc"
              rows={3}
              disabled={!canEdit}
              maxLength={FIELD_LIMITS.boardDescriptionMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what this board tracks..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="settings-wip-limit" className="block text-xs font-medium text-slate-700">
              In Progress WIP limit
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              Show a subtle warning when active work exceeds this count. Use 0 to disable.
            </p>
            <input
              id="settings-wip-limit"
              type="number"
              min={0}
              max={FIELD_LIMITS.wipLimitMax}
              disabled={!canEdit}
              value={wipLimit}
              onChange={(e) => setWipLimit(e.target.value)}
              className="mt-2 h-10 w-28 rounded-lg border border-slate-200 px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-700">Link access</p>
            <div className="mt-2 space-y-2">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setLinkAccess('open')}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer disabled:cursor-default ${
                  linkAccess === 'open'
                    ? 'border-[#2563EB] bg-blue-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Globe className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-medium text-slate-900">
                    Anyone with link can update
                  </span>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Signed-in teammates with the link can join and move tasks.
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setLinkAccess('restricted')}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer disabled:cursor-default ${
                  linkAccess === 'restricted'
                    ? 'border-[#2563EB] bg-blue-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-medium text-slate-900">
                    Existing members only
                  </span>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Prevents new teammates from joining via link.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Custom columns editor */}
          {canEdit && (
            <div className="border-t border-slate-200 pt-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-700">Board columns</p>
                <span className="font-mono text-[11px] text-slate-400">
                  {columns.length}/{FIELD_LIMITS.maxColumns}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Rename, reorder, add, or remove columns. Checkmark marks the Done column.
              </p>
              <ul className="space-y-2">
                {columns.map((col, idx) => (
                  <li key={col.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.columnTitleMax}
                        value={col.title}
                        aria-label={`Column ${idx + 1} title`}
                        onChange={(e) =>
                          setColumns((prev) =>
                            prev.map((c) => (c.id === col.id ? { ...c, title: e.target.value } : c))
                          )
                        }
                        className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => handleMarkDoneColumn(col.id)}
                        title={col.isDone ? 'Done column' : 'Set as Done column'}
                        aria-label={`Mark "${col.title}" as Done column`}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-md cursor-pointer ${
                          col.isDone
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveColumn(idx, -1)}
                        aria-label={`Move "${col.title}" left`}
                        className="inline-flex h-8 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === columns.length - 1}
                        onClick={() => handleMoveColumn(idx, 1)}
                        aria-label={`Move "${col.title}" right`}
                        className="inline-flex h-8 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={columns.length <= FIELD_LIMITS.minColumns}
                        onClick={() => handleDeleteColumn(col.id)}
                        aria-label={`Delete column "${col.title}"`}
                        title={columns.length <= FIELD_LIMITS.minColumns ? 'Minimum 2 columns required' : 'Delete column (tasks move to first column)'}
                        className="inline-flex h-8 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {columns.length < FIELD_LIMITS.maxColumns && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.columnTitleMax}
                    value={newColTitle}
                    onChange={(e) => setNewColTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddColumn();
                      }
                    }}
                    placeholder="New column name (e.g. Review)"
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={!newColTitle.trim()}
                    onClick={handleAddColumn}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Editable categories editor */}
          {canEdit && (
            <div className="border-t border-slate-200 pt-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-700">Categories / areas</p>
                <span className="font-mono text-[11px] text-slate-400">
                  {categories.length}/{FIELD_LIMITS.maxCategories}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat, idx) => (
                  <span
                    key={`${cat}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    <span>{cat}</span>
                    {categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCategories((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove category "${cat}"`}
                        className="rounded text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {categories.length < FIELD_LIMITS.maxCategories && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.categoryMaxLen}
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    placeholder="Add category (e.g. Marketing)"
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={!newCategory.trim()}
                    onClick={handleAddCategory}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Templates shortcut */}
          {onOpenTemplates && (
            <div className="border-t border-slate-200 pt-5">
              <p className="text-xs font-medium text-slate-700">Task templates</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {(board.templates?.length ?? 0) === 0
                  ? 'Save reusable checklists to create tasks in one click.'
                  : `${board.templates?.length} saved template${(board.templates?.length ?? 0) === 1 ? '' : 's'} on this board.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTemplates();
                }}
                className="mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <LayoutTemplate className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                Manage templates
              </button>
            </div>
          )}

          {/* Backup, import & export */}
          <div className="border-t border-slate-200 pt-5">
            <p className="text-xs font-medium text-slate-700">Backup, import &amp; export</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Download or restore tasks, columns, categories, and templates as JSON or CSV.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {onOpenImport && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenImport();
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                  Import backup
                </button>
              )}
              <button
                type="button"
                onClick={() => onExportBoard('json')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <FileJson className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => onExportBoard('csv')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Mobile PWA install option */}
          <div className="border-t border-slate-200 pt-5">
            <p className="text-xs font-medium text-slate-700">Install on mobile</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Add SyncBoard to your Android or iPhone home screen for standalone access and offline app shell caching.
            </p>
            <div className="mt-3">
              <PWAInstallButton variant="compact" />
            </div>
          </div>

          {(canEdit || (!isPreviewMode && isOwner)) && (onClearAllTasks || (isDemoMode && onResetDemoBoard) || (!isPreviewMode && isOwner)) && (
            <div className="border-t border-slate-200 pt-5 space-y-4">
              <p className="text-xs font-semibold text-red-700">Danger zone</p>

              {canEdit && onClearAllTasks && (
                <div>
                  <p className="text-xs text-slate-500">
                    Clear all active and archived tasks from this board (can be undone with Ctrl+Z).
                  </p>
                  {confirmingClearAll ? (
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          setConfirmingClearAll(false);
                          await onClearAllTasks();
                          onClose();
                        }}
                        className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                      >
                        Confirm clear all tasks
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingClearAll(false)}
                        className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={totalTaskCount === 0}
                      onClick={() => setConfirmingClearAll(true)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Clear all tasks ({totalTaskCount})
                    </button>
                  )}
                </div>
              )}

              {isDemoMode && onResetDemoBoard && (
                <div>
                  <p className="text-xs text-slate-500">
                    Restore the original sample tasks on the demo board.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemoBoard();
                      onClose();
                    }}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset demo board
                  </button>
                </div>
              )}

              {!isPreviewMode && isOwner && (
                <div>
                  <p className="text-xs text-slate-500">
                    Deleting this board removes it from your workspace permanently.
                  </p>
                  {confirmingDelete ? (
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleDelete}
                        className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                      >
                        Confirm delete board
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(false)}
                        className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete board
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="mt-auto flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {canEdit ? 'Cancel' : 'Close'}
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save settings'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
