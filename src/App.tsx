import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  FolderKanban,
  LogOut,
  Plus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ActivityView } from './components/ActivityView';
import { Avatar } from './components/Avatar';
import { BoardColumn } from './components/BoardColumn';
import { BoardSwitcherModal } from './components/BoardSwitcherModal';
import { FilterBar } from './components/FilterBar';
import { MembersView } from './components/MembersView';
import { ShareModal } from './components/ShareModal';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { TopBar, type AppView } from './components/TopBar';
import {
  commitReorderInFirestore,
  createBoardInFirestore,
  createTaskInFirestore,
  deleteTaskInFirestore,
  fetchBoard,
  fetchBoardMember,
  joinOpenBoard,
  removeBoardMember,
  subscribeBoard,
  subscribeBoardActivity,
  subscribeBoardMembers,
  subscribeBoardTasks,
  subscribeUserBoardRefs,
  syncPrivateUserInfo,
  updateBoardSettings,
  updateTaskInFirestore,
} from './lib/boardService';
import {
  auth,
  googleProvider,
  isPermissionDeniedError,
  isQuotaExceededError,
  testConnection,
} from './lib/firebase';
import type {
  Board,
  BoardActivity,
  BoardMember,
  BoardRef,
  BoardTask,
  LinkAccess,
  TaskCategory,
  TaskFilterState,
  TaskPriority,
  TaskStatus,
} from './types/board';
import { BOARD_COLUMNS, FIELD_LIMITS } from './types/board';
import {
  STATUS_LABELS,
  buildShareUrl,
  computeReorder,
  createSafeId,
  filterTasks,
  getNextPositionForColumn,
  getUniqueAssignees,
  groupTasksByStatus,
  hasActiveFilters,
  readBoardIdFromSearch,
  validateBoardTitle,
} from './utils/boardLogic';
import {
  DEMO_BOARD_ID,
  createDemoActivity,
  createDemoBoard,
  createDemoMembers,
  createDemoTasks,
} from './utils/demoData';

type BoardLoadStatus = 'idle' | 'loading' | 'ready' | 'needs_join' | 'restricted' | 'not_found' | 'no_boards';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('board');
  const [requestedBoardId, setRequestedBoardId] = useState<string | null>(() =>
    readBoardIdFromSearch(window.location.search)
  );
  const [dismissSharedSignInGate, setDismissSharedSignInGate] = useState(false);

  // Authenticated Firestore state
  const [boardRefs, setBoardRefs] = useState<BoardRef[]>([]);
  const [boardRefsLoaded, setBoardRefsLoaded] = useState(false);
  const [boardLoadStatus, setBoardLoadStatus] = useState<BoardLoadStatus>('idle');
  const [pendingJoinBoard, setPendingJoinBoard] = useState<Board | null>(null);
  const [joiningBoard, setJoiningBoard] = useState(false);

  const [cloudBoard, setCloudBoard] = useState<Board | null>(null);
  const [cloudMembers, setCloudMembers] = useState<BoardMember[]>([]);
  const [cloudTasks, setCloudTasks] = useState<BoardTask[]>([]);
  const [cloudActivity, setCloudActivity] = useState<BoardActivity[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  // First-board onboarding form
  const [firstBoardTitle, setFirstBoardTitle] = useState('Team Launch Board');
  const [firstBoardSeed, setFirstBoardSeed] = useState(true);
  const [creatingFirstBoard, setCreatingFirstBoard] = useState(false);

  // Local preview state (signed out only)
  const [previewBoard, setPreviewBoard] = useState<Board>(() => createDemoBoard());
  const [previewMembers] = useState<BoardMember[]>(() => createDemoMembers());
  const [previewTasks, setPreviewTasks] = useState<BoardTask[]>(() => createDemoTasks());
  const [previewActivity, setPreviewActivity] = useState<BoardActivity[]>(() =>
    createDemoActivity()
  );

  // UI controls
  const [filters, setFilters] = useState<TaskFilterState>({
    search: '',
    quickFilter: 'all',
    category: 'all',
    assignee: 'all',
  });
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [boardsModalOpen, setBoardsModalOpen] = useState(false);

  // Drag state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [dropTargetTaskId, setDropTargetTaskId] = useState<string | null>(null);
  const draggedTaskRef = useRef<string | null>(null);

  const isPreviewMode = !user;

  // Startup connection check & auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setBannerError(null);
      if (nextUser) {
        setDismissSharedSignInGate(false);
        void syncPrivateUserInfo(nextUser).catch((err) => {
          console.error('Could not sync private user info:', err);
        });
      } else {
        setBoardRefs([]);
        setBoardRefsLoaded(false);
        setCloudBoard(null);
        setCloudMembers([]);
        setCloudTasks([]);
        setCloudActivity([]);
        setBoardLoadStatus('idle');
      }
    });
    return unsub;
  }, []);

  // Subscribe to user's board refs when authenticated
  const userUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !userUid) return;
    setBoardRefsLoaded(false);
    const unsub = subscribeUserBoardRefs(
      userUid,
      (refs) => {
        setBoardRefs(refs);
        setBoardRefsLoaded(true);
      },
      (err) => {
        console.error('Board refs error:', err);
        setBoardRefsLoaded(true);
        if (isQuotaExceededError(err)) {
          setBannerError('Daily Firestore quota reached. Usage resets at midnight Pacific.');
        }
      }
    );
    return unsub;
  }, [authReady, userUid]);

  // Keep URL query param synced with active authenticated board
  const syncUrlBoardParam = useCallback((boardId: string | null) => {
    const url = new URL(window.location.href);
    if (boardId) {
      url.searchParams.set('board', boardId);
    } else {
      url.searchParams.delete('board');
    }
    window.history.replaceState({}, '', url.toString());
  }, []);

  // Select default board when authenticated and no explicit ?board= param is set
  useEffect(() => {
    if (!user || !boardRefsLoaded) return;
    if (requestedBoardId) return;
    if (boardRefs.length > 0) {
      const firstId = boardRefs[0].boardId;
      setRequestedBoardId(firstId);
      syncUrlBoardParam(firstId);
    } else {
      setBoardLoadStatus('no_boards');
      setCloudBoard(null);
    }
  }, [user, boardRefsLoaded, requestedBoardId, boardRefs, syncUrlBoardParam]);

  // Load and subscribe to active board in Firestore
  useEffect(() => {
    if (!authReady || !user || !requestedBoardId) return;

    let cancelled = false;
    let unsubBoard: (() => void) | null = null;
    let unsubMembers: (() => void) | null = null;
    let unsubTasks: (() => void) | null = null;
    let unsubActivity: (() => void) | null = null;

    const cleanupSubs = () => {
      unsubBoard?.();
      unsubMembers?.();
      unsubTasks?.();
      unsubActivity?.();
      unsubBoard = null;
      unsubMembers = null;
      unsubTasks = null;
      unsubActivity = null;
    };

    const load = async () => {
      setBoardLoadStatus('loading');
      setPendingJoinBoard(null);
      setBannerError(null);
      try {
        const fetched = await fetchBoard(requestedBoardId);
        if (cancelled) return;
        if (!fetched) {
          setBoardLoadStatus('not_found');
          setCloudBoard(null);
          return;
        }

        const isOwner = fetched.ownerId === user.uid;
        let hasMembership = isOwner;
        if (!isOwner) {
          const memberDoc = await fetchBoardMember(fetched.id, user.uid);
          if (cancelled) return;
          hasMembership = Boolean(memberDoc);
        }

        if (!hasMembership) {
          if (fetched.linkAccess === 'open') {
            setPendingJoinBoard(fetched);
            setBoardLoadStatus('needs_join');
          } else {
            setBoardLoadStatus('restricted');
          }
          return;
        }

        setCloudBoard(fetched);
        setActivityLoading(true);

        unsubBoard = subscribeBoard(
          fetched.id,
          (b) => {
            if (!b) {
              setBoardLoadStatus('not_found');
              setCloudBoard(null);
            } else {
              setCloudBoard(b);
            }
          },
          (err) => {
            if (isQuotaExceededError(err)) {
              setBannerError('Daily Firestore quota reached. Usage resets at midnight Pacific.');
            } else if (isPermissionDeniedError(err)) {
              setBoardLoadStatus('restricted');
            }
          }
        );

        unsubMembers = subscribeBoardMembers(
          fetched.id,
          (members) => setCloudMembers(members),
          (err) => console.error('Members listener error:', err)
        );

        unsubTasks = subscribeBoardTasks(
          fetched.id,
          (tasks) => setCloudTasks(tasks),
          (err) => {
            if (isQuotaExceededError(err)) {
              setBannerError('Daily Firestore quota reached. Usage resets at midnight Pacific.');
            } else {
              setBannerError('Live task sync paused due to a permissions or network error.');
            }
          }
        );

        unsubActivity = subscribeBoardActivity(
          fetched.id,
          (items) => {
            setCloudActivity(items);
            setActivityLoading(false);
          },
          () => setActivityLoading(false)
        );

        setBoardLoadStatus('ready');
      } catch (err) {
        if (cancelled) return;
        if (isQuotaExceededError(err)) {
          setBannerError('Daily Firestore quota reached. Usage resets at midnight Pacific.');
        } else if (isPermissionDeniedError(err)) {
          setBoardLoadStatus('restricted');
        } else {
          setBannerError('Unable to load this board right now. Please try again.');
        }
        setBoardLoadStatus('restricted');
      }
    };

    void load();

    return () => {
      cancelled = true;
      cleanupSubs();
    };
  }, [authReady, user, requestedBoardId]);

  const activeBoard = isPreviewMode ? previewBoard : cloudBoard;
  const activeMembers = isPreviewMode ? previewMembers : cloudMembers;
  const activeTasks = isPreviewMode ? previewTasks : cloudTasks;
  const activeActivity = isPreviewMode ? previewActivity : cloudActivity;
  const isOwner = isPreviewMode
    ? false
    : Boolean(user && activeBoard && activeBoard.ownerId === user.uid);

  const currentActorName = user
    ? user.displayName?.trim() || user.email?.split('@')[0] || 'Teammate'
    : 'Hannah Lin';

  const currentActorUid = user ? user.uid : 'demo_owner';

  const filteredTasks = useMemo(
    () => filterTasks(activeTasks, filters, currentActorUid, currentActorName),
    [activeTasks, filters, currentActorUid, currentActorName]
  );

  const groupedTasks = useMemo(() => groupTasksByStatus(filteredTasks), [filteredTasks]);
  const assignees = useMemo(() => getUniqueAssignees(activeTasks), [activeTasks]);
  const selectedTask = useMemo(
    () => activeTasks.find((t) => t.id === selectedTaskId) ?? null,
    [activeTasks, selectedTaskId]
  );

  const shareUrl = useMemo(() => {
    const boardId = activeBoard?.id ?? DEMO_BOARD_ID;
    return buildShareUrl(window.location.origin, window.location.pathname, boardId);
  }, [activeBoard?.id]);

  // Auth actions
  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError('Google sign-in could not be completed. Please allow popups and try again.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setRequestedBoardId(null);
      syncUrlBoardParam(null);
      setActiveView('board');
      setSelectedTaskId(null);
    } catch {
      setBannerError('Could not sign out. Please refresh the page.');
    }
  };

  // Create board
  const handleCreateBoard = async (input: {
    title: string;
    description: string;
    linkAccess: LinkAccess;
    seedSamples: boolean;
  }) => {
    if (!user) return;
    const boardId = await createBoardInFirestore(user, input);
    setRequestedBoardId(boardId);
    syncUrlBoardParam(boardId);
    setActiveView('board');
  };

  const handleCreateFirstBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateBoardTitle(firstBoardTitle);
    if (err) {
      setBannerError(err);
      return;
    }
    setCreatingFirstBoard(true);
    setBannerError(null);
    try {
      await handleCreateBoard({
        title: firstBoardTitle.trim(),
        description: 'Shared team tracker for upcoming tasks and status updates.',
        linkAccess: 'open',
        seedSamples: firstBoardSeed,
      });
    } catch {
      setBannerError('Could not create your board. Please try again.');
    } finally {
      setCreatingFirstBoard(false);
    }
  };

  const handleJoinPendingBoard = async () => {
    if (!user || !pendingJoinBoard) return;
    setJoiningBoard(true);
    setBannerError(null);
    try {
      await joinOpenBoard(user, pendingJoinBoard);
      // Force reload effect by re-triggering via key state? Simply re-fetch & subscribe
      const boardId = pendingJoinBoard.id;
      setPendingJoinBoard(null);
      setRequestedBoardId(null);
      window.setTimeout(() => {
        setRequestedBoardId(boardId);
        syncUrlBoardParam(boardId);
      }, 0);
    } catch {
      setBannerError('Could not join this board. Link sharing may have been restricted.');
    } finally {
      setJoiningBoard(false);
    }
  };

  // Activity helper for preview mode
  const pushPreviewActivity = (
    taskId: string,
    taskTitle: string,
    action: BoardActivity['action'],
    detail: string
  ) => {
    setPreviewActivity((prev) => [
      {
        id: createSafeId('act'),
        boardId: DEMO_BOARD_ID,
        taskId,
        taskTitle,
        actorUid: currentActorUid,
        actorName: currentActorName,
        action,
        detail,
        createdAt: Date.now(),
      },
      ...prev.slice(0, 39),
    ]);
  };

  // Task CRUD
  const handleCreateTask = async (input: {
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: TaskCategory;
  }) => {
    const position = getNextPositionForColumn(activeTasks, input.status);
    if (isPreviewMode) {
      const now = Date.now();
      const newTask: BoardTask = {
        id: createSafeId('tsk'),
        boardId: previewBoard.id,
        title: input.title,
        description: '',
        status: input.status,
        priority: input.priority,
        category: input.category,
        assigneeUid: currentActorUid,
        assigneeName: currentActorName,
        dueDate: '',
        position,
        createdBy: currentActorUid,
        updatedBy: currentActorUid,
        updatedByName: currentActorName,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewTasks((prev) => [...prev, newTask]);
      pushPreviewActivity(newTask.id, newTask.title, 'created', `Added to ${STATUS_LABELS[input.status]}`);
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await createTaskInFirestore(cloudBoard.id, user, {
        ...input,
        assigneeUid: '',
        assigneeName: '',
        dueDate: '',
        description: '',
        position,
      });
    } catch (err) {
      setBannerError(
        isQuotaExceededError(err)
          ? 'Daily Firestore quota reached. Usage resets at midnight Pacific.'
          : 'Could not save task. Please check your connection and try again.'
      );
      throw err;
    }
  };

  const handleMoveTask = async (
    taskId: string,
    targetStatus: TaskStatus,
    targetIndex?: number
  ) => {
    const moving = activeTasks.find((t) => t.id === taskId);
    if (!moving) return;

    const { nextTasks, changedTasks } = computeReorder(
      activeTasks,
      taskId,
      targetStatus,
      targetIndex
    );
    if (changedTasks.length === 0) return;

    if (isPreviewMode) {
      setPreviewTasks(nextTasks);
      if (moving.status !== targetStatus) {
        pushPreviewActivity(
          moving.id,
          moving.title,
          'moved',
          `Moved from ${STATUS_LABELS[moving.status]} to ${STATUS_LABELS[targetStatus]}`
        );
      }
      return;
    }

    if (!user || !cloudBoard) return;
    const rollback = cloudTasks;
    setCloudTasks(nextTasks);
    try {
      await commitReorderInFirestore(
        cloudBoard.id,
        user,
        changedTasks,
        moving.title,
        moving.status,
        targetStatus,
        moving.id
      );
    } catch (err) {
      setCloudTasks(rollback);
      setBannerError(
        isQuotaExceededError(err)
          ? 'Daily Firestore quota reached. Usage resets at midnight Pacific.'
          : 'Could not move task. Changes were reverted.'
      );
    }
  };

  const handleQuickMove = (taskId: string, targetStatus: TaskStatus) => {
    void handleMoveTask(taskId, targetStatus);
  };

  const handleSaveTaskDetail = async (
    task: BoardTask,
    updates: {
      title: string;
      description: string;
      status: TaskStatus;
      priority: TaskPriority;
      category: TaskCategory;
      assigneeUid: string;
      assigneeName: string;
      dueDate: string;
    }
  ) => {
    const nextPosition =
      updates.status !== task.status
        ? getNextPositionForColumn(activeTasks, updates.status)
        : task.position;

    if (isPreviewMode) {
      setPreviewTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? {
                ...item,
                ...updates,
                position: nextPosition,
                updatedBy: currentActorUid,
                updatedByName: currentActorName,
                updatedAt: Date.now(),
              }
            : item
        )
      );
      pushPreviewActivity(
        task.id,
        updates.title,
        updates.status !== task.status ? 'moved' : 'updated',
        updates.status !== task.status
          ? `Moved from ${STATUS_LABELS[task.status]} to ${STATUS_LABELS[updates.status]}`
          : 'Updated task details'
      );
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await updateTaskInFirestore(cloudBoard.id, user, task.id, task.status, {
        ...updates,
        position: nextPosition,
      });
    } catch (err) {
      setBannerError(
        isQuotaExceededError(err)
          ? 'Daily Firestore quota reached. Usage resets at midnight Pacific.'
          : 'Could not save task changes. Please try again.'
      );
      throw err;
    }
  };

  const handleDeleteTask = async (task: BoardTask) => {
    if (isPreviewMode) {
      setPreviewTasks((prev) => prev.filter((item) => item.id !== task.id));
      pushPreviewActivity(
        task.id,
        task.title,
        'deleted',
        `Removed from ${STATUS_LABELS[task.status]}`
      );
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await deleteTaskInFirestore(cloudBoard.id, user, task);
    } catch (err) {
      setBannerError('Could not delete task. Only the owner or task creator can delete it.');
      throw err;
    }
  };

  const handleUpdateLinkAccess = async (access: LinkAccess) => {
    if (isPreviewMode) {
      setPreviewBoard((prev) => ({ ...prev, linkAccess: access, updatedAt: Date.now() }));
      return;
    }
    if (!user || !cloudBoard || !isOwner) return;
    try {
      await updateBoardSettings(cloudBoard.id, user.uid, { linkAccess: access });
    } catch {
      setBannerError('Could not update sharing settings.');
    }
  };

  const handleRemoveMember = async (memberUid: string) => {
    if (isPreviewMode || !user || !cloudBoard) return;
    try {
      await removeBoardMember(cloudBoard.id, memberUid);
      if (memberUid === user.uid) {
        setRequestedBoardId(null);
        syncUrlBoardParam(null);
      }
    } catch {
      setBannerError('Could not remove member from board.');
    }
  };

  // Drag-and-drop handlers
  const clearDragState = () => {
    draggedTaskRef.current = null;
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setDropTargetTaskId(null);
  };

  const handleCardDragStart = (taskId: string, e: DragEvent<HTMLElement>) => {
    draggedTaskRef.current = taskId;
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleCardDragOver = (targetTaskId: string, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dropTargetTaskId !== targetTaskId) {
      setDropTargetTaskId(targetTaskId);
    }
  };

  const handleCardDrop = (
    targetTaskId: string,
    targetStatus: TaskStatus,
    e: DragEvent<HTMLElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const movingId = draggedTaskRef.current || e.dataTransfer.getData('text/plain');
    clearDragState();
    if (!movingId || movingId === targetTaskId) return;

    const fullColumn = groupTasksByStatus(activeTasks)[targetStatus];
    const targetIdx = fullColumn.findIndex((t) => t.id === targetTaskId);
    void handleMoveTask(movingId, targetStatus, targetIdx >= 0 ? targetIdx : undefined);
  };

  const handleColumnDragOver = (status: TaskStatus, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  };

  const handleColumnDragLeave = (status: TaskStatus) => {
    if (dragOverColumn === status) {
      setDragOverColumn(null);
    }
  };

  const handleColumnDrop = (status: TaskStatus, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    const movingId = draggedTaskRef.current || e.dataTransfer.getData('text/plain');
    clearDragState();
    if (!movingId) return;
    void handleMoveTask(movingId, status);
  };

  const showSignedOutSharedGate =
    authReady && !user && Boolean(requestedBoardId) && !dismissSharedSignInGate;

  const canDeleteSelected = selectedTask
    ? isPreviewMode || isOwner || selectedTask.createdBy === user?.uid
    : false;

  const isFilteredEmpty = hasActiveFilters(filters);

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-slate-900 flex flex-col">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenShare={() => setShareOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-6">
        {/* Global error / auth feedback */}
        {(authError || bannerError) && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span className="flex-1">{authError ?? bannerError}</span>
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setBannerError(null);
              }}
              className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Signed-out banner inviting user to save & collaborate live */}
        {authReady && isPreviewMode && !showSignedOutSharedGate && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <p className="text-sm font-medium text-slate-900">
                Preview mode
              </p>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300">
                ·
              </span>
              <p className="text-xs text-slate-500">
                Drag cards and test filters below. Sign in with Google to save changes and share a live link.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignIn}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {/* Signed-out gate when opening a teammate's shared board link */}
        {showSignedOutSharedGate ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">
              Open shared project board
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Sign in with your Google account to view and update tasks alongside your teammates on this board.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                Sign in with Google
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setDismissSharedSignInGate(true)}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Explore preview board instead
              </button>
            </div>
          </section>
        ) : !isPreviewMode && boardLoadStatus === 'loading' ? (
          <div className="space-y-4">
            <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200/80" />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {[1, 2, 3].map((col) => (
                <div key={col} className="h-[460px] animate-pulse rounded-xl bg-slate-200/60" />
              ))}
            </div>
          </div>
        ) : !isPreviewMode && boardLoadStatus === 'needs_join' && pendingJoinBoard ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">
              Join “{pendingJoinBoard.title}”
            </h1>
            {pendingJoinBoard.description && (
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {pendingJoinBoard.description}
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Joining lets you add tasks, drag cards across columns, and see teammate updates live.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={joiningBoard}
                onClick={handleJoinPendingBoard}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {joiningBoard ? 'Joining...' : 'Join board'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRequestedBoardId(null);
                  syncUrlBoardParam(null);
                }}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Go to my boards
              </button>
            </div>
          </section>
        ) : !isPreviewMode && (boardLoadStatus === 'restricted' || boardLoadStatus === 'not_found') ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center">
            <h1 className="text-lg font-semibold text-slate-900">
              {boardLoadStatus === 'not_found' ? 'Board not found' : 'Access restricted'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {boardLoadStatus === 'not_found'
                ? 'This shared board link may be incorrect or the board was deleted.'
                : 'The board owner has restricted access to existing members only.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setRequestedBoardId(null);
                syncUrlBoardParam(null);
                if (boardRefs.length === 0) setBoardLoadStatus('no_boards');
              }}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              {boardRefs.length > 0 ? 'Open my boards' : 'Create a new board'}
            </button>
          </section>
        ) : !isPreviewMode && boardLoadStatus === 'no_boards' ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-7">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <FolderKanban className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">
              Create your first board
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Set up three draggable columns (To Do, In Progress, Done) and get a link to share with your team.
            </p>
            <form onSubmit={handleCreateFirstBoard} className="mt-5 space-y-4">
              <div>
                <label htmlFor="first-board-name" className="block text-xs font-medium text-slate-700">
                  Board name
                </label>
                <input
                  id="first-board-name"
                  type="text"
                  maxLength={FIELD_LIMITS.boardTitleMax}
                  value={firstBoardTitle}
                  onChange={(e) => setFirstBoardTitle(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={firstBoardSeed}
                  onChange={(e) => setFirstBoardSeed(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                />
                Include sample tasks to start faster
              </label>
              <button
                type="submit"
                disabled={creatingFirstBoard}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {creatingFirstBoard ? 'Creating board...' : 'Create board'}
              </button>
            </form>
            <div className="mt-5 border-t border-slate-100 pt-4 flex items-center justify-between text-xs text-slate-500">
              <span className="truncate">{user?.displayName || user?.email}</span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </section>
        ) : activeBoard ? (
          <>
            {/* Workspace board header row */}
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 truncate">
                    {activeBoard.title}
                  </h1>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs text-slate-500 whitespace-nowrap">
                    {activeBoard.linkAccess === 'open'
                      ? 'Shared link open'
                      : 'Members only'}
                  </span>
                </div>
                {activeBoard.description && (
                  <p className="mt-1 max-w-2xl text-sm text-slate-600">
                    {activeBoard.description}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {/* Team avatar row (unclipped initials) */}
                <div className="flex items-center gap-1.5" aria-label="Board members">
                  {activeMembers.slice(0, 4).map((member) => (
                    <span key={member.uid} title={member.displayName} className="inline-flex">
                      <Avatar name={member.displayName} photoURL={member.photoURL} size="sm" />
                    </span>
                  ))}
                  {activeMembers.length > 4 && (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 font-mono text-[10px] font-medium text-slate-700">
                      +{activeMembers.length - 4}
                    </span>
                  )}
                </div>

                {!isPreviewMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => setBoardsModalOpen(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                      Boards
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      aria-label="Sign out"
                      title={`Signed in as ${currentActorName} — click to sign out`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign out
                    </button>
                  </>
                )}
              </div>
            </div>

            {activeView === 'board' && (
              <div className="space-y-4">
                <FilterBar
                  filters={filters}
                  onChange={setFilters}
                  assignees={assignees}
                  visibleCount={filteredTasks.length}
                  totalCount={activeTasks.length}
                  canFilterMine={Boolean(currentActorUid)}
                />

                {/* Three Draggable Columns */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5 items-stretch">
                  {BOARD_COLUMNS.map((column) => (
                    <BoardColumn
                      key={column.id}
                      column={column}
                      tasks={groupedTasks[column.id]}
                      isFilteredEmpty={isFilteredEmpty}
                      draggedTaskId={draggedTaskId}
                      isColumnDragOver={dragOverColumn === column.id}
                      dropTargetTaskId={dropTargetTaskId}
                      onCardDragStart={handleCardDragStart}
                      onCardDragEnd={clearDragState}
                      onCardDragOver={handleCardDragOver}
                      onCardDrop={handleCardDrop}
                      onColumnDragOver={handleColumnDragOver}
                      onColumnDragLeave={handleColumnDragLeave}
                      onColumnDrop={handleColumnDrop}
                      onOpenDetail={(task) => setSelectedTaskId(task.id)}
                      onQuickMove={handleQuickMove}
                      onCreateTask={handleCreateTask}
                    />
                  ))}
                </div>
              </div>
            )}

            {activeView === 'activity' && (
              <ActivityView items={activeActivity} loading={!isPreviewMode && activityLoading} />
            )}

            {activeView === 'members' && (
              <MembersView
                members={activeMembers}
                tasks={activeTasks}
                currentUserId={currentActorUid}
                isOwner={isOwner}
                isPreviewMode={isPreviewMode}
                onOpenShare={() => setShareOpen(true)}
                onRemoveMember={handleRemoveMember}
              />
            )}
          </>
        ) : null}
      </main>

      {/* Modals & Drawers */}
      <TaskDetailDrawer
        task={selectedTask}
        members={activeMembers}
        canDelete={canDeleteSelected}
        onClose={() => setSelectedTaskId(null)}
        onSave={handleSaveTaskDetail}
        onDelete={handleDeleteTask}
      />

      {activeBoard && (
        <ShareModal
          open={shareOpen}
          board={activeBoard}
          members={activeMembers}
          shareUrl={shareUrl}
          isPreviewMode={isPreviewMode}
          isOwner={isOwner}
          onClose={() => setShareOpen(false)}
          onUpdateLinkAccess={handleUpdateLinkAccess}
          onSignIn={handleSignIn}
        />
      )}

      {!isPreviewMode && (
        <BoardSwitcherModal
          open={boardsModalOpen}
          boardRefs={boardRefs}
          activeBoardId={requestedBoardId}
          onClose={() => setBoardsModalOpen(false)}
          onSelectBoard={(boardId) => {
            setRequestedBoardId(boardId);
            syncUrlBoardParam(boardId);
            setActiveView('board');
          }}
          onCreateBoard={handleCreateBoard}
        />
      )}
    </div>
  );
}
