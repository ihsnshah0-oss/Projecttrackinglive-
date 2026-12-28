import { FIELD_LIMITS, type BoardTask, type TaskPriority, type TaskStatus } from '../types/board';

export type WidgetSize = 'compact' | 'medium' | 'large';
export type WidgetVisualStyle = 'board' | 'material_glass';
export type WidgetWallpaper = 'obsidian' | 'aurora' | 'meadow' | 'slate';

export const WIDGET_PREFS_STORAGE_KEY = 'syncboard.widget.prefs.v1';

export interface WidgetPreferences {
  size: WidgetSize;
  style: WidgetVisualStyle;
  wallpaper: WidgetWallpaper;
}

export const DEFAULT_WIDGET_PREFERENCES: WidgetPreferences = {
  size: 'medium',
  style: 'board',
  wallpaper: 'obsidian',
};

export interface WidgetSizeOption {
  id: WidgetSize;
  label: string;
  gridLabel: string;
  description: string;
}

export const WIDGET_SIZE_OPTIONS: WidgetSizeOption[] = [
  {
    id: 'compact',
    label: 'Compact',
    gridLabel: '4×1',
    description: 'Live To Do, Pending, and Done strip with quick add.',
  },
  {
    id: 'medium',
    label: 'Medium',
    gridLabel: '4×2',
    description: 'Counts, progress bar, top tasks, and inline quick add.',
  },
  {
    id: 'large',
    label: 'Large',
    gridLabel: '4×4',
    description: 'Full agenda preview across Pending, To Do, and Done.',
  },
];

export interface WidgetWallpaperOption {
  id: WidgetWallpaper;
  label: string;
  className: string;
  swatchStyle: string;
  isDark: boolean;
}

export const WIDGET_WALLPAPERS: WidgetWallpaperOption[] = [
  {
    id: 'obsidian',
    label: 'Obsidian Grid',
    className: 'sb-wp-obsidian',
    swatchStyle:
      'radial-gradient(circle at 20% 18%, rgba(0,240,255,0.45), transparent 55%), radial-gradient(circle at 82% 80%, rgba(224,64,251,0.4), transparent 55%), #040712',
    isDark: true,
  },
  {
    id: 'aurora',
    label: 'Twilight Aurora',
    className: 'sb-wp-aurora',
    swatchStyle:
      'linear-gradient(145deg, #162244 0%, #1d4e61 48%, #473267 100%)',
    isDark: true,
  },
  {
    id: 'meadow',
    label: 'Dusk Meadow',
    className: 'sb-wp-meadow',
    swatchStyle:
      'linear-gradient(155deg, #132c2f 0%, #1e4b4f 45%, #376158 100%)',
    isDark: true,
  },
  {
    id: 'slate',
    label: 'Soft Daylight',
    className: 'sb-wp-slate',
    swatchStyle:
      'linear-gradient(145deg, #dbeafe 0%, #e0e7ff 52%, #f1f5f9 100%)',
    isDark: false,
  },
];

export interface WidgetSnapshot {
  todoCount: number;
  pendingCount: number;
  doneCount: number;
  blockedCount: number;
  totalCount: number;
  completionPercent: number;
  todoItems: BoardTask[];
  pendingItems: BoardTask[];
  doneItems: BoardTask[];
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function isValidWidgetSize(value: unknown): value is WidgetSize {
  return value === 'compact' || value === 'medium' || value === 'large';
}

export function isValidWidgetStyle(value: unknown): value is WidgetVisualStyle {
  return value === 'board' || value === 'material_glass';
}

export function isValidWidgetWallpaper(value: unknown): value is WidgetWallpaper {
  return (
    value === 'obsidian' ||
    value === 'aurora' ||
    value === 'meadow' ||
    value === 'slate'
  );
}

export function parseWidgetPreferences(raw: string | null): WidgetPreferences {
  if (!raw) return DEFAULT_WIDGET_PREFERENCES;
  try {
    const parsed = JSON.parse(raw) as Partial<WidgetPreferences>;
    return {
      size: isValidWidgetSize(parsed.size) ? parsed.size : DEFAULT_WIDGET_PREFERENCES.size,
      style: isValidWidgetStyle(parsed.style) ? parsed.style : DEFAULT_WIDGET_PREFERENCES.style,
      wallpaper: isValidWidgetWallpaper(parsed.wallpaper)
        ? parsed.wallpaper
        : DEFAULT_WIDGET_PREFERENCES.wallpaper,
    };
  } catch {
    return DEFAULT_WIDGET_PREFERENCES;
  }
}

export function readWidgetPreferences(): WidgetPreferences {
  if (typeof window === 'undefined') return DEFAULT_WIDGET_PREFERENCES;
  try {
    return parseWidgetPreferences(window.localStorage.getItem(WIDGET_PREFS_STORAGE_KEY));
  } catch {
    return DEFAULT_WIDGET_PREFERENCES;
  }
}

export function persistWidgetPreferences(prefs: WidgetPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WIDGET_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/**
 * Sorts widget tasks so the most urgent work floats to the top:
 * blocked -> high/medium/low priority -> soonest due date -> most recently updated.
 */
export function prioritizeWidgetTasks(tasks: BoardTask[]): BoardTask[] {
  return [...tasks].sort((a, b) => {
    if (a.blocked !== b.blocked) return a.blocked ? -1 : 1;

    const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    if (pDiff !== 0) return pDiff;

    const aHasDue = Boolean(a.dueDate);
    const bHasDue = Boolean(b.dueDate);
    if (aHasDue && bHasDue && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (aHasDue !== bHasDue) return aHasDue ? -1 : 1;

    return b.updatedAt - a.updatedAt;
  });
}

export function computeWidgetSnapshot(tasks: BoardTask[]): WidgetSnapshot {
  const active = tasks.filter((t) => !t.archived);
  const todoItems = prioritizeWidgetTasks(active.filter((t) => t.status === 'todo'));
  const pendingItems = prioritizeWidgetTasks(active.filter((t) => t.status === 'in_progress'));
  const doneItems = [...active.filter((t) => t.status === 'done')].sort(
    (a, b) => b.updatedAt - a.updatedAt
  );

  const todoCount = todoItems.length;
  const pendingCount = pendingItems.length;
  const doneCount = doneItems.length;
  const blockedCount = active.filter((t) => t.blocked && t.status !== 'done').length;
  const totalCount = todoCount + pendingCount + doneCount;
  const completionPercent = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

  return {
    todoCount,
    pendingCount,
    doneCount,
    blockedCount,
    totalCount,
    completionPercent,
    todoItems,
    pendingItems,
    doneItems,
  };
}

export function getNextToggleStatus(
  currentStatus: TaskStatus,
  doneColumnId: string = 'done',
  defaultColumnId: string = 'todo'
): TaskStatus {
  return currentStatus === doneColumnId ? defaultColumnId : doneColumnId;
}

export function validateWidgetQuickAdd(rawTitle: string): string | null {
  const trimmed = rawTitle.trim();
  if (!trimmed) {
    return 'Enter a task title first.';
  }
  if (trimmed.length > FIELD_LIMITS.taskTitleMax) {
    return `Keep task title under ${FIELD_LIMITS.taskTitleMax} characters.`;
  }
  return null;
}
