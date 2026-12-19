export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskCategory = 'Product' | 'Design' | 'Engineering' | 'QA' | 'Ops';
export type LinkAccess = 'open' | 'restricted';
export type MemberRole = 'owner' | 'member';
export type QuickFilterMode = 'all' | 'mine' | 'high' | 'due_soon';
export type ActivityAction = 'created' | 'moved' | 'updated' | 'deleted' | 'joined';

export interface ColumnDef {
  id: TaskStatus;
  title: string;
  description: string;
}

export const BOARD_COLUMNS: ColumnDef[] = [
  { id: 'todo', title: 'To Do', description: 'Queued and ready to start' },
  { id: 'in_progress', title: 'In Progress', description: 'Actively being worked on' },
  { id: 'done', title: 'Done', description: 'Finished and ready to ship' },
];

export const TASK_CATEGORIES: TaskCategory[] = [
  'Product',
  'Design',
  'Engineering',
  'QA',
  'Ops',
];

export const TASK_PRIORITIES: { id: TaskPriority; label: string }[] = [
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

// Blueprint validation constants synced with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  idMax: 128,
  boardTitleMin: 1,
  boardTitleMax: 80,
  boardDescriptionMax: 240,
  taskTitleMin: 1,
  taskTitleMax: 140,
  taskDescriptionMax: 1200,
  displayNameMax: 80,
  photoUrlMax: 500,
  detailMax: 160,
  positionMax: 10000000,
} as const;

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const DATE_REGEX = /^$|^\d{4}-\d{2}-\d{2}$/;

export interface Board {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  linkAccess: LinkAccess;
  createdAt: number; // ms epoch for UI rendering
  updatedAt: number;
}

export interface BoardMember {
  uid: string;
  displayName: string;
  photoURL: string;
  role: MemberRole;
  joinedAt: number;
}

export interface BoardRef {
  boardId: string;
  title: string;
  role: MemberRole;
  joinedAt: number;
}

export interface BoardTask {
  id: string;
  boardId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  assigneeUid: string;
  assigneeName: string;
  dueDate: string; // '' or YYYY-MM-DD
  position: number;
  createdBy: string;
  updatedBy: string;
  updatedByName: string;
  createdAt: number;
  updatedAt: number;
}

export interface BoardActivity {
  id: string;
  boardId: string;
  taskId: string;
  taskTitle: string;
  actorUid: string;
  actorName: string;
  action: ActivityAction;
  detail: string;
  createdAt: number;
}

export interface TaskFilterState {
  search: string;
  quickFilter: QuickFilterMode;
  category: TaskCategory | 'all';
  assignee: string; // 'all' | 'unassigned' | assigneeName or uid
}

export interface TaskDraft {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  assigneeUid: string;
  assigneeName: string;
  dueDate: string;
}
