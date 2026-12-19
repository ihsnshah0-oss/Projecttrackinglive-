import type { Board, BoardTask } from '../types/board';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  getBoardProgress,
  getSubtaskProgress,
} from './boardLogic';

export type ExportFormat = 'json' | 'csv';

const STATUS_ORDER: Record<BoardTask['status'], number> = {
  todo: 0,
  in_progress: 1,
  done: 2,
};

function sortTasksForExport(tasks: BoardTask[]): BoardTask[] {
  return [...tasks].sort((a, b) => {
    if (Boolean(a.archived) !== Boolean(b.archived)) {
      return a.archived ? 1 : -1;
    }
    const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    if (a.position !== b.position) return a.position - b.position;
    return a.createdAt - b.createdAt;
  });
}

export function buildExportFilename(
  boardTitle: string,
  format: ExportFormat,
  dateIso: string = new Date().toISOString()
): string {
  const slug = boardTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const datePart = /^\d{4}-\d{2}-\d{2}/.test(dateIso)
    ? dateIso.slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  return `${slug || 'relayboard'}-${datePart}.${format}`;
}

/**
 * Escapes a single CSV field and neutralizes spreadsheet formula injection
 * when a text cell begins with =, +, -, @, tab, or carriage return.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (
    typeof value === 'string' &&
    text.length > 0 &&
    /^[=+\-@\t\r]/.test(text)
  ) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildBoardJsonBackup(
  board: Board,
  tasks: BoardTask[],
  exportedAtIso: string = new Date().toISOString()
): string {
  const ordered = sortTasksForExport(tasks);
  const progress = getBoardProgress(ordered);

  const payload = {
    schemaVersion: 1,
    exportedAt: exportedAtIso,
    board: {
      id: board.id,
      title: board.title,
      description: board.description,
      wipLimit: board.wipLimit ?? 0,
      linkAccess: board.linkAccess,
    },
    summary: {
      activeCount: progress.total,
      archivedCount: progress.archived,
      totalCount: ordered.length,
      doneCount: progress.done,
      blockedCount: progress.blocked,
    },
    tasks: ordered.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      category: task.category,
      assigneeName: task.assigneeName,
      dueDate: task.dueDate,
      blocked: Boolean(task.blocked),
      blockedReason: task.blockedReason ?? '',
      archived: Boolean(task.archived),
      position: task.position,
      subtasks: (task.subtasks ?? []).map((s) => ({
        id: s.id,
        text: s.text,
        done: Boolean(s.done),
      })),
      createdAt: new Date(task.createdAt).toISOString(),
      updatedAt: new Date(task.updatedAt).toISOString(),
    })),
  };

  return JSON.stringify(payload, null, 2);
}

const CSV_HEADERS = [
  'ID',
  'Title',
  'Status',
  'Priority',
  'Area',
  'Assignee',
  'Due Date',
  'Blocked',
  'Blocker Reason',
  'Archived',
  'Subtasks Done',
  'Subtasks Total',
  'Subtasks',
  'Description',
  'Updated At',
];

export function buildBoardCsvBackup(tasks: BoardTask[]): string {
  const ordered = sortTasksForExport(tasks);
  const rows: string[] = [CSV_HEADERS.map(escapeCsvCell).join(',')];

  for (const task of ordered) {
    const subtasks = task.subtasks ?? [];
    const subProgress = getSubtaskProgress(subtasks);
    const subtaskSummary = subtasks
      .map((s) => `[${s.done ? 'x' : ' '}] ${s.text}`)
      .join('; ');

    const row = [
      task.id,
      task.title,
      STATUS_LABELS[task.status],
      PRIORITY_LABELS[task.priority],
      task.category,
      task.assigneeName || 'Unassigned',
      task.dueDate || '',
      task.blocked ? 'Yes' : 'No',
      task.blocked ? task.blockedReason || '' : '',
      task.archived ? 'Yes' : 'No',
      subProgress.completed,
      subProgress.total,
      subtaskSummary,
      task.description || '',
      new Date(task.updatedAt).toISOString(),
    ];

    rows.push(row.map(escapeCsvCell).join(','));
  }

  // Prepend UTF-8 BOM for clean Excel import of Unicode characters
  return `\uFEFF${rows.join('\r\n')}`;
}

export function triggerBoardExport(
  board: Board,
  tasks: BoardTask[],
  format: ExportFormat
): string {
  const nowIso = new Date().toISOString();
  const filename = buildExportFilename(board.title, format, nowIso);
  const content =
    format === 'json'
      ? buildBoardJsonBackup(board, tasks, nowIso)
      : buildBoardCsvBackup(tasks);
  const mimeType =
    format === 'json'
      ? 'application/json;charset=utf-8'
      : 'text/csv;charset=utf-8';

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}
