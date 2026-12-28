import {
  BOARD_COLUMNS,
  FIELD_LIMITS,
  TASK_CATEGORIES,
  type Board,
  type ColumnDef,
  type TaskCategory,
  type TaskPriority,
  type TaskTemplate,
} from '../types/board';
import { createSafeId, isValidFirestoreId, sanitizeSubtasks } from './boardLogic';
import { addDaysToDateKey, normalizeRecurrence } from './recurrence';

export function getBoardColumns(board?: Pick<Board, 'columns'> | null): ColumnDef[] {
  if (!board?.columns || !Array.isArray(board.columns) || board.columns.length < FIELD_LIMITS.minColumns) {
    return BOARD_COLUMNS;
  }
  return board.columns;
}

export function getBoardCategories(board?: Pick<Board, 'categories'> | null): TaskCategory[] {
  if (!board?.categories || !Array.isArray(board.categories) || board.categories.length === 0) {
    return TASK_CATEGORIES;
  }
  return board.categories;
}

export function getBoardTemplates(board?: Pick<Board, 'templates'> | null): TaskTemplate[] {
  if (!board?.templates || !Array.isArray(board.templates)) {
    return [];
  }
  return board.templates;
}

export function getDoneColumnId(columns: ColumnDef[]): string {
  const explicit = columns.find((col) => col.isDone);
  if (explicit) return explicit.id;
  const named = columns.find((col) => col.id === 'done');
  if (named) return named.id;
  return columns[columns.length - 1]?.id ?? 'done';
}

export function getDefaultColumnId(columns: ColumnDef[]): string {
  return columns[0]?.id ?? 'todo';
}

export function getInProgressColumnId(columns: ColumnDef[]): string {
  const exact = columns.find((col) => col.id === 'in_progress');
  if (exact) return exact.id;
  const doneId = getDoneColumnId(columns);
  const middle = columns.find((col, idx) => idx > 0 && col.id !== doneId);
  return middle?.id ?? columns[0]?.id ?? 'in_progress';
}

export function getColumnTitle(columns: ColumnDef[], statusId: string): string {
  const found = columns.find((col) => col.id === statusId);
  if (found) return found.title;
  if (statusId === 'todo') return 'To Do';
  if (statusId === 'in_progress') return 'In Progress';
  if (statusId === 'done') return 'Done';
  return statusId;
}

export function sanitizeColumnId(raw: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, FIELD_LIMITS.columnIdMax);
  return clean && isValidFirestoreId(clean) ? clean : createSafeId('col');
}

export function sanitizeColumns(raw: unknown): ColumnDef[] {
  if (!Array.isArray(raw)) return BOARD_COLUMNS.map((c) => ({ ...c }));
  const seen = new Set<string>();
  const out: ColumnDef[] = [];

  for (const item of raw) {
    if (out.length >= FIELD_LIMITS.maxColumns) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<ColumnDef>;
    const title = String(obj.title ?? '').trim().slice(0, FIELD_LIMITS.columnTitleMax);
    if (!title) continue;
    let id = obj.id ? sanitizeColumnId(String(obj.id)) : sanitizeColumnId(title);
    if (seen.has(id)) {
      id = createSafeId('col').slice(0, FIELD_LIMITS.columnIdMax);
    }
    seen.add(id);
    out.push({
      id,
      title,
      description: String(obj.description ?? '').trim().slice(0, FIELD_LIMITS.columnDescriptionMax),
      ...(obj.isDone ? { isDone: true } : {}),
    });
  }

  if (out.length < FIELD_LIMITS.minColumns) {
    return BOARD_COLUMNS.map((c) => ({ ...c }));
  }

  // Ensure exactly one column is designated as Done
  const doneIdx = out.findIndex((c) => c.isDone || c.id === 'done');
  const resolvedDoneIdx = doneIdx >= 0 ? doneIdx : out.length - 1;
  return out.map((c, idx) =>
    idx === resolvedDoneIdx ? { ...c, isDone: true } : { id: c.id, title: c.title, description: c.description }
  );
}

export function sanitizeCategories(raw: unknown): TaskCategory[] {
  if (!Array.isArray(raw)) return [...TASK_CATEGORIES];
  const seen = new Set<string>();
  const out: TaskCategory[] = [];
  for (const item of raw) {
    if (out.length >= FIELD_LIMITS.maxCategories) break;
    const clean = String(item ?? '').trim().slice(0, FIELD_LIMITS.categoryMaxLen);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out.length > 0 ? out : [...TASK_CATEGORIES];
}

export function sanitizeTemplates(
  raw: unknown,
  validStatuses?: string[],
  validCategories?: string[]
): TaskTemplate[] {
  if (!Array.isArray(raw)) return [];
  const out: TaskTemplate[] = [];
  const fallbackStatus = validStatuses?.[0] ?? 'todo';
  const fallbackCategory = validCategories?.[0] ?? 'Product';

  for (const item of raw) {
    if (out.length >= FIELD_LIMITS.maxTemplates) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<TaskTemplate>;
    const name = String(obj.name ?? '').trim().slice(0, FIELD_LIMITS.templateNameMax);
    const title = String(obj.title ?? name).trim().slice(0, FIELD_LIMITS.taskTitleMax);
    if (!name || !title) continue;
    const id =
      obj.id && isValidFirestoreId(String(obj.id))
        ? String(obj.id)
        : createSafeId('tpl');
    const rawPriority = String(obj.priority ?? 'medium');
    const priority: TaskPriority =
      rawPriority === 'high' || rawPriority === 'low' ? rawPriority : 'medium';
    const rawStatus = String(obj.status ?? fallbackStatus);
    const status =
      validStatuses && validStatuses.length > 0 && !validStatuses.includes(rawStatus)
        ? fallbackStatus
        : rawStatus;
    const rawCat = String(obj.category ?? fallbackCategory).trim().slice(0, FIELD_LIMITS.categoryMaxLen);
    const category = rawCat || fallbackCategory;
    const rawOffset = obj.dueOffsetDays;
    const dueOffsetDays =
      typeof rawOffset === 'number' && Number.isFinite(rawOffset)
        ? Math.max(0, Math.min(Math.round(rawOffset), 365))
        : null;

    out.push({
      id,
      name,
      title,
      description: String(obj.description ?? '').trim().slice(0, FIELD_LIMITS.taskDescriptionMax),
      status,
      priority,
      category,
      dueOffsetDays,
      recurrence: normalizeRecurrence(obj.recurrence),
      subtasks: sanitizeSubtasks(obj.subtasks),
    });
  }
  return out;
}

export function buildTaskInputFromTemplate(
  template: TaskTemplate,
  today: string,
  validStatuses: string[],
  validCategories: string[]
) {
  const status = validStatuses.includes(template.status)
    ? template.status
    : validStatuses[0] ?? 'todo';
  const category = validCategories.includes(template.category)
    ? template.category
    : validCategories[0] ?? template.category;
  const dueDate =
    template.dueOffsetDays !== null
      ? addDaysToDateKey(today, template.dueOffsetDays)
      : '';

  return {
    title: template.title,
    description: template.description,
    status,
    priority: template.priority,
    category,
    dueDate,
    recurrence: normalizeRecurrence(template.recurrence),
    subtasks: (template.subtasks ?? []).map((s) => ({
      id: createSafeId('sub'),
      text: s.text,
      done: false,
    })),
  };
}
