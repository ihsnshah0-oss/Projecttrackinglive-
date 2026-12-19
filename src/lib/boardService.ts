import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  ActivityAction,
  Board,
  BoardActivity,
  BoardMember,
  BoardRef,
  BoardTask,
  LinkAccess,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../types/board';
import { FIELD_LIMITS } from '../types/board';
import {
  STATUS_LABELS,
  createSafeId,
  sanitizeBoardPayload,
  sanitizeTaskPayload,
} from '../utils/boardLogic';
import { createStarterTasks } from '../utils/demoData';
import { OperationType, db, handleFirestoreError } from './firebase';

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

function getSafeDisplayName(user: User): string {
  const raw = user.displayName?.trim() || user.email?.split('@')[0] || 'Teammate';
  return raw.slice(0, FIELD_LIMITS.displayNameMax);
}

function getSafePhotoUrl(user: User): string {
  return (user.photoURL ?? '').slice(0, FIELD_LIMITS.photoUrlMax);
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
    const data = snap.data();
    return {
      id: snap.id,
      title: String(data.title ?? 'Untitled Board'),
      description: String(data.description ?? ''),
      ownerId: String(data.ownerId ?? ''),
      linkAccess: data.linkAccess === 'restricted' ? 'restricted' : 'open',
      createdAt: toMillis(data.createdAt),
      updatedAt: toMillis(data.updatedAt),
    };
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
  const path = `boards/${boardId}`;
  return onSnapshot(
    doc(db, 'boards', boardId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        id: snap.id,
        title: String(data.title ?? 'Untitled Board'),
        description: String(data.description ?? ''),
        ownerId: String(data.ownerId ?? ''),
        linkAccess: data.linkAccess === 'restricted' ? 'restricted' : 'open',
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      });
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
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const tasks: BoardTask[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          boardId: String(data.boardId ?? boardId),
          title: String(data.title ?? 'Untitled task'),
          description: String(data.description ?? ''),
          status:
            data.status === 'in_progress' || data.status === 'done'
              ? data.status
              : 'todo',
          priority:
            data.priority === 'high' || data.priority === 'low'
              ? data.priority
              : 'medium',
          category: (['Product', 'Design', 'Engineering', 'QA', 'Ops'].includes(
            String(data.category)
          )
            ? String(data.category)
            : 'Product') as TaskCategory,
          assigneeUid: String(data.assigneeUid ?? ''),
          assigneeName: String(data.assigneeName ?? ''),
          dueDate: String(data.dueDate ?? ''),
          position: typeof data.position === 'number' ? data.position : 1000,
          createdBy: String(data.createdBy ?? ''),
          updatedBy: String(data.updatedBy ?? ''),
          updatedByName: String(data.updatedByName ?? ''),
          createdAt: toMillis(data.createdAt),
          updatedAt: toMillis(data.updatedAt),
        };
      });
      onData(tasks);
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
      const items: BoardActivity[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          boardId: String(data.boardId ?? boardId),
          taskId: String(data.taskId ?? ''),
          taskTitle: String(data.taskTitle ?? ''),
          actorUid: String(data.actorUid ?? ''),
          actorName: String(data.actorName ?? 'Teammate'),
          action: (['created', 'moved', 'updated', 'deleted', 'joined'].includes(
            String(data.action)
          )
            ? String(data.action)
            : 'updated') as ActivityAction,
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
  rawInput: { title: string; description?: string; linkAccess?: LinkAccess; seedSamples?: boolean }
): Promise<string> {
  const boardId = createSafeId('brd');
  const clean = sanitizeBoardPayload(rawInput);
  const displayName = getSafeDisplayName(user);
  const photoURL = getSafePhotoUrl(user);
  const path = `boards/${boardId}`;

  try {
    const batch = writeBatch(db);
    const boardRef = doc(db, 'boards', boardId);
    const memberRef = doc(db, 'boards', boardId, 'members', user.uid);
    const userBoardRef = doc(db, 'users', user.uid, 'boardRefs', boardId);

    batch.set(boardRef, {
      id: boardId,
      title: clean.title || 'Project Board',
      description: clean.description,
      ownerId: user.uid,
      linkAccess: rawInput.linkAccess ?? 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(memberRef, {
      uid: user.uid,
      displayName,
      photoURL,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    batch.set(userBoardRef, {
      boardId,
      title: clean.title || 'Project Board',
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    if (rawInput.seedSamples) {
      const starters = createStarterTasks(boardId, user.uid, displayName);
      for (const starter of starters) {
        const taskId = createSafeId('tsk');
        const taskRef = doc(db, 'boards', boardId, 'tasks', taskId);
        // Only assign to creator or unassigned in real Firestore starter boards
        const assignToCreator = starter.assigneeUid === user.uid;
        batch.set(taskRef, {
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
  updates: { title?: string; description?: string; linkAccess?: LinkAccess }
): Promise<void> {
  const path = `boards/${boardId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) {
      const clean = sanitizeBoardPayload({ title: updates.title, description: updates.description });
      if (clean.title) payload.title = clean.title;
    }
    if (updates.description !== undefined) {
      payload.description = updates.description.trim().slice(0, FIELD_LIMITS.boardDescriptionMax);
    }
    if (updates.linkAccess !== undefined) {
      payload.linkAccess = updates.linkAccess;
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

export async function removeBoardMember(boardId: string, memberUid: string): Promise<void> {
  const path = `boards/${boardId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'boards', boardId, 'members', memberUid));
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
    position: number;
  }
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
      category: input.category ?? 'Product',
      assigneeUid: (input.assigneeUid ?? '').slice(0, FIELD_LIMITS.idMax),
      assigneeName: clean.assigneeName,
      dueDate: clean.dueDate,
      position: Math.max(0, Math.min(input.position, FIELD_LIMITS.positionMax)),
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
      action: 'created',
      detail: `Added to ${STATUS_LABELS[input.status]}`.slice(0, FIELD_LIMITS.detailMax),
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
      category: updates.category,
      assigneeUid: updates.assigneeUid.slice(0, FIELD_LIMITS.idMax),
      assigneeName: clean.assigneeName,
      dueDate: clean.dueDate,
      position: Math.max(0, Math.min(updates.position, FIELD_LIMITS.positionMax)),
      updatedBy: user.uid,
      updatedByName: displayName,
      updatedAt: serverTimestamp(),
    });
    const detail =
      previousStatus !== updates.status
        ? `Moved from ${STATUS_LABELS[previousStatus]} to ${STATUS_LABELS[updates.status]}`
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
