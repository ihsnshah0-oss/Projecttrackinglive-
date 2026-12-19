import type { Board, BoardActivity, BoardMember, BoardTask } from '../types/board';

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DEMO_BOARD_ID = 'spring-release-board';

export function createDemoBoard(ownerId = 'demo_owner'): Board {
  const now = Date.now();
  return {
    id: DEMO_BOARD_ID,
    title: 'Spring Release Board',
    description: 'Shared team board for launch readiness, QA checks, and design sign-off.',
    ownerId,
    linkAccess: 'open',
    createdAt: now - 1000 * 60 * 60 * 24 * 6,
    updatedAt: now - 1000 * 60 * 15,
  };
}

export function createDemoMembers(ownerId = 'demo_owner', ownerName = 'Hannah Lin'): BoardMember[] {
  const now = Date.now();
  return [
    {
      uid: ownerId,
      displayName: ownerName,
      photoURL: '',
      role: 'owner',
      joinedAt: now - 1000 * 60 * 60 * 24 * 6,
    },
    {
      uid: 'demo_omar',
      displayName: 'Omar Farooq',
      photoURL: '',
      role: 'member',
      joinedAt: now - 1000 * 60 * 60 * 24 * 5,
    },
    {
      uid: 'demo_nina',
      displayName: 'Nina Patel',
      photoURL: '',
      role: 'member',
      joinedAt: now - 1000 * 60 * 60 * 24 * 4,
    },
    {
      uid: 'demo_leo',
      displayName: 'Leo Morales',
      photoURL: '',
      role: 'member',
      joinedAt: now - 1000 * 60 * 60 * 24 * 3,
    },
  ];
}

export function createStarterTasks(
  boardId: string,
  creatorUid: string,
  creatorName: string
): Omit<BoardTask, 'createdAt' | 'updatedAt'>[] {
  return [
    {
      id: 'task_welcome_copy',
      boardId,
      title: 'Refine onboarding checklist steps',
      description: 'Shorten the welcome flow so invited teammates can start moving tasks right away.',
      status: 'todo',
      priority: 'high',
      category: 'Product',
      assigneeUid: creatorUid,
      assigneeName: creatorName,
      dueDate: offsetDate(2),
      position: 1000,
      createdBy: creatorUid,
      updatedBy: creatorUid,
      updatedByName: creatorName,
    },
    {
      id: 'task_mobile_qa',
      boardId,
      title: 'Test column reordering on phone viewports',
      description: 'Confirm move controls are comfortable to tap and stay visible on narrow screens.',
      status: 'todo',
      priority: 'medium',
      category: 'QA',
      assigneeUid: 'demo_leo',
      assigneeName: 'Leo Morales',
      dueDate: offsetDate(4),
      position: 2000,
      createdBy: creatorUid,
      updatedBy: creatorUid,
      updatedByName: creatorName,
    },
    {
      id: 'task_empty_column',
      boardId,
      title: 'Adjust spacing for empty columns',
      description: 'Keep empty lanes readable with a quiet prompt and direct add-task control.',
      status: 'todo',
      priority: 'low',
      category: 'Design',
      assigneeUid: '',
      assigneeName: '',
      dueDate: offsetDate(8),
      position: 3000,
      createdBy: creatorUid,
      updatedBy: creatorUid,
      updatedByName: creatorName,
    },
    {
      id: 'task_sync_retry',
      boardId,
      title: 'Tune API retry backoff schedule',
      description: 'Use capped exponential delays so brief disconnects recover without flooding requests.',
      status: 'in_progress',
      priority: 'high',
      category: 'Engineering',
      assigneeUid: 'demo_omar',
      assigneeName: 'Omar Farooq',
      dueDate: offsetDate(1),
      position: 1000,
      createdBy: creatorUid,
      updatedBy: creatorUid,
      updatedByName: creatorName,
    },
    {
      id: 'task_share_copy',
      boardId,
      title: 'Review link sharing permissions wording',
      description: 'Make the difference between open-link collaboration and restricted access easy to scan.',
      status: 'in_progress',
      priority: 'medium',
      category: 'Design',
      assigneeUid: 'demo_nina',
      assigneeName: 'Nina Patel',
      dueDate: offsetDate(3),
      position: 2000,
      createdBy: creatorUid,
      updatedBy: creatorUid,
      updatedByName: creatorName,
    },
    {
      id: 'task_notes_draft',
      boardId,
      title: 'Write internal release summary',
      description: 'Cover draggable status columns, quick filter options, and shareable team links.',
      status: 'done',
      priority: 'low',
      category: 'Ops',
      assigneeUid: creatorUid,
      assigneeName: creatorName,
      dueDate: offsetDate(-1),
      position: 1000,
      createdBy: creatorUid,
      updatedBy: creatorUid,
      updatedByName: creatorName,
    },
    {
      id: 'task_bundle_check',
      boardId,
      title: 'Check production build size budget',
      description: 'Ensure the app loads fast with minimal runtime packages.',
      status: 'done',
      priority: 'medium',
      category: 'Engineering',
      assigneeUid: 'demo_omar',
      assigneeName: 'Omar Farooq',
      dueDate: offsetDate(-2),
      position: 2000,
      createdBy: creatorUid,
      updatedBy: creatorUid,
      updatedByName: creatorName,
    },
  ];
}

export function createDemoTasks(): BoardTask[] {
  const now = Date.now();
  return createStarterTasks(DEMO_BOARD_ID, 'demo_owner', 'Hannah Lin').map((task, idx) => ({
    ...task,
    createdAt: now - 1000 * 60 * 60 * (40 - idx * 4),
    updatedAt: now - 1000 * 60 * (10 + idx * 30),
  }));
}

export function createDemoActivity(): BoardActivity[] {
  const now = Date.now();
  return [
    {
      id: 'act_1',
      boardId: DEMO_BOARD_ID,
      taskId: 'task_sync_retry',
      taskTitle: 'Tune API retry backoff schedule',
      actorUid: 'demo_omar',
      actorName: 'Omar Farooq',
      action: 'moved',
      detail: 'Moved from To Do to In Progress',
      createdAt: now - 1000 * 60 * 15,
    },
    {
      id: 'act_2',
      boardId: DEMO_BOARD_ID,
      taskId: 'task_notes_draft',
      taskTitle: 'Write internal release summary',
      actorUid: 'demo_owner',
      actorName: 'Hannah Lin',
      action: 'moved',
      detail: 'Moved from In Progress to Done',
      createdAt: now - 1000 * 60 * 80,
    },
    {
      id: 'act_3',
      boardId: DEMO_BOARD_ID,
      taskId: 'task_share_copy',
      taskTitle: 'Review link sharing permissions wording',
      actorUid: 'demo_nina',
      actorName: 'Nina Patel',
      action: 'updated',
      detail: 'Updated description and due date',
      createdAt: now - 1000 * 60 * 190,
    },
  ];
}
