import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Plus,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { BoardTask } from '../types/board';
import { FIELD_LIMITS } from '../types/board';
import type { BoardTheme } from '../utils/theme';
import {
  type WidgetSize,
  type WidgetSnapshot,
  type WidgetVisualStyle,
  validateWidgetQuickAdd,
} from '../utils/widget';

interface AndroidWidgetCardProps {
  boardTitle: string;
  snapshot: WidgetSnapshot;
  size: WidgetSize;
  styleMode: WidgetVisualStyle;
  boardTheme: BoardTheme;
  isLightWallpaper: boolean;
  onToggleComplete: (task: BoardTask) => Promise<void> | void;
  onQuickAddTask: (title: string) => Promise<void> | void;
  onJumpToBoard: (options?: { filterBlocked?: boolean; openTaskId?: string }) => void;
}

export function AndroidWidgetCard({
  boardTitle,
  snapshot,
  size,
  styleMode,
  boardTheme,
  isLightWallpaper,
  onToggleComplete,
  onQuickAddTask,
  onJumpToBoard,
}: AndroidWidgetCardProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [compactAdding, setCompactAdding] = useState(false);

  const isGlass = styleMode === 'material_glass';
  const isLightSurface = isGlass
    ? isLightWallpaper
    : boardTheme === 'classic' || boardTheme === 'studio';

  const handleQuickAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateWidgetQuickAdd(quickTitle);
    if (err) {
      setQuickError(err);
      return;
    }
    setSubmitting(true);
    setQuickError(null);
    try {
      await onQuickAddTask(quickTitle.trim());
      setQuickTitle('');
      if (size === 'compact') setCompactAdding(false);
    } catch {
      setQuickError('Could not add task right now.');
    } finally {
      setSubmitting(false);
    }
  };

  // Pick top balanced items for Medium preview (max 3 rows)
  const mediumPreviewTasks: BoardTask[] = [
    ...snapshot.pendingItems.slice(0, 1),
    ...snapshot.todoItems.slice(0, snapshot.pendingItems.length > 0 ? 1 : 2),
    ...snapshot.doneItems.slice(0, 1),
  ].slice(0, 3);

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (snapshot.completionPercent / 100) * ringCircumference;

  const surfaceClass = isGlass
    ? isLightWallpaper
      ? 'sb-widget-glass sb-widget-glass-light'
      : 'sb-widget-glass sb-widget-glass-dark'
    : 'sb-widget-board';

  const primaryText = isLightSurface ? 'text-slate-900' : 'text-white';
  const secondaryText = isLightSurface ? 'text-slate-700' : 'text-white/90';
  const mutedText = isLightSurface ? 'text-slate-600' : isGlass ? 'text-white/75' : 'text-slate-400';
  const dividerClass = isLightSurface ? 'border-slate-900/10' : 'border-white/15';

  const statTileClasses = isGlass
    ? {
        todo: isLightWallpaper
          ? 'bg-sky-100/90 text-sky-950 border border-sky-300/60'
          : 'bg-sky-200/90 text-slate-950 border border-white/40',
        pending: isLightWallpaper
          ? 'bg-purple-100/90 text-purple-950 border border-purple-300/60'
          : 'bg-fuchsia-200/90 text-slate-950 border border-white/40',
        done: isLightWallpaper
          ? 'bg-emerald-100/90 text-emerald-950 border border-emerald-300/60'
          : 'bg-emerald-200/90 text-slate-950 border border-white/40',
      }
    : {
        todo: 'sb-widget-tile-todo',
        pending: 'sb-widget-tile-pending',
        done: 'sb-widget-tile-done',
      };

  const compactChipClasses = isGlass
    ? statTileClasses
    : {
        todo: 'sb-widget-chip-todo',
        pending: 'sb-widget-chip-pending',
        done: 'sb-widget-chip-done',
      };

  return (
    <motion.section
      layout
      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
      data-testid="android-widget-card"
      data-widget-size={size}
      data-widget-style={styleMode}
      aria-label={`SyncBoard ${size} Android widget preview`}
      className={`w-full rounded-[28px] p-4 transition-colors duration-200 ${surfaceClass}`}
    >
      {/* COMPACT 4×1 LAYOUT */}
      {size === 'compact' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onJumpToBoard()}
              className={`truncate text-sm font-bold tracking-tight cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded ${primaryText}`}
            >
              SyncBoard
            </button>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`font-mono text-xs font-semibold tabular-nums ${secondaryText}`}>
                {snapshot.completionPercent}%
              </span>
              <button
                type="button"
                onClick={() => {
                  setCompactAdding((prev) => !prev);
                  setQuickError(null);
                }}
                aria-label={compactAdding ? 'Cancel quick add' : 'Quick add task from widget'}
                aria-expanded={compactAdding}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-transform active:scale-95 cursor-pointer ${
                  isGlass
                    ? isLightWallpaper
                      ? 'sb-widget-glass-btn-light'
                      : 'sb-widget-glass-btn-dark'
                    : 'sb-widget-plus-btn'
                }`}
              >
                <Plus
                  className={`h-4 w-4 transition-transform ${compactAdding ? 'rotate-45' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onJumpToBoard()}
              className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition-transform active:scale-[0.97] cursor-pointer ${compactChipClasses.todo}`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">
                To Do
              </span>
              <span className="font-mono text-lg font-bold leading-tight tabular-nums">
                {snapshot.todoCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToBoard()}
              className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition-transform active:scale-[0.97] cursor-pointer ${compactChipClasses.pending}`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">
                Pending
              </span>
              <span className="font-mono text-lg font-bold leading-tight tabular-nums">
                {snapshot.pendingCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToBoard()}
              className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl px-2 py-1.5 transition-transform active:scale-[0.97] cursor-pointer ${compactChipClasses.done}`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">
                Done
              </span>
              <span className="font-mono text-lg font-bold leading-tight tabular-nums">
                {snapshot.doneCount}
              </span>
            </button>
          </div>

          {/* Slim completion bar */}
          <div className={`h-1.5 w-full overflow-hidden rounded-full ${isLightSurface ? 'bg-slate-900/10' : 'bg-white/12'}`}>
            <div
              role="progressbar"
              aria-valuenow={snapshot.completionPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Widget completion progress"
              style={{ width: `${snapshot.completionPercent}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                isGlass
                  ? isLightWallpaper
                    ? 'bg-slate-900'
                    : 'bg-white'
                  : 'sb-widget-progress-fill'
              }`}
            />
          </div>

          <AnimatePresence initial={false}>
            {compactAdding && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={(e) => void handleQuickAddSubmit(e)}
                className="overflow-hidden pt-1"
              >
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => {
                      setQuickTitle(e.target.value);
                      if (quickError) setQuickError(null);
                    }}
                    maxLength={FIELD_LIMITS.taskTitleMax}
                    placeholder="Add a to-do..."
                    aria-label="Quick add task title"
                    className={`min-h-[40px] min-w-0 flex-1 rounded-xl border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-400/50 ${
                      isGlass
                        ? isLightWallpaper
                          ? 'sb-widget-glass-input-light'
                          : 'sb-widget-glass-input-dark'
                        : 'sb-widget-input'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold transition-opacity disabled:opacity-50 cursor-pointer ${
                      isGlass
                        ? isLightWallpaper
                          ? 'sb-widget-glass-btn-light'
                          : 'sb-widget-glass-btn-dark'
                        : 'sb-widget-open-btn'
                    }`}
                  >
                    Add
                  </button>
                </div>
                {quickError && (
                  <p role="alert" className="mt-1.5 text-[11px] font-medium text-amber-400">
                    {quickError}
                  </p>
                )}
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* MEDIUM 4×2 LAYOUT */}
      {size === 'medium' && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className={`truncate text-sm font-bold tracking-tight ${primaryText}`}>
                SyncBoard · {boardTitle}
              </p>
              <p className={`text-[11px] ${mutedText}`}>
                {snapshot.totalCount} active · {snapshot.completionPercent}% done
              </p>
            </div>
            {snapshot.blockedCount > 0 && (
              <button
                type="button"
                onClick={() => onJumpToBoard({ filterBlocked: true })}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-300 cursor-pointer"
              >
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                {snapshot.blockedCount} blocked
              </button>
            )}
          </div>

          {/* 3 symmetrical metric tiles */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onJumpToBoard()}
              className={`rounded-2xl px-2.5 py-2 text-center transition-transform active:scale-[0.97] cursor-pointer ${statTileClasses.todo}`}
            >
              <span className="block font-mono text-2xl font-bold leading-none tabular-nums">
                {snapshot.todoCount}
              </span>
              <span className="mt-1 block text-[11px] font-semibold opacity-80">To Do</span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToBoard()}
              className={`rounded-2xl px-2.5 py-2 text-center transition-transform active:scale-[0.97] cursor-pointer ${statTileClasses.pending}`}
            >
              <span className="block font-mono text-2xl font-bold leading-none tabular-nums">
                {snapshot.pendingCount}
              </span>
              <span className="mt-1 block text-[11px] font-semibold opacity-80">Pending</span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToBoard()}
              className={`rounded-2xl px-2.5 py-2 text-center transition-transform active:scale-[0.97] cursor-pointer ${statTileClasses.done}`}
            >
              <span className="block font-mono text-2xl font-bold leading-none tabular-nums">
                {snapshot.doneCount}
              </span>
              <span className="mt-1 block text-[11px] font-semibold opacity-80">Done</span>
            </button>
          </div>

          {/* Multi-segment progress track */}
          <div className={`h-1.5 w-full overflow-hidden rounded-full ${isLightSurface ? 'bg-slate-900/10' : 'bg-white/12'}`}>
            <div
              role="progressbar"
              aria-valuenow={snapshot.completionPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Widget completion progress"
              style={{ width: `${snapshot.completionPercent}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                isGlass
                  ? isLightWallpaper
                    ? 'bg-slate-900'
                    : 'bg-white'
                  : 'sb-widget-progress-fill'
              }`}
            />
          </div>

          {/* Quick-check task preview rows */}
          <div className={`divide-y border-t ${dividerClass} ${isLightSurface ? 'divide-slate-900/10' : 'divide-white/10'}`}>
            {mediumPreviewTasks.length === 0 ? (
              <p className={`py-4 text-center text-xs ${mutedText}`}>
                No tasks yet — add your first to-do below.
              </p>
            ) : (
              mediumPreviewTasks.map((task) => (
                <WidgetTaskRow
                  key={task.id}
                  task={task}
                  isLightSurface={isLightSurface}
                  isGlass={isGlass}
                  onToggleComplete={onToggleComplete}
                  onOpenTask={(id) => onJumpToBoard({ openTaskId: id })}
                />
              ))
            )}
          </div>

          {/* Inline quick-add task bar */}
          <form onSubmit={(e) => void handleQuickAddSubmit(e)}>
            <div className="flex gap-2">
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => {
                  setQuickTitle(e.target.value);
                  if (quickError) setQuickError(null);
                }}
                maxLength={FIELD_LIMITS.taskTitleMax}
                placeholder="Add a to-do..."
                aria-label="Add a to-do from widget"
                className={`min-h-[42px] min-w-0 flex-1 rounded-xl border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-400/50 ${
                  isGlass
                    ? isLightWallpaper
                      ? 'sb-widget-glass-input-light'
                      : 'sb-widget-glass-input-dark'
                    : 'sb-widget-input'
                }`}
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Add task"
                className={`inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl transition-transform active:scale-95 disabled:opacity-50 cursor-pointer ${
                  isGlass
                    ? isLightWallpaper
                      ? 'sb-widget-glass-btn-light'
                      : 'sb-widget-glass-btn-dark'
                    : 'sb-widget-plus-btn'
                }`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {quickError && (
              <p role="alert" className="mt-1.5 text-[11px] font-medium text-amber-400">
                {quickError}
              </p>
            )}
          </form>
        </div>
      )}

      {/* LARGE 4×4 LAYOUT */}
      {size === 'large' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className={`truncate text-base font-bold tracking-tight ${primaryText}`}>
                SyncBoard · {boardTitle}
              </p>
              <p className={`text-[11px] ${mutedText}`}>
                Live agenda · tap a circle to check off
              </p>
            </div>
            {snapshot.blockedCount > 0 && (
              <button
                type="button"
                onClick={() => onJumpToBoard({ filterBlocked: true })}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-300 cursor-pointer"
              >
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                {snapshot.blockedCount}
              </button>
            )}
          </div>

          {/* Progress ring + 3 count tiles */}
          <div className="flex items-center gap-3">
            <div className="relative h-[68px] w-[68px] shrink-0">
              <svg viewBox="0 0 68 68" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle
                  cx="34"
                  cy="34"
                  r={ringRadius}
                  fill="none"
                  stroke={isLightSurface ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.14)'}
                  strokeWidth="6"
                />
                <circle
                  cx="34"
                  cy="34"
                  r={ringRadius}
                  fill="none"
                  stroke={isGlass ? (isLightWallpaper ? '#0f172a' : '#ffffff') : '#00ff9d'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`font-mono text-sm font-bold leading-none tabular-nums ${primaryText}`}>
                  {snapshot.completionPercent}%
                </span>
                <span className={`mt-0.5 text-[9px] font-medium ${mutedText}`}>Done</span>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onJumpToBoard()}
                className={`rounded-2xl px-1.5 py-2.5 text-center transition-transform active:scale-[0.97] cursor-pointer ${statTileClasses.todo}`}
              >
                <span className="block font-mono text-xl font-bold leading-none tabular-nums">
                  {snapshot.todoCount}
                </span>
                <span className="mt-1 block text-[10px] font-semibold opacity-80">To Do</span>
              </button>
              <button
                type="button"
                onClick={() => onJumpToBoard()}
                className={`rounded-2xl px-1.5 py-2.5 text-center transition-transform active:scale-[0.97] cursor-pointer ${statTileClasses.pending}`}
              >
                <span className="block font-mono text-xl font-bold leading-none tabular-nums">
                  {snapshot.pendingCount}
                </span>
                <span className="mt-1 block text-[10px] font-semibold opacity-80">Pending</span>
              </button>
              <button
                type="button"
                onClick={() => onJumpToBoard()}
                className={`rounded-2xl px-1.5 py-2.5 text-center transition-transform active:scale-[0.97] cursor-pointer ${statTileClasses.done}`}
              >
                <span className="block font-mono text-xl font-bold leading-none tabular-nums">
                  {snapshot.doneCount}
                </span>
                <span className="mt-1 block text-[10px] font-semibold opacity-80">Done</span>
              </button>
            </div>
          </div>

          {/* Grouped Agenda Sections */}
          <div className="space-y-3">
            <AgendaGroup
              label="Pending"
              accentClass={isGlass ? (isLightWallpaper ? 'text-purple-700' : 'text-fuchsia-200') : 'sb-widget-label-pending'}
              tasks={snapshot.pendingItems.slice(0, 2)}
              emptyText="No active work in progress."
              isLightSurface={isLightSurface}
              isGlass={isGlass}
              onToggleComplete={onToggleComplete}
              onOpenTask={(id) => onJumpToBoard({ openTaskId: id })}
            />
            <AgendaGroup
              label="To Do"
              accentClass={isGlass ? (isLightWallpaper ? 'text-sky-700' : 'text-sky-200') : 'sb-widget-label-todo'}
              tasks={snapshot.todoItems.slice(0, 2)}
              emptyText="Queue is clear."
              isLightSurface={isLightSurface}
              isGlass={isGlass}
              onToggleComplete={onToggleComplete}
              onOpenTask={(id) => onJumpToBoard({ openTaskId: id })}
            />
            <AgendaGroup
              label="Done"
              accentClass={isGlass ? (isLightWallpaper ? 'text-emerald-700' : 'text-emerald-200') : 'sb-widget-label-done'}
              tasks={snapshot.doneItems.slice(0, 1)}
              emptyText="Finish a task to see it here."
              isLightSurface={isLightSurface}
              isGlass={isGlass}
              onToggleComplete={onToggleComplete}
              onOpenTask={(id) => onJumpToBoard({ openTaskId: id })}
            />
          </div>

          {/* Inline quick-add + Open Board */}
          <form onSubmit={(e) => void handleQuickAddSubmit(e)} className="space-y-2 pt-1">
            <div className="flex gap-2">
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => {
                  setQuickTitle(e.target.value);
                  if (quickError) setQuickError(null);
                }}
                maxLength={FIELD_LIMITS.taskTitleMax}
                placeholder="Add a to-do..."
                aria-label="Add a to-do from widget"
                className={`min-h-[42px] min-w-0 flex-1 rounded-xl border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-400/50 ${
                  isGlass
                    ? isLightWallpaper
                      ? 'sb-widget-glass-input-light'
                      : 'sb-widget-glass-input-dark'
                    : 'sb-widget-input'
                }`}
              />
              <button
                type="button"
                onClick={() => onJumpToBoard()}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold transition-transform active:scale-95 cursor-pointer ${
                  isGlass
                    ? isLightWallpaper
                      ? 'sb-widget-glass-btn-light'
                      : 'sb-widget-glass-btn-dark'
                    : 'sb-widget-open-btn'
                }`}
              >
                Open Board
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {quickError && (
              <p role="alert" className="text-[11px] font-medium text-amber-400">
                {quickError}
              </p>
            )}
          </form>
        </div>
      )}
    </motion.section>
  );
}

function AgendaGroup({
  label,
  accentClass,
  tasks,
  emptyText,
  isLightSurface,
  isGlass,
  onToggleComplete,
  onOpenTask,
}: {
  label: string;
  accentClass: string;
  tasks: BoardTask[];
  emptyText: string;
  isLightSurface: boolean;
  isGlass: boolean;
  onToggleComplete: (task: BoardTask) => Promise<void> | void;
  onOpenTask: (id: string) => void;
}) {
  return (
    <div>
      <p className={`mb-1 text-[11px] font-bold uppercase tracking-wider ${accentClass}`}>
        {label}
      </p>
      {tasks.length === 0 ? (
        <p className={`py-1.5 text-xs ${isLightSurface ? 'text-slate-500' : 'text-slate-400'}`}>
          {emptyText}
        </p>
      ) : (
        <div
          className={`divide-y ${isLightSurface ? 'divide-slate-900/10' : 'divide-white/10'}`}
        >
          {tasks.map((task) => (
            <WidgetTaskRow
              key={task.id}
              task={task}
              isLightSurface={isLightSurface}
              isGlass={isGlass}
              onToggleComplete={onToggleComplete}
              onOpenTask={onOpenTask}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function WidgetTaskRow({
  task,
  isLightSurface,
  isGlass,
  onToggleComplete,
  onOpenTask,
}: {
  task: BoardTask;
  isLightSurface: boolean;
  isGlass: boolean;
  onToggleComplete: (task: BoardTask) => Promise<void> | void;
  onOpenTask: (id: string) => void;
}) {
  const isDone = task.status === 'done';

  return (
    <div className="flex min-h-[44px] items-center gap-1.5 py-1">
      <button
        type="button"
        onClick={() => void onToggleComplete(task)}
        aria-label={isDone ? `Reopen "${task.title}"` : `Mark "${task.title}" done`}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors ${
            isDone
              ? isGlass
                ? isLightSurface
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-emerald-200 bg-emerald-200 text-slate-950'
                : 'border-[#00ff9d] bg-[#00ff9d] text-slate-950'
              : isLightSurface
                ? 'border-slate-500/60 hover:border-slate-900'
                : 'border-white/45 hover:border-cyan-300'
          }`}
        >
          {isDone && <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onOpenTask(task.id)}
        className={`min-w-0 flex-1 truncate text-left text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded ${
          isDone
            ? isLightSurface
              ? 'text-slate-600 line-through'
              : isGlass
                ? 'text-white/75 line-through'
                : 'text-slate-400 line-through'
            : isLightSurface
              ? 'text-slate-900 hover:text-blue-700'
              : 'text-white hover:text-cyan-200'
        }`}
      >
        {task.title}
      </button>

      {task.blocked && !isDone && (
        <span
          className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold ${
            isLightSurface ? 'text-amber-700' : 'text-amber-300'
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
          Blocked
        </span>
      )}
    </div>
  );
}
