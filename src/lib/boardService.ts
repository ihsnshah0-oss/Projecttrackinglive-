import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
  type DocumentReference,
} from 'firebase/firestore';
import type {
  ActivityAction,
  Board,
  BoardActivity,
  BoardMember,
  BoardRef,
  BoardTask,
  ColumnDef,
  LinkAccess,
  SubtaskItem,
  TaskCategory,
  TaskComment,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
  TaskTemplate,
} from '../types/board';
import { FIELD_LIMITS } from '../types/board';
import {
  STATUS_LABELS,
  createSafeId,
  sanitizeBoardPayload,
  sanitizeSubtasks,
  sanitizeTaskPayload,
} from '../utils/boardLogic';
import {
  sanitizeCategories,
  sanitizeColumns,
  sanitizeTemplates,
} from '../utils/boardStructure';
import { createStarterTasks } from '../utils/demoData';
import { normalizeRecurrence } from '../utils/recurrence';
import { OperationType, db, handleFirestoreError } from './firebase';

export function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

export function getSafeDisplayName(user: User): string {
  const raw = user.displayName?.trim() || user.email?.split('@')[0] || 'Teammate';
  return raw.slice(0, FIELD_LIMITS.displayNameMax);
}

export function getSafePhotoUrl(user: User): string {
  return (user.photoURL ?? '').slice(0, FIELD_LIMITS.photoUrlMax);
}

async function commitDeletesInChunks(refs: DocumentReference[], chunkSize = 450): Promise<void> {
  const uniqueRefs = Array.from(new Map(refs.map((ref) => [ref.path, ref])).values());
  for (let index = 0; index < uniqueRefs.length; index += chunkSize) {
    const batch = writeBatch(db);
    for (const ref of uniqueRefs.slice(index, index + chunkSize)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

export function parseBoard(id: string, data: Record<string, unknown>): Board {
  const rawWip = typeof data.wipLimit === 'number' ? data.wipLimit : 0;
  const columns = Array.isArray(data.columns) ? sanitizeColumns(data.columns) : undefined;
  const categories = Array.isArray(data.categories) ? sanitizeCategories(data.categories) : undefined;
  const templates = Array.isArray(data.templates)
    ? sanitizeTemplates(
        data.templates,
        columns?.map((c) => c.id),
        categories
      )
    : undefined;
  return {
    id,
    title: String(data.title ?? 'Untitled Board'),
    description: String(data.description ?? ''),
    ownerId: String(data.ownerId ?? ''),
    linkAccess: data.linkAccess === 'restricted' ? 'restricted' : 'open',
    wipLimit: Math.max(0, Math.min(Math.round(rawWip), FIELD_LIMITS.wipLimitMax)),
    ...(columns ? { columns } : {}),
    ...(categories ? { categories } : {}),
    ...(templates ? { templates } : {}),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export function parseTask(id: string, boardId: string, data: Record<string, unknown>): BoardTask {
  const subtasks = sanitizeSubtasks(
    Array.isArray(data.subtasks) ? (data.subtasks as SubtaskItem[]) : []
  );
  const rawStatus = String(data.status ?? 'todo').trim();
  const safeStatus =
    rawStatus.length > 0 &&
    rawStatus.length <= FIELD_LIMITS.columnIdMax &&
    /^[a-zA-Z0-9_-]+$/.test(rawStatus)
      ? rawStatus
      : 'todo';
  const rawCategory = String(data.category ?? 'Product').trim().slice(0, FIELD_LIMITS.categoryMaxLen);
  return {
    id,
    boardId: String(data.boardId ?? boardId),
    title: String(data.title ?? 'Untitled task'),
    description: String(data.description ?? ''),
    status: safeStatus,
    priority:
      data.priority === 'high' || data.priority === 'low'
        ? data.priority
        : 'medium',
    category: rawCategory || 'Product',
    assigneeUid: String(data.assigneeUid ?? ''),
    assigneeName: String(data.assigneeName ?? ''),
    dueDate: String(data.dueDate ?? ''),
    position: typeof data.position === 'number' ? data.position : 1000,
    blocked: Boolean(data.blocked),
    blockedReason: String(data.blockedReason ?? ''),
    archived: Boolean(data.archived),
    recurrence: normalizeRecurrence(data.recurrence),
    subtasks,
    createdBy: String(data.createdBy ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
    updatedByName: String(data.updatedByName ?? ''),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export async function syncPrivateUserInfo(user: User): Promise<void> {
  const path = `users/${user.uid}/private/info`;
  const ref = doc(db, 'users', user.uid, 'private', 'info');
  try {
    const existing = await getDoc(ref);
    const displayName = getSafeDisplayName(user);
    const photoURL = getSafePhotoUrl(user);
    const email = (user.email ?? '').slice(0, 254);
    if (!email) return;

    if (!existing.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email,
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserBoardRefs(
  uid: string,
  onData: (refs: BoardRef[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `users/${uid}/boardRefs`;
  const q = query(collection(db, path), orderBy('joinedAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      // Wait for server acknowledgement so creating a board does not trigger
      // fetchBoard() before the atomic writeBatch has committed on Firestore.
      if (snap.metadata.hasPendingWrites) return;
      const refs: BoardRef[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          boardId: String(data.boardId ?? d.id),
          title: String(data.title ?? 'Untitled Board'),
          role: data.role === 'owner' ? 'owner' : 'member',
          joinedAt: toMillis(data.joinedAt),
        };
      });
      onData(refs);
    },
    (error) => {
      onError(error);
    }
  );
}

export async function fetchBoard(boardId: string): Promise<Board | null> {
  const path = `boards/${boardId}`;
  try {
    const snap = await getDoc(doc(db, 'boards', boardId));
    if (!snap.exists()) return null;
    return parseBoard(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchBoardMember(
  boardId: string,
  uid: string
): Promise<BoardMember | null> {
  const path = `boards/${boardId}/members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'boards', boardId, 'members', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? snap.id),
      displayName: String(data.displayName ?? 'Teammate'),
      photoURL: String(data.photoURL ?? ''),
      role: data.role === 'owner' ? 'owner' : 'member',
      joinedAt: toMillis(data.joinedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeBoard(
  boardId: string,
  onData: (board: Board | null) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'boards', boardId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(parseBoard(snap.id, snap.data()));
    },
    (error) => {
      onError(error);
    }
  );
}

export function subscribeBoardMembers(
  boardId: string,
  onData: (members: BoardMember[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `boards/${boardId}/members`;
  const q = query(collection(db, path), orderBy('joinedAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const members: BoardMember[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          displayName: String(data.displayName ?? 'Teammate'),
          photoURL: String(data.photoURL ?? ''),
          role: data.role === 'owner' ? 'owner' : 'member',
          joinedAt: toMillis(data.joinedAt),
        };
      });
      onData(members);
    },
    (error) => {
      onError(error);
    }
  );
}

export function subscribeBoardTasks(
  boardId: string,
  onData: (tasks: BoardTask[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `boards/${boardId}/tasks`;
  const q = query(collection(db, path), orderBy('position', 'asc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const tasks = snap.docs.map((d) => parseTask(d.id, boardId, d.data()));
      onData(tasks);
    },
    (error) => {
      onError(error);
    }
  );
}

export function subscribeTaskComments(
  boardId: string,
  taskId: string,
  onData: (comments: TaskComment[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `boards/${boardId}/tasks/${taskId}/comments`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const comments: TaskComment[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          boardId: String(data.boardId ?? boardId),
          taskId: String(data.taskId ?? taskId),
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? 'Teammate'),
          authorPhotoURL: String(data.authorPhotoURL ?? ''),
          text: String(data.text ?? ''),
          createdAt: toMillis(data.createdAt),
        };
      });
      onData(comments);
    },
    (error) => {
      onError(error);
    }
  );
}

export function subscribeBoardActivity(
  boardId: string,
  onData: (items: BoardActivity[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `boards/${boardId}/activity`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const validActions: ActivityAction[] = [
        'created',
        'moved',
        'updated',
        'deleted',
        'joined',
        'archived',
        'commented',
        'duplicated',
      ];
      const items: BoardActivity[] = snap.docs.map((d) => {
        const data = d.data();
        const rawAction = String(data.action ?? 'updated') as ActivityAction;
        return {
          id: d.id,
          boardId: String(data.boardId ?? boardId),
          taskId: String(data.taskId ?? ''),
          taskTitle: String(data.taskTitle ?? ''),
          actorUid: String(data.actorUid ?? ''),
          actorName: String(data.actorName ?? 'Teammate'),
          action: validActions.includes(rawAction) ? rawAction : 'updated',
          detail: String(data.detail ?? ''),
          createdAt: toMillis(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      onError(error);
    }
  );
}

export async function createBoardInFirestore(
  user: User,
  rawInput: {
    title: string;
    description?: string;
    linkAccess?: LinkAccess;
    wipLimit?: number;
    seedSamples?: boolean;
    columns?: ColumnDef[];
    categories?: TaskCategory[];
    templates?: TaskTemplate[];
  }
): Promise<string> {
  const boardId = createSafeId('brd');
  const clean = sanitizeBoardPayload(rawInput);
  const displayName = getSafeDisplayName(user);
  const photoURL = getSafePhotoUrl(user);
  const path = `boards/${boardId}`;

  try {
    const batch = writeBatch(db);
    const boardDoc: Record<string, unknown> = {
      id: boardId,
      title: clean.title || 'Project Board',
      description: clean.description,
      ownerId: user.uid,
      linkAccess: rawInput.linkAccess ?? 'open',
      wipLimit: clean.wipLimit,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (rawInput.columns) boardDoc.columns = sanitizeColumns(rawInput.columns);
    if (rawInput.categories) boardDoc.categories = sanitizeCategories(rawInput.categories);
    if (rawInput.templates) {
      boardDoc.templates = sanitizeTemplates(
        rawInput.templates,
        rawInput.columns?.map((c) => c.id),
        rawInput.categories
      );
    }
    batch.set(doc(db, 'boards', boardId), boardDoc);

    batch.set(doc(db, 'boards', boardId, 'members', user.uid), {
      uid: user.uid,
      displayName,
      photoURL,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', user.uid, 'boardRefs', boardId), {
      boardId,
      title: clean.title || 'Project Board',
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    if (rawInput.seedSamples) {
      const starters = createStarterTasks(boardId, user.uid, displayName);
      for (const starter of starters) {
        const taskId = createSafeId('tsk');
        const assignToCreator = starter.assigneeUid === user.uid;
        batch.set(doc(db, 'boards', boardId, 'tasks', taskId), {
          id: taskId,
          boardId,
          title: starter.title,
          description: starter.description,
          status: starter.status,
          priority: starter.priority,
          category: starter.category,
          assigneeUid: assignToCreator ? user.uid : '',
          assigneeName: assignToCreator ? displayName : '',
          dueDate: starter.dueDate,
          position: starter.position,
          blocked: starter.blocked,
          blockedReason: starter.blockedReason,
          archived: starter.archived,
          subtasks: sanitizeSubtasks(starter.subtasks),
          createdBy: user.uid,
          updatedBy: user.uid,
          updatedByName: displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return boardId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function joinOpenBoard(user: User, board: Board): Promise<void> {
  const displayName = getSafeDisplayName(user);
  const photoURL = getSafePhotoUrl(user);
  const path = `boards/${board.id}/members/${user.uid}`;
  const actId = createSafeId('act');

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'boards', board.id, 'members', user.uid), {
      uid: user.uid,
      displayName,
      photoURL,
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'boardRefs', board.id), {
      boardId: board.id,
      title: board.title.slice(0, FIELD_LIMITS.boardTitleMax),
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'boards', board.id, 'activity', actId), {
      id: actId,
      boardId: board.id,
      taskId: '',
      taskTitle: '',
      actorUid: user.uid,
      actorName: displayName,
      action: 'joined',
      detail: `${displayName} joined the board`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBoardSettings(
  boardId: string,
  userUid: string,
  updates: {
    title?: string;
    description?: string;
    linkAccess?: LinkAccess;
    wipLimit?: number;
    columns?: ColumnDef[];
    categories?: TaskCategory[];
    templates?: TaskTemplate[];
  }
): Promise<void> {
  const path = `boards/${boardId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) {
      const clean = sanitizeBoardPayload({
        title: updates.title,
        description: updates.description,
        wipLimit: updates.wipLimit,
      });
      if (clean.title) payload.title = clean.title;
    }
    if (updates.description !== undefined) {
      payload.description = updates.description.trim().slice(0, FIELD_LIMITS.boardDescriptionMax);
    }
    if (updates.linkAccess !== undefined) {
      payload.linkAccess = updates.linkAccess;
    }
    if (updates.wipLimit !== undefined) {
      const raw = Number(updates.wipLimit);
      payload.wipLimit = Number.isFinite(raw)
        ? Math.max(0, Math.min(Math.round(raw), FIELD_LIMITS.wipLimitMax))
        : 0;
    }
    if (updates.columns !== undefined) {
      payload.columns = sanitizeColumns(updates.columns);
    }
    if (updates.categories !== undefined) {
      payload.categories = sanitizeCategories(updates.categories);
    }
    if (updates.templates !== undefined) {
      payload.templates = sanitizeTemplates(updates.templates);
    }

    await updateDoc(doc(db, 'boards', boardId), payload);

    if (typeof payload.title === 'string') {
      await updateDoc(doc(db, 'users', userUid, 'boardRefs', boardId), {
        title: payload.title,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBoardInFirestore(boardId: string, userUid: string): Promise<void> {
  const path = `boards/${boardId}`;
  try {
    const [tasksSnap, membersSnap, activitySnap] = await Promise.all([
      getDocs(collection(db, 'boards', boardId, 'tasks')),
      getDocs(collection(db, 'boards', boardId, 'members')),
      getDocs(collection(db, 'boards', boardId, 'activity')),
    ]);

    const deleteRefs: DocumentReference[] = [
      doc(db, 'users', userUid, 'boardRefs', boardId),
      ...tasksSnap.docs.map((taskDoc) => taskDoc.ref),
      ...membersSnap.docs.map((memberDoc) => memberDoc.ref),
      ...activitySnap.docs.map((activityDoc) => activityDoc.ref),
      ...membersSnap.docs.map((memberDoc) =>
        doc(db, 'users', String(memberDoc.data().uid ?? memberDoc.id), 'boardRefs', boardId)
      ),
    ];

    const commentSnapshots = await Promise.all(
      tasksSnap.docs.map((taskDoc) => getDocs(collection(db, taskDoc.ref.path, 'comments')))
    );
    for (const commentsSnap of commentSnapshots) {
      deleteRefs.push(...commentsSnap.docs.map((commentDoc) => commentDoc.ref));
    }

    await commitDeletesInChunks(deleteRefs);
    const finalBatch = writeBatch(db);
    finalBatch.delete(doc(db, 'boards', boardId));
    await finalBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeBoardMember(boardId: string, memberUid: string): Promise<void> {
  const path = `boards/${boardId}/members/${memberUid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'boards', boardId, 'members', memberUid));
    batch.delete(doc(db, 'users', memberUid, 'boardRefs', boardId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTaskInFirestore(
  boardId: string,
  user: User,
  input: {
    title: string;
    description?: string;
    status: TaskStatus;
    priority?: TaskPriority;
    category?: TaskCategory;
    assigneeUid?: string;
    assigneeName?: string;
    dueDate?: string;
    blocked?: boolean;
    blockedReason?: string;
    recurrence?: TaskRecurrence;
    subtasks?: SubtaskItem[];
    position: number;
  },
  activityAction: ActivityAction = 'created',
  activityDetail?: string
): Promise<string> {
  const taskId = createSafeId('tsk');
  const actId = createSafeId('act');
  const displayName = getSafeDisplayName(user);
  const clean = sanitizeTaskPayload(input);
  const path = `boards/${boardId}/tasks/${taskId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'boards', boardId, 'tasks', taskId), {
      id: taskId,
      boardId,
      title: clean.title,
      description: clean.description,
      status: input.status,
      priority: input.priority ?? 'medium',
      category: (input.category ?? 'Product').slice(0, FIELD_LIMITS.categoryMaxLen),
      assigneeUid: (input.assigneeUid ?? '').slice(0, FIELD_LIMITS.idMax),
      assigneeName: clean.assigneeName,
      dueDate: clean.dueDate,
      position: Math.max(0, Math.min(input.position, FIELD_LIMITS.positionMax)),
      blocked: clean.blocked,
      blockedReason: clean.blockedReason,
      archived: false,
      recurrence: normalizeRecurrence(input.recurrence),
      subtasks: clean.subtasks,
      createdBy: user.uid,
      updatedBy: user.uid,
      updatedByName: displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'boards', boardId, 'activity', actId), {
      id: actId,
      boardId,
      taskId,
      taskTitle: clean.title,
      actorUid: user.uid,
      actorName: displayName,
      action: activityAction,
      detail: (activityDetail ?? `Added to ${STATUS_LABELS[input.status] ?? input.status}`).slice(
        0,
        FIELD_LIMITS.detailMax
      ),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return taskId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function commitReorderInFirestore(
  boardId: string,
  user: User,
  changedTasks: { id: string; status: TaskStatus; position: number }[],
  movedTaskTitle: string,
  fromStatus: TaskStatus,
  toStatus: TaskStatus,
  movedTaskId: string
): Promise<void> {
  if (changedTasks.length === 0) return;
  const displayName = getSafeDisplayName(user);
  const path = `boards/${boardId}/tasks`;
  try {
    const batch = writeBatch(db);
    for (const item of changedTasks) {
      batch.update(doc(db, 'boards', boardId, 'tasks', item.id), {
        status: item.status,
        position: Math.max(0, Math.min(item.position, FIELD_LIMITS.positionMax)),
        updatedBy: user.uid,
        updatedByName: displayName,
        updatedAt: serverTimestamp(),
      });
    }
    if (fromStatus !== toStatus) {
      const actId = createSafeId('act');
      batch.set(doc(db, 'boards', boardId, 'activity', actId), {
        id: actId,
        boardId,
        taskId: movedTaskId,
        taskTitle: movedTaskTitle.slice(0, FIELD_LIMITS.taskTitleMax),
        actorUid: user.uid,
        actorName: displayName,
        action: 'moved',
        detail: `Moved from ${STATUS_LABELS[fromStatus]} to ${STATUS_LABELS[toStatus]}`.slice(
          0,
          FIELD_LIMITS.detailMax
        ),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskInFirestore(
  boardId: string,
  user: User,
  taskId: string,
  previousStatus: TaskStatus,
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
    recurrence?: TaskRecurrence;
    subtasks: SubtaskItem[];
    position: number;
  }
): Promise<void> {
  const displayName = getSafeDisplayName(user);
  const clean = sanitizeTaskPayload(updates);
  const path = `boards/${boardId}/tasks/${taskId}`;
  const actId = createSafeId('act');

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'boards', boardId, 'tasks', taskId), {
      title: clean.title,
      description: clean.description,
      status: updates.status,
      priority: updates.priority,
      category: updates.category.slice(0, FIELD_LIMITS.categoryMaxLen),
      assigneeUid: updates.assigneeUid.slice(0, FIELD_LIMITS.idMax),
      assigneeName: clean.assigneeName,
      dueDate: clean.dueDate,
      blocked: clean.blocked,
      blockedReason: clean.blockedReason,
      archived: updates.archived,
      recurrence: normalizeRecurrence(updates.recurrence),
      subtasks: clean.subtasks,
      position: Math.max(0, Math.min(updates.position, FIELD_LIMITS.positionMax)),
      updatedBy: user.uid,
      updatedByName: displayName,
      updatedAt: serverTimestamp(),
    });
    const detail =
      previousStatus !== updates.status
        ? `Moved from ${STATUS_LABELS[previousStatus] ?? previousStatus} to ${STATUS_LABELS[updates.status] ?? updates.status}`
        : clean.blocked
          ? 'Updated details (marked blocked)'
          : 'Updated task details';
    batch.set(doc(db, 'boards', boardId, 'activity', actId), {
      id: actId,
      boardId,
      taskId,
      taskTitle: clean.title,
      actorUid: user.uid,
      actorName: displayName,
      action: previousStatus !== updates.status ? 'moved' : 'updated',
      detail: detail.slice(0, FIELD_LIMITS.detailMax),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskSubtasksInFirestore(
  boardId: string,
  user: User,
  taskId: string,
  subtasks: SubtaskItem[]
): Promise<void> {
  const path = `boards/${boardId}/tasks/${taskId}`;
  const displayName = getSafeDisplayName(user);
  try {
    await updateDoc(doc(db, 'boards', boardId, 'tasks', taskId), {
      subtasks: sanitizeSubtasks(subtasks),
      updatedBy: user.uid,
      updatedByName: displayName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setTaskArchivedInFirestore(
  boardId: string,
  user: User,
  task: BoardTask,
  archived: boolean
): Promise<void> {
  const path = `boards/${boardId}/tasks/${task.id}`;
  const actId = createSafeId('act');
  const displayName = getSafeDisplayName(user);
  try {
    const batch = writeBatch(db);
    const nextStatus: TaskStatus = archived ? 'done' : task.status;
    batch.update(doc(db, 'boards', boardId, 'tasks', task.id), {
      archived,
      status: nextStatus,
      updatedBy: user.uid,
      updatedByName: displayName,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'boards', boardId, 'activity', actId), {
      id: actId,
      boardId,
      taskId: task.id,
      taskTitle: task.title.slice(0, FIELD_LIMITS.taskTitleMax),
      actorUid: user.uid,
      actorName: displayName,
      action: archived ? 'archived' : 'moved',
      detail: archived
        ? `Archived from ${STATUS_LABELS[task.status]}`
        : `Restored to ${STATUS_LABELS[nextStatus]}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskInFirestore(
  boardId: string,
  user: User,
  task: BoardTask
): Promise<void> {
  const displayName = getSafeDisplayName(user);
  const path = `boards/${boardId}/tasks/${task.id}`;
  const actId = createSafeId('act');

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'boards', boardId, 'tasks', task.id));
    batch.set(doc(db, 'boards', boardId, 'activity', actId), {
      id: actId,
      boardId,
      taskId: task.id,
      taskTitle: task.title.slice(0, FIELD_LIMITS.taskTitleMax),
      actorUid: user.uid,
      actorName: displayName,
      action: 'deleted',
      detail: `Removed from ${STATUS_LABELS[task.status]}`.slice(0, FIELD_LIMITS.detailMax),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addTaskCommentInFirestore(
  boardId: string,
  user: User,
  task: BoardTask,
  rawText: string
): Promise<void> {
  const text = rawText.trim().slice(0, FIELD_LIMITS.commentTextMax);
  if (!text) return;
  const commentId = createSafeId('cmt');
  const actId = createSafeId('act');
  const displayName = getSafeDisplayName(user);
  const photoURL = getSafePhotoUrl(user);
  const path = `boards/${boardId}/tasks/${task.id}/comments/${commentId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'boards', boardId, 'tasks', task.id, 'comments', commentId), {
      id: commentId,
      boardId,
      taskId: task.id,
      authorUid: user.uid,
      authorName: displayName,
      authorPhotoURL: photoURL,
      text,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'boards', boardId, 'activity', actId), {
      id: actId,
      boardId,
      taskId: task.id,
      taskTitle: task.title.slice(0, FIELD_LIMITS.taskTitleMax),
      actorUid: user.uid,
      actorName: displayName,
      action: 'commented',
      detail: text.slice(0, 120),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTaskCommentInFirestore(
  boardId: string,
  taskId: string,
  commentId: string
): Promise<void> {
  const path = `boards/${boardId}/tasks/${taskId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'boards', boardId, 'tasks', taskId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkMoveTasksInFirestore(
  boardId: string,
  user: User,
  tasks: { id: string; status: TaskStatus }[],
  targetStatus: TaskStatus
): Promise<void> {
  if (tasks.length === 0) return;
  const path = `boards/${boardId}/tasks`;
  const displayName = getSafeDisplayName(user);
  const actId = createSafeId('act');

  try {
    const batch = writeBatch(db);
    for (const task of tasks) {
      batch.update(doc(db, 'boards', boardId, 'tasks', task.id), {
        status: targetStatus,
        updatedBy: user.uid,
        updatedByName: displayName,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'boards', boardId, 'activity', actId), {
      id: actId,
      boardId,
      taskId: '',
      taskTitle: '',
      actorUid: user.uid,
      actorName: displayName,
      action: 'moved',
      detail: `Moved ${tasks.length} tasks to ${STATUS_LABELS[targetStatus]}`.slice(
        0,
        FIELD_LIMITS.detailMax
      ),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkAssignTasksInFirestore(
  boardId: string,
  user: User,
  tasks: BoardTask[],
  assigneeUid: string,
  assigneeName: string
): Promise<void> {
  if (tasks.length === 0) return;
  const path = `boards/${boardId}/tasks`;
  const displayName = getSafeDisplayName(user);
  const cleanAssigneeName = assigneeName.trim().slice(0, FIELD_LIMITS.displayNameMax);
  const cleanAssigneeUid = assigneeUid.trim().slice(0, FIELD_LIMITS.idMax);
  const actId = createSafeId('act');

  try {
    const batch = writeBatch(db);
    for (const task of tasks) {
      batch.update(doc(db, 'boards', boardId, 'tasks', task.id), {
        assigneeUid: cleanAssigneeUid,
        assigneeName: cleanAssigneeName,
        updatedBy: user.uid,
        updatedByName: displayName,
        updatedAt: serverTimestamp(),
      });
    }
    const detail = cleanAssigneeName
      ? `Assigned ${tasks.length} tasks to ${cleanAssigneeName}`
      : `Unassigned ${tasks.length} tasks`;
    batch.set(doc(db, 'boards', boardId, 'activity', actId), {
      id: actId,
      boardId,
      taskId: '',
      taskTitle: '',
      actorUid: user.uid,
      actorName: displayName,
      action: 'updated',
      detail: detail.slice(0, FIELD_LIMITS.detailMax),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkArchiveTasksInFirestore(
  boardId: string,
  user: User,
  tasks: BoardTask[]
): Promise<void> {
  if (tasks.length === 0) return;
  const path = `boards/${boardId}/tasks`;
  const displayName = getSafeDisplayName(user);
  const actId = createSafeId('act');

  try {
    const batch = writeBatch(db);
    for (const task of tasks) {
      batch.update(doc(db, 'boards', boardId, 'tasks', task.id), {
        archived: true,
        status: 'done',
        updatedBy: user.uid,
        updatedByName: displayName,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'boards', boardId, 'activity', actId), {
      id: actId,
      boardId,
      taskId: '',
      taskTitle: '',
      actorUid: user.uid,
      actorName: displayName,
      action: 'archived',
      detail: `Archived ${tasks.length} tasks`.slice(0, FIELD_LIMITS.detailMax),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkDeleteTasksInFirestore(
  boardId: string,
  user: User,
  tasks: BoardTask[],
  activityDetail?: string
): Promise<void> {
  if (tasks.length === 0) return;
  const path = `boards/${boardId}/tasks`;
  const displayName = getSafeDisplayName(user);
  const CHUNK_SIZE = 400;

  try {
    for (let i = 0; i < tasks.length; i += CHUNK_SIZE) {
      const chunk = tasks.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const task of chunk) {
        batch.delete(doc(db, 'boards', boardId, 'tasks', task.id));
      }
      if (i + CHUNK_SIZE >= tasks.length) {
        const actId = createSafeId('act');
        batch.set(doc(db, 'boards', boardId, 'activity', actId), {
          id: actId,
          boardId,
          taskId: '',
          taskTitle: '',
          actorUid: user.uid,
          actorName: displayName,
          action: 'deleted',
          detail: (activityDetail ?? `Deleted ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`).slice(
            0,
            FIELD_LIMITS.detailMax
          ),
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function restoreTasksInFirestore(
  boardId: string,
  user: User,
  tasks: BoardTask[],
  activityDetail?: string
): Promise<void> {
  if (tasks.length === 0) return;
  const path = `boards/${boardId}/tasks`;
  const displayName = getSafeDisplayName(user);
  const CHUNK_SIZE = 400;

  try {
    for (let i = 0; i < tasks.length; i += CHUNK_SIZE) {
      const chunk = tasks.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const task of chunk) {
        const clean = sanitizeTaskPayload({
          title: task.title,
          description: task.description,
          assigneeName: task.assigneeName,
          dueDate: task.dueDate,
          blocked: task.blocked,
          blockedReason: task.blockedReason,
          subtasks: task.subtasks ?? [],
        });
        batch.set(doc(db, 'boards', boardId, 'tasks', task.id), {
          id: task.id,
          boardId,
          title: clean.title,
          description: clean.description,
          status: task.status,
          priority: task.priority,
          category: task.category,
          assigneeUid: task.assigneeUid.slice(0, FIELD_LIMITS.idMax),
          assigneeName: clean.assigneeName,
          dueDate: clean.dueDate,
          position: Math.max(0, Math.min(task.position, FIELD_LIMITS.positionMax)),
          blocked: clean.blocked,
          blockedReason: clean.blockedReason,
          archived: task.archived,
          recurrence: normalizeRecurrence(task.recurrence),
          subtasks: clean.subtasks,
          createdBy: user.uid,
          updatedBy: user.uid,
          updatedByName: displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (i + CHUNK_SIZE >= tasks.length) {
        const actId = createSafeId('act');
        batch.set(doc(db, 'boards', boardId, 'activity', actId), {
          id: actId,
          boardId,
          taskId: '',
          taskTitle: '',
          actorUid: user.uid,
          actorName: displayName,
          action: 'created',
          detail: (activityDetail ?? `Restored ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`).slice(
            0,
            FIELD_LIMITS.detailMax
          ),
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

