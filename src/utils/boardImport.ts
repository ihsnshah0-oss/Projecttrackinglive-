import {
  DATE_REGEX,
  FIELD_LIMITS,
  type BoardTask,
  type ColumnDef,
  type SubtaskItem,
  type TaskCategory,
  type TaskPriority,
  type TaskTemplate,
} from '../types/board';
import { createSafeId, isValidFirestoreId, sanitizeSubtasks } from './boardLogic';
import {
  sanitizeCategories,
  sanitizeColumns,
  sanitizeTemplates,
} from './boardStructure';
import { normalizeRecurrence } from './recurrence';

export interface ParsedBoardImport {
  format: 'json' | 'csv';
  boardTitle: string | null;
  boardDescription: string | null;
  columns: ColumnDef[] | null;
  categories: TaskCategory[] | null;
  templates: TaskTemplate[];
  tasks: BoardTask[];
  warnings: string[];
}

/**
 * RFC 4180 CSV parser supporting quoted fields, escaped quotes, embedded newlines,
 * and UTF-8 BOM stripping.
 */
export function parseCsvRows(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function unescapeCsvFormulaPrefix(value: string): string {
  if (value.startsWith("'") && value.length > 1 && /^[=+\-@\t\r]/.test(value.slice(1))) {
    return value.slice(1);
  }
  return value;
}

function parseSubtaskSummary(summary: string): SubtaskItem[] {
  const trimmed = summary.trim();
  if (!trimmed) return [];
  const parts = trimmed.split(/\s*;\s*/);
  const items: SubtaskItem[] = [];
  for (const part of parts) {
    if (items.length >= FIELD_LIMITS.maxSubtasks) break;
    const match = /^\[(x|X| )\]\s*(.+)$/.exec(part.trim());
    if (match) {
      items.push({
        id: createSafeId('sub'),
        text: match[2].trim().slice(0, FIELD_LIMITS.subtaskTextMax),
        done: match[1].toLowerCase() === 'x',
      });
    } else if (part.trim()) {
      items.push({
        id: createSafeId('sub'),
        text: part.trim().slice(0, FIELD_LIMITS.subtaskTextMax),
        done: false,
      });
    }
  }
  return items;
}

function matchStatusByName(raw: string, columns: ColumnDef[]): string {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  const byId = columns.find((c) => c.id.toLowerCase() === lower);
  if (byId) return byId.id;
  const byTitle = columns.find((c) => c.title.toLowerCase() === lower);
  if (byTitle) return byTitle.id;
  if (lower === 'in progress') return columns.find((c) => c.id === 'in_progress')?.id ?? columns[0]?.id ?? 'todo';
  if (lower === 'to do') return columns.find((c) => c.id === 'todo')?.id ?? columns[0]?.id ?? 'todo';
  if (lower === 'done') return columns.find((c) => c.isDone || c.id === 'done')?.id ?? columns[columns.length - 1]?.id ?? 'done';
  return columns[0]?.id ?? 'todo';
}

function normalizePriority(raw: string): TaskPriority {
  const lower = raw.trim().toLowerCase();
  if (lower === 'high' || lower === 'low') return lower;
  return 'medium';
}

function parseBool(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  return lower === 'yes' || lower === 'true' || lower === '1';
}

export function parseBoardImport(
  content: string,
  filename: string,
  targetBoardId: string,
  existingColumns: ColumnDef[],
  existingCategories: TaskCategory[],
  creatorUid: string,
  creatorName: string,
  nowMs: number = Date.now()
): ParsedBoardImport {
  const trimmed = content.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('The selected file is empty.');
  }

  const looksJson = filename.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[');
  const warnings: string[] = [];

  if (looksJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Could not read JSON file. Please verify it is valid JSON.');
    }

    const root = Array.isArray(parsed)
      ? { tasks: parsed }
      : (parsed as Record<string, unknown> | null);
    if (!root || typeof root !== 'object') {
      throw new Error('Unsupported JSON backup format.');
    }

    const boardMeta =
      root.board && typeof root.board === 'object'
        ? (root.board as Record<string, unknown>)
        : null;

    const importedColumns =
      boardMeta && Array.isArray(boardMeta.columns)
        ? sanitizeColumns(boardMeta.columns)
        : Array.isArray(root.columns)
          ? sanitizeColumns(root.columns)
          : null;
    const effectiveColumns = importedColumns ?? existingColumns;

    const importedCategories =
      boardMeta && Array.isArray(boardMeta.categories)
        ? sanitizeCategories(boardMeta.categories)
        : Array.isArray(root.categories)
          ? sanitizeCategories(root.categories)
          : null;
    const effectiveCategories = importedCategories ?? existingCategories;

    const rawTemplates =
      boardMeta && Array.isArray(boardMeta.templates)
        ? boardMeta.templates
        : Array.isArray(root.templates)
          ? root.templates
          : [];
    const templates = sanitizeTemplates(
      rawTemplates,
      effectiveColumns.map((c) => c.id),
      effectiveCategories
    );

    const rawTasks = Array.isArray(root.tasks) ? root.tasks : [];
    const tasks: BoardTask[] = [];
    const usedIds = new Set<string>();

    rawTasks.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const item = raw as Record<string, unknown>;
      const title = String(item.title ?? '').trim().slice(0, FIELD_LIMITS.taskTitleMax);
      if (!title) {
        warnings.push(`Skipped row ${idx + 1} because title was empty.`);
        return;
      }

      const rawId = String(item.id ?? '');
      let id = rawId && isValidFirestoreId(rawId) && !usedIds.has(rawId) ? rawId : createSafeId('tsk');
      if (usedIds.has(id)) id = createSafeId('tsk');
      usedIds.add(id);

      const status = matchStatusByName(String(item.status ?? ''), effectiveColumns);
      const rawCat = String(item.category ?? effectiveCategories[0] ?? 'Product')
        .trim()
        .slice(0, FIELD_LIMITS.categoryMaxLen);
      const category = rawCat || effectiveCategories[0] || 'Product';
      const rawDue = String(item.dueDate ?? '').trim();
      const dueDate = DATE_REGEX.test(rawDue) ? rawDue : '';
      const createdAtMs =
        typeof item.createdAt === 'string' && !Number.isNaN(Date.parse(item.createdAt))
          ? Date.parse(item.createdAt)
          : typeof item.createdAt === 'number'
            ? item.createdAt
            : nowMs;
      const updatedAtMs =
        typeof item.updatedAt === 'string' && !Number.isNaN(Date.parse(item.updatedAt))
          ? Date.parse(item.updatedAt)
          : typeof item.updatedAt === 'number'
            ? item.updatedAt
            : createdAtMs;

      tasks.push({
        id,
        boardId: targetBoardId,
        title,
        description: String(item.description ?? '').trim().slice(0, FIELD_LIMITS.taskDescriptionMax),
        status,
        priority: normalizePriority(String(item.priority ?? 'medium')),
        category,
        assigneeUid: '',
        assigneeName: String(item.assigneeName ?? '').trim().slice(0, FIELD_LIMITS.displayNameMax),
        dueDate,
        position:
          typeof item.position === 'number' && Number.isFinite(item.position)
            ? Math.max(0, Math.min(item.position, FIELD_LIMITS.positionMax))
            : (idx + 1) * 1000,
        blocked: Boolean(item.blocked),
        blockedReason: item.blocked
          ? String(item.blockedReason ?? '').trim().slice(0, FIELD_LIMITS.blockedReasonMax)
          : '',
        archived: Boolean(item.archived),
        recurrence: normalizeRecurrence(item.recurrence),
        subtasks: sanitizeSubtasks(Array.isArray(item.subtasks) ? (item.subtasks as SubtaskItem[]) : []),
        createdBy: creatorUid,
        updatedBy: creatorUid,
        updatedByName: creatorName,
        createdAt: createdAtMs,
        updatedAt: updatedAtMs,
      });
    });

    if (tasks.length === 0 && !importedColumns && templates.length === 0) {
      throw new Error('No valid tasks found in this JSON file.');
    }

    return {
      format: 'json',
      boardTitle:
        boardMeta && typeof boardMeta.title === 'string' && boardMeta.title.trim()
          ? boardMeta.title.trim().slice(0, FIELD_LIMITS.boardTitleMax)
          : null,
      boardDescription:
        boardMeta && typeof boardMeta.description === 'string'
          ? boardMeta.description.trim().slice(0, FIELD_LIMITS.boardDescriptionMax)
          : null,
      columns: importedColumns,
      categories: importedCategories,
      templates,
      tasks,
      warnings,
    };
  }

  // CSV parsing
  const rows = parseCsvRows(trimmed);
  if (rows.length < 2) {
    throw new Error('CSV file must include a header row and at least one task row.');
  }
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const colIdx = (...names: string[]) =>
    headers.findIndex((h) => names.some((n) => h === n));

  const titleIdx = colIdx('title', 'task', 'name');
  if (titleIdx === -1) {
    throw new Error('CSV file is missing a "Title" column.');
  }
  const statusIdx = colIdx('status', 'column');
  const priorityIdx = colIdx('priority');
  const categoryIdx = colIdx('area', 'category', 'label');
  const assigneeIdx = colIdx('assignee', 'owner');
  const dueIdx = colIdx('due date', 'due', 'duedate');
  const blockedIdx = colIdx('blocked');
  const blockerReasonIdx = colIdx('blocker reason', 'blocked reason');
  const archivedIdx = colIdx('archived');
  const subtasksIdx = colIdx('subtasks', 'checklist');
  const descIdx = colIdx('description', 'notes');
  const recurrenceIdx = colIdx('recurrence', 'repeat');

  const tasks: BoardTask[] = [];
  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r];
    const title = unescapeCsvFormulaPrefix(row[titleIdx] ?? '')
      .trim()
      .slice(0, FIELD_LIMITS.taskTitleMax);
    if (!title) {
      warnings.push(`Skipped CSV row ${r + 1} because title was empty.`);
      continue;
    }

    const rawStatus = statusIdx >= 0 ? row[statusIdx] ?? '' : '';
    const status = matchStatusByName(rawStatus, existingColumns);
    const rawCat =
      categoryIdx >= 0
        ? unescapeCsvFormulaPrefix(row[categoryIdx] ?? '').trim().slice(0, FIELD_LIMITS.categoryMaxLen)
        : '';
    const category = rawCat || existingCategories[0] || 'Product';
    const rawAssignee = assigneeIdx >= 0 ? unescapeCsvFormulaPrefix(row[assigneeIdx] ?? '').trim() : '';
    const assigneeName = rawAssignee.toLowerCase() === 'unassigned' ? '' : rawAssignee.slice(0, FIELD_LIMITS.displayNameMax);
    const rawDue = dueIdx >= 0 ? (row[dueIdx] ?? '').trim().slice(0, 10) : '';
    const dueDate = DATE_REGEX.test(rawDue) ? rawDue : '';
    const blocked = blockedIdx >= 0 ? parseBool(row[blockedIdx] ?? '') : false;
    const blockedReason =
      blocked && blockerReasonIdx >= 0
        ? unescapeCsvFormulaPrefix(row[blockerReasonIdx] ?? '').trim().slice(0, FIELD_LIMITS.blockedReasonMax)
        : '';
    const archived = archivedIdx >= 0 ? parseBool(row[archivedIdx] ?? '') : false;
    const subtasks = subtasksIdx >= 0 ? parseSubtaskSummary(row[subtasksIdx] ?? '') : [];
    const description =
      descIdx >= 0
        ? unescapeCsvFormulaPrefix(row[descIdx] ?? '').trim().slice(0, FIELD_LIMITS.taskDescriptionMax)
        : '';
    const recurrence =
      recurrenceIdx >= 0
        ? normalizeRecurrence((row[recurrenceIdx] ?? '').trim().toLowerCase())
        : 'none';

    tasks.push({
      id: createSafeId('tsk'),
      boardId: targetBoardId,
      title,
      description,
      status,
      priority: priorityIdx >= 0 ? normalizePriority(row[priorityIdx] ?? '') : 'medium',
      category,
      assigneeUid: '',
      assigneeName,
      dueDate,
      position: r * 1000,
      blocked,
      blockedReason,
      archived,
      recurrence,
      subtasks,
      createdBy: creatorUid,
      updatedBy: creatorUid,
      updatedByName: creatorName,
      createdAt: nowMs,
      updatedAt: nowMs,
    });
  }

  if (tasks.length === 0) {
    throw new Error('No valid task rows found in this CSV file.');
  }

  return {
    format: 'csv',
    boardTitle: null,
    boardDescription: null,
    columns: null,
    categories: null,
    templates: [],
    tasks,
    warnings,
  };
}
