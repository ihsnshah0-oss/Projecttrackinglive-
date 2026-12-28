import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Check,
  FolderKanban,
  LayoutTemplate,
  Link2,
  LogOut,
  Plus,
  Settings,
  Upload,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ActionToast, type ToastAction } from './components/ActionToast';
import { ActivityView } from './components/ActivityView';
import { Avatar } from './components/Avatar';
import { BoardColumn } from './components/BoardColumn';
import { BoardProgressBar } from './components/BoardProgressBar';
import { BoardSettingsDrawer } from './components/BoardSettingsDrawer';
import { BoardSwitcherModal } from './components/BoardSwitcherModal';
import { BulkActionBar } from './components/BulkActionBar';
import { CalendarView } from './components/CalendarView';
import { CommandPalette } from './components/CommandPalette';
import { ExportMenu } from './components/ExportMenu';
import { FilterBar } from './components/FilterBar';
import { GuidedTour } from './components/GuidedTour';
import { ImportModal } from './components/ImportModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { ListView } from './components/ListView';
import { MembersView } from './components/MembersView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ReminderBanner } from './components/ReminderBanner';
import { ShareModal } from './components/ShareModal';
import { SplashScreen } from './components/SplashScreen';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { TemplatesModal } from './components/TemplatesModal';
import { TopBar, type AppView } from './components/TopBar';
import { WelcomeModal } from './components/WelcomeModal';
import { WidgetPreviewView } from './components/WidgetPreviewView';
import {
  addTaskCommentInFirestore,
  bulkArchiveTasksInFirestore,
  bulkAssignTasksInFirestore,
  bulkDeleteTasksInFirestore,
  bulkMoveTasksInFirestore,
  commitReorderInFirestore,
  restoreTasksInFirestore,
  createBoardInFirestore,
  createTaskInFirestore,
  deleteBoardInFirestore,
  deleteTaskCommentInFirestore,
  deleteTaskInFirestore,
  fetchBoard,
  fetchBoardMember,
  joinOpenBoard,
  removeBoardMember,
  setTaskArchivedInFirestore,
  subscribeBoard,
  subscribeBoardActivity,
  subscribeBoardMembers,
  subscribeBoardTasks,
  subscribeTaskComments,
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
  ColumnDef,
  LinkAccess,
  SortMode,
  SubtaskItem,
  TaskCategory,
  TaskComment,
  TaskFilterState,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
  TaskTemplate,
} from './types/board';
import { FIELD_LIMITS } from './types/board';
import { triggerBoardExport, type ExportFormat } from './utils/boardExport';
import type { ParsedBoardImport } from './utils/boardImport';
import {
  buildTaskInputFromTemplate,
  getBoardCategories,
  getBoardColumns,
  getBoardTemplates,
  getColumnTitle,
  getDefaultColumnId,
  getDoneColumnId,
  getInProgressColumnId,
} from './utils/boardStructure';
import {
  BOARD_THEMES,
  applyThemeToDocument,
  formatTaskClipboardText,
  isDarkTheme,
  persistTheme,
  readStoredTheme,
  shouldIgnoreGlobalShortcut,
  toggleDayNightTheme,
  type BoardTheme,
} from './utils/theme';
import type { CommandItem } from './utils/commandPalette';
import {
  buildPreviewShareUrl,
  createPreviewRoomId,
  createSimulatedTeammateUpdate,
  getPreviewRoomStorageKey,
  loadPreviewRoomSnapshot,
  PREVIEW_ROOM_PARAM,
  readPreviewRoomFromSearch,
  savePreviewRoomSnapshot,
  type PreviewSyncPayload,
} from './utils/previewSync';
import { hasSeenTour, markTourSeen } from './utils/tour';
import { getSignInErrorMessage } from './utils/authErrors';
import { getNextToggleStatus } from './utils/widget';
import {
  FRESH_OWNER_UID,
  createEmptyFreshWorkspace,
  createLocalOwnerMember,
  loadLocalBoardsStore,
  saveLocalBoardsStore,
  toLocalBoardRefs,
  type FreshWorkspaceSnapshot,
  type LocalBoardsStore,
} from './utils/freshWorkspace';
import {
  createNextRecurringTask,
  normalizeRecurrence,
  shouldSpawnNextOccurrence,
} from './utils/recurrence';
import {
  REMINDER_SNOOZE_KEY,
  getBrowserNotificationPermission,
  getDueReminders,
  maybeSendUrgentNotification,
  readStoredString,
  requestBrowserNotificationPermission,
  writeStoredString,
} from './utils/reminders';
import {
  filterTasksAfterClearArchive,
  filterTasksAfterClearColumn,
  filterTasksByIds,
  popUndoEntry,
  pushUndoEntry,
  restoreRemovedTasks,
  type UndoEntry,
} from './utils/undoStack';
import {
  buildShareUrl,
  computeReorder,
  createSafeId,
  duplicateTaskDraft,
  filterTasks,
  getArchivedTasks,
  getBoardProgress,
  getNextPositionForColumn,
  getTodayDateString,
  getUniqueAssignees,
  groupTasksByStatus,
  hasActiveFilters,
  readBoardIdFromSearch,
  readViewStateFromSearch,
  sortTasks,
  validateBoardTitle,
} from './utils/boardLogic';
import {
  DEMO_BOARD_ID,
  createDemoActivity,
  createDemoBoard,
  createDemoComments,
  createDemoMembers,
  createDemoTasks,
} from './utils/demoData';

type BoardLoadStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'needs_join'
  | 'restricted'
  | 'not_found'
  | 'no_boards';

export default function App() {
  const initialViewState = useMemo(() => readViewStateFromSearch(window.location.search), []);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>(() => {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    if (
      viewParam === 'widget' ||
      viewParam === 'calendar' ||
      viewParam === 'list' ||
      viewParam === 'activity' ||
      viewParam === 'members'
    ) {
      return viewParam;
    }
    return 'board';
  });
  const [requestedBoardId, setRequestedBoardId] = useState<string | null>(() =>
    readBoardIdFromSearch(window.location.search)
  );
  const [dismissSharedSignInGate, setDismissSharedSignInGate] = useState(false);
  const [launchPhase, setLaunchPhase] = useState<'splash' | 'choose' | 'ready'>('splash');
  const [guestMode, setGuestMode] = useState<'fresh' | 'demo'>('fresh');
  const pendingActionNewRef = useRef<boolean>(
    new URLSearchParams(window.location.search).get('action') === 'new'
  );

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
  const [cloudComments, setCloudComments] = useState<TaskComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);

  // First-board onboarding form
  const [firstBoardTitle, setFirstBoardTitle] = useState('Team Launch Board');
  const [firstBoardSeed, setFirstBoardSeed] = useState(true);
  const [creatingFirstBoard, setCreatingFirstBoard] = useState(false);

  // Multi-board local-only workspace state (saved automatically in this browser, completely separate from cloud)
  const [localStore, setLocalStore] = useState<LocalBoardsStore>(() => loadLocalBoardsStore());
  const [freshMembers] = useState<BoardMember[]>(() => [createLocalOwnerMember()]);
  const freshSaveTimerRef = useRef<number | null>(null);

  const activeLocalSnap = useMemo<FreshWorkspaceSnapshot>(
    () =>
      localStore.boards.find((b) => b.board.id === localStore.activeBoardId) ??
      localStore.boards[0],
    [localStore]
  );
  const localBoardRefs = useMemo(() => toLocalBoardRefs(localStore), [localStore]);
  const freshBoard = activeLocalSnap.board;
  const freshTasks = activeLocalSnap.tasks;
  const freshComments = activeLocalSnap.comments;
  const freshActivity = activeLocalSnap.activity;

  // Unique preview room ID & local preview state (demo mode, synced across tabs!)
  const [previewRoomId, setPreviewRoomId] = useState<string>(
    () => readPreviewRoomFromSearch(window.location.search) ?? createPreviewRoomId()
  );
  const initialRoomSnapshot = useMemo(
    () => loadPreviewRoomSnapshot(previewRoomId),
    [previewRoomId]
  );
  const [previewBoard, setPreviewBoard] = useState<Board>(
    () => initialRoomSnapshot?.board ?? createDemoBoard()
  );
  const [previewMembers] = useState<BoardMember[]>(() => createDemoMembers());
  const [previewTasks, setPreviewTasks] = useState<BoardTask[]>(
    () => initialRoomSnapshot?.tasks ?? createDemoTasks()
  );
  const [previewComments, setPreviewComments] = useState<Record<string, TaskComment[]>>(() =>
    createDemoComments()
  );
  const [previewActivity, setPreviewActivity] = useState<BoardActivity[]>(
    () => initialRoomSnapshot?.activity ?? createDemoActivity()
  );
  const tabSenderIdRef = useRef<string>(createSafeId('tab'));
  const applyingRemoteSyncRef = useRef<boolean>(false);
  const simTickRef = useRef<number>(0);

  // UI controls (initialized from URL params!)
  const [filters, setFilters] = useState<TaskFilterState>(initialViewState.filters);
  const [sortMode, setSortMode] = useState<SortMode>(initialViewState.sortMode);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [boardsModalOpen, setBoardsModalOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const [reminderSnoozedDate, setReminderSnoozedDate] = useState<string>(() =>
    readStoredString(REMINDER_SNOOZE_KEY)
  );
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [theme, setTheme] = useState<BoardTheme>(() => readStoredTheme());
  const [copiedTask, setCopiedTask] = useState<BoardTask | null>(null);
  const [focusedColumn, setFocusedColumn] = useState<TaskStatus | null>(null);
  const [composerSignals, setComposerSignals] = useState<Record<TaskStatus, number>>({
    todo: 0,
    in_progress: 0,
    done: 0,
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);
  const [boardLinkCopied, setBoardLinkCopied] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Drag state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [dropTargetTaskId, setDropTargetTaskId] = useState<string | null>(null);
  const draggedTaskRef = useRef<string | null>(null);
  const previewChannelRef = useRef<BroadcastChannel | null>(null);
  const previewSaveTimerRef = useRef<number | null>(null);
  const undoStackRef = useRef<UndoEntry[]>([]);

  useEffect(() => {
    applyThemeToDocument(theme);
    persistTheme(theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (freshSaveTimerRef.current !== null) window.clearTimeout(freshSaveTimerRef.current);
    };
  }, []);

  // Honor Android PWA launcher shortcut (?action=new) only after splash/welcome finishes
  useEffect(() => {
    if (launchPhase !== 'ready') return;
    if (!pendingActionNewRef.current) return;
    pendingActionNewRef.current = false;
    setActiveView('board');
    setFocusedColumn('todo');
    setComposerSignals((prev) => ({ ...prev, todo: prev.todo + 1 }));
  }, [launchPhase]);

  const isPreviewMode = !user;
  const isFreshMode = isPreviewMode && guestMode === 'fresh';
  const isDemoMode = isPreviewMode && guestMode === 'demo';

  const updateActiveLocalSnap = useCallback(
    (updater: (snap: FreshWorkspaceSnapshot) => FreshWorkspaceSnapshot) => {
      setLocalStore((prev) => ({
        ...prev,
        boards: prev.boards.map((snap) =>
          snap.board.id === prev.activeBoardId
            ? { ...updater(snap), updatedAt: Date.now() }
            : snap
        ),
      }));
    },
    []
  );

  const setFreshBoard = useCallback(
    (next: Board | ((prev: Board) => Board)) => {
      updateActiveLocalSnap((snap) => ({
        ...snap,
        board: typeof next === 'function' ? next(snap.board) : next,
      }));
    },
    [updateActiveLocalSnap]
  );

  const setFreshTasks = useCallback(
    (next: BoardTask[] | ((prev: BoardTask[]) => BoardTask[])) => {
      updateActiveLocalSnap((snap) => ({
        ...snap,
        tasks: typeof next === 'function' ? next(snap.tasks) : next,
      }));
    },
    [updateActiveLocalSnap]
  );

  const setFreshActivity = useCallback(
    (next: BoardActivity[] | ((prev: BoardActivity[]) => BoardActivity[])) => {
      updateActiveLocalSnap((snap) => ({
        ...snap,
        activity: typeof next === 'function' ? next(snap.activity) : next,
      }));
    },
    [updateActiveLocalSnap]
  );

  const setFreshComments = useCallback(
    (
      next:
        | Record<string, TaskComment[]>
        | ((prev: Record<string, TaskComment[]>) => Record<string, TaskComment[]>)
    ) => {
      updateActiveLocalSnap((snap) => ({
        ...snap,
        comments: typeof next === 'function' ? next(snap.comments) : next,
      }));
    },
    [updateActiveLocalSnap]
  );

  const setLocalBoard = isFreshMode ? setFreshBoard : setPreviewBoard;
  const setLocalTasks = isFreshMode ? setFreshTasks : setPreviewTasks;
  const setLocalActivity = isFreshMode ? setFreshActivity : setPreviewActivity;
  const setLocalComments = isFreshMode ? setFreshComments : setPreviewComments;

  // Auto-save multi-board local workspace to dedicated browser storage key
  useEffect(() => {
    if (!isFreshMode) return;
    if (freshSaveTimerRef.current !== null) {
      window.clearTimeout(freshSaveTimerRef.current);
    }
    freshSaveTimerRef.current = window.setTimeout(() => {
      freshSaveTimerRef.current = null;
      saveLocalBoardsStore(localStore);
    }, 180);
  }, [isFreshMode, localStore]);

  // Startup connection check & auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setBannerError(null);
      if (nextUser) {
        setAuthError(null);
        setDismissSharedSignInGate(false);
        setLaunchPhase((prev) => (prev === 'choose' ? 'ready' : prev));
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
        setCloudComments([]);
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

  // Keep URL query params synced with active board, filters, and sort mode
  const syncUrlParams = useCallback(
    (boardId: string | null, nextFilters: TaskFilterState, nextSort: SortMode) => {
      const url = new URL(window.location.href);
      if (boardId) {
        url.searchParams.set('board', boardId);
        url.searchParams.delete(PREVIEW_ROOM_PARAM);
      } else if (isDemoMode) {
        url.searchParams.delete('board');
        url.searchParams.set(PREVIEW_ROOM_PARAM, previewRoomId);
      } else {
        url.searchParams.delete('board');
        url.searchParams.delete(PREVIEW_ROOM_PARAM);
      }

      if (nextFilters.search.trim()) url.searchParams.set('q', nextFilters.search.trim().slice(0, 80));
      else url.searchParams.delete('q');

      if (nextFilters.quickFilter !== 'all') url.searchParams.set('qf', nextFilters.quickFilter);
      else url.searchParams.delete('qf');

      if (nextFilters.category !== 'all') url.searchParams.set('cat', nextFilters.category);
      else url.searchParams.delete('cat');

      if (nextFilters.assignee !== 'all') url.searchParams.set('asg', nextFilters.assignee.slice(0, 80));
      else url.searchParams.delete('asg');

      if (nextSort !== 'manual') url.searchParams.set('sort', nextSort);
      else url.searchParams.delete('sort');

      window.history.replaceState({}, '', url.toString());
    },
    [isDemoMode, previewRoomId]
  );

  useEffect(() => {
    if (launchPhase !== 'ready') return;
    syncUrlParams(isPreviewMode ? readBoardIdFromSearch(window.location.search) : requestedBoardId, filters, sortMode);
  }, [launchPhase, isPreviewMode, requestedBoardId, filters, sortMode, syncUrlParams]);

  // Cross-tab real-time sync for demo preview rooms (BroadcastChannel + localStorage fallback)
  useEffect(() => {
    if (!isDemoMode) return;
    const channelName = `syncboard-room-${previewRoomId}`;
    const storageKey = getPreviewRoomStorageKey(previewRoomId);

    const applyIncoming = (payload: PreviewSyncPayload | null) => {
      if (!payload || payload.roomId !== previewRoomId) return;
      if (payload.senderId === tabSenderIdRef.current) return;
      applyingRemoteSyncRef.current = true;
      setPreviewBoard(payload.board);
      setPreviewTasks(payload.tasks);
      setPreviewActivity(payload.activity);
      if (payload.lastSummary) {
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
        setToastMessage(payload.lastSummary);
        toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
      }
      window.setTimeout(() => {
        applyingRemoteSyncRef.current = false;
      }, 0);
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(channelName);
      previewChannelRef.current = channel;
      channel.onmessage = (event: MessageEvent<PreviewSyncPayload>) => {
        applyIncoming(event.data);
      };
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey || !event.newValue) return;
      try {
        applyIncoming(JSON.parse(event.newValue) as PreviewSyncPayload);
      } catch {
        // Ignore malformed payloads
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      if (previewSaveTimerRef.current !== null) {
        window.clearTimeout(previewSaveTimerRef.current);
        previewSaveTimerRef.current = null;
      }
      channel?.close();
      if (previewChannelRef.current === channel) {
        previewChannelRef.current = null;
      }
      window.removeEventListener('storage', onStorage);
    };
  }, [isDemoMode, previewRoomId]);

  useEffect(() => {
    if (!isDemoMode) return;
    if (applyingRemoteSyncRef.current) return;
    const payload: PreviewSyncPayload = {
      roomId: previewRoomId,
      board: previewBoard,
      tasks: previewTasks,
      activity: previewActivity,
      updatedAt: Date.now(),
      senderId: tabSenderIdRef.current,
    };
    previewChannelRef.current?.postMessage(payload);
    if (previewSaveTimerRef.current !== null) {
      window.clearTimeout(previewSaveTimerRef.current);
    }
    previewSaveTimerRef.current = window.setTimeout(() => {
      previewSaveTimerRef.current = null;
      savePreviewRoomSnapshot(payload);
    }, 250);
  }, [isDemoMode, previewRoomId, previewBoard, previewTasks, previewActivity]);

  // Select default board when authenticated and no explicit ?board= param is set
  useEffect(() => {
    if (!user || !boardRefsLoaded) return;
    if (requestedBoardId) return;
    if (boardRefs.length > 0) {
      setRequestedBoardId(boardRefs[0].boardId);
    } else {
      setBoardLoadStatus('no_boards');
      setCloudBoard(null);
    }
  }, [user, boardRefsLoaded, requestedBoardId, boardRefs]);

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

  // Live comments listener only when a task drawer is open in cloud mode
  const cloudBoardId = cloudBoard?.id ?? null;
  useEffect(() => {
    if (isPreviewMode || !userUid || !cloudBoardId || !selectedTaskId) {
      setCloudComments([]);
      setCommentsLoading(false);
      return;
    }
    setCommentsLoading(true);
    const unsub = subscribeTaskComments(
      cloudBoardId,
      selectedTaskId,
      (items) => {
        setCloudComments(items);
        setCommentsLoading(false);
      },
      (err) => {
        console.error('Comments listener error:', err);
        setCommentsLoading(false);
      }
    );
    return unsub;
  }, [isPreviewMode, userUid, cloudBoardId, selectedTaskId]);

  const activeBoard = isFreshMode ? freshBoard : isDemoMode ? previewBoard : cloudBoard;
  const activeMembers = isFreshMode ? freshMembers : isDemoMode ? previewMembers : cloudMembers;
  const activeTasks = isFreshMode ? freshTasks : isDemoMode ? previewTasks : cloudTasks;
  const activeActivity = isFreshMode ? freshActivity : isDemoMode ? previewActivity : cloudActivity;
  const isOwner = isFreshMode
    ? true
    : isDemoMode
      ? false
      : Boolean(user && activeBoard && activeBoard.ownerId === user.uid);

  const boardColumns = useMemo(() => getBoardColumns(activeBoard), [activeBoard]);
  const boardCategories = useMemo(() => getBoardCategories(activeBoard), [activeBoard]);
  const boardTemplates = useMemo(() => getBoardTemplates(activeBoard), [activeBoard]);
  const columnIds = useMemo(() => boardColumns.map((c) => c.id), [boardColumns]);
  const doneColumnId = useMemo(() => getDoneColumnId(boardColumns), [boardColumns]);
  const defaultColumnId = useMemo(() => getDefaultColumnId(boardColumns), [boardColumns]);
  const inProgressColumnId = useMemo(
    () => getInProgressColumnId(boardColumns),
    [boardColumns]
  );

  const todayDateStr = useMemo(() => getTodayDateString(), []);
  const dueReminders = useMemo(
    () => getDueReminders(activeTasks, todayDateStr, doneColumnId),
    [activeTasks, todayDateStr, doneColumnId]
  );

  useEffect(() => {
    if (launchPhase !== 'ready' || !activeBoard) return;
    if (notificationPermission !== 'granted') return;
    maybeSendUrgentNotification(activeBoard.id, activeBoard.title, todayDateStr, dueReminders);
  }, [launchPhase, activeBoard, notificationPermission, todayDateStr, dueReminders]);

  const currentActorName = user
    ? user.displayName?.trim() || user.email?.split('@')[0] || 'Teammate'
    : isFreshMode
      ? 'You'
      : 'Hannah Lin';

  const currentActorUid = user ? user.uid : isFreshMode ? FRESH_OWNER_UID : 'demo_owner';

  const nonArchivedTasks = useMemo(
    () => activeTasks.filter((t) => !t.archived),
    [activeTasks]
  );
  const archivedTasks = useMemo(() => getArchivedTasks(activeTasks), [activeTasks]);
  const progress = useMemo(
    () => getBoardProgress(activeTasks, doneColumnId, inProgressColumnId),
    [activeTasks, doneColumnId, inProgressColumnId]
  );

  const filteredActiveTasks = useMemo(
    () => filterTasks(nonArchivedTasks, filters, currentActorUid, currentActorName),
    [nonArchivedTasks, filters, currentActorUid, currentActorName]
  );

  const groupedTasks = useMemo(
    () => groupTasksByStatus(filteredActiveTasks, sortMode, columnIds),
    [filteredActiveTasks, sortMode, columnIds]
  );

  const sortedListTasks = useMemo(
    () => sortTasks(filteredActiveTasks, sortMode),
    [filteredActiveTasks, sortMode]
  );

  const assignees = useMemo(() => getUniqueAssignees(activeTasks), [activeTasks]);
  const selectedTask = useMemo(
    () => activeTasks.find((t) => t.id === selectedTaskId) ?? null,
    [activeTasks, selectedTaskId]
  );
  const activeComments = selectedTask
    ? isFreshMode
      ? freshComments[selectedTask.id] ?? []
      : isDemoMode
        ? previewComments[selectedTask.id] ?? []
        : cloudComments
    : [];

  const shareUrl = useMemo(() => {
    if (isPreviewMode) {
      return buildPreviewShareUrl(
        window.location.origin,
        window.location.pathname,
        previewRoomId,
        filters,
        sortMode
      );
    }
    const boardId = activeBoard?.id ?? DEMO_BOARD_ID;
    return buildShareUrl(window.location.origin, window.location.pathname, boardId, filters, sortMode);
  }, [isPreviewMode, previewRoomId, activeBoard?.id, filters, sortMode]);

  // Auth actions
  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result.credential?.idToken;
        if (!idToken) throw new Error('No idToken received from Google sign-in');
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
      setShareOpen(false);
      setLaunchPhase('ready');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      console.error('Google sign-in failed:', code, err);
      const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
      setAuthError(getSignInErrorMessage(code, hostname));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        await FirebaseAuthentication.signOut().catch(() => {});
      }
      await signOut(auth);
      setRequestedBoardId(null);
      setActiveView('board');
      setSelectedTaskId(null);
      setSelectedTaskIds(new Set());
      setLaunchPhase('choose');
    } catch {
      setBannerError('Could not sign out. Please refresh the page.');
    }
  };

  // Board management (local boards & cloud boards stay strictly separate)
  const handleCreateBoard = async (input: {
    title: string;
    description: string;
    linkAccess: LinkAccess;
    seedSamples: boolean;
  }) => {
    if (isFreshMode) {
      const now = Date.now();
      const newId = createSafeId('local');
      const snap = createEmptyFreshWorkspace(now, {
        id: newId,
        title: input.title,
        description: input.description,
      });
      if (input.seedSamples) {
        snap.tasks = createDemoTasks().map((t) => ({
          ...t,
          id: createSafeId('tsk'),
          boardId: newId,
          assigneeUid: FRESH_OWNER_UID,
          assigneeName: 'You',
          createdBy: FRESH_OWNER_UID,
          updatedBy: FRESH_OWNER_UID,
          updatedByName: 'You',
        }));
      }
      setLocalStore((prev) => ({
        activeBoardId: newId,
        boards: [...prev.boards, snap],
      }));
      setSelectedTaskId(null);
      setSelectedTaskIds(new Set());
      setActiveView('board');
      return;
    }

    if (!user) return;
    const boardId = await createBoardInFirestore(user, input);
    setRequestedBoardId(boardId);
    setActiveView('board');
  };

  const handleDeleteLocalBoard = (boardId: string) => {
    if (!isFreshMode) return;
    setLocalStore((prev) => {
      if (prev.boards.length <= 1) return prev;
      const nextBoards = prev.boards.filter((b) => b.board.id !== boardId);
      const nextActiveId =
        prev.activeBoardId === boardId ? nextBoards[0].board.id : prev.activeBoardId;
      return { activeBoardId: nextActiveId, boards: nextBoards };
    });
    setSelectedTaskId(null);
    setSelectedTaskIds(new Set());
    showToast('Deleted local board');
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
      const boardId = pendingJoinBoard.id;
      setPendingJoinBoard(null);
      setRequestedBoardId(null);
      window.setTimeout(() => {
        setRequestedBoardId(boardId);
      }, 0);
    } catch {
      setBannerError('Could not join this board. Link sharing may have been restricted.');
    } finally {
      setJoiningBoard(false);
    }
  };

  const handleSaveBoardSettings = async (updates: {
    title: string;
    description: string;
    wipLimit: number;
    linkAccess: LinkAccess;
    columns?: ColumnDef[];
    categories?: TaskCategory[];
  }) => {
    const nextColumns = updates.columns ?? boardColumns;
    const validIds = new Set(nextColumns.map((c) => c.id));
    const fallbackStatus = nextColumns[0]?.id ?? 'todo';
    const orphanedTasks = updates.columns
      ? activeTasks.filter((t) => !validIds.has(t.status))
      : [];

    if (isPreviewMode) {
      setLocalBoard((prev) => ({ ...prev, ...updates, updatedAt: Date.now() }));
      if (orphanedTasks.length > 0) {
        setLocalTasks((prev) =>
          prev.map((t) =>
            !validIds.has(t.status)
              ? { ...t, status: fallbackStatus, updatedAt: Date.now() }
              : t
          )
        );
      }
      return;
    }
    if (!user || !cloudBoard || !isOwner) return;
    await updateBoardSettings(cloudBoard.id, user.uid, updates);
    if (orphanedTasks.length > 0) {
      await bulkMoveTasksInFirestore(
        cloudBoard.id,
        user,
        orphanedTasks.map((t) => ({ id: t.id, status: t.status })),
        fallbackStatus
      );
    }
  };

  const handleSaveTemplates = async (nextTemplates: TaskTemplate[]) => {
    if (isPreviewMode) {
      setLocalBoard((prev) => ({
        ...prev,
        templates: nextTemplates,
        updatedAt: Date.now(),
      }));
      return;
    }
    if (!user || !cloudBoard || !isOwner) return;
    await updateBoardSettings(cloudBoard.id, user.uid, { templates: nextTemplates });
  };

  const handleSaveAsTemplate = async (task: BoardTask) => {
    if (boardTemplates.length >= FIELD_LIMITS.maxTemplates) {
      showToast(`Template limit reached (${FIELD_LIMITS.maxTemplates})`);
      return;
    }
    const nextTemplate: TaskTemplate = {
      id: createSafeId('tpl'),
      name: task.title.slice(0, FIELD_LIMITS.templateNameMax),
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      category: task.category,
      dueOffsetDays: null,
      recurrence: normalizeRecurrence(task.recurrence),
      subtasks: (task.subtasks ?? []).map((s) => ({
        id: createSafeId('sub'),
        text: s.text,
        done: false,
      })),
    };
    await handleSaveTemplates([...boardTemplates, nextTemplate]);
    showToast(`Saved "${nextTemplate.name.slice(0, 24)}" as template`);
  };

  const handleUseTemplate = async (template: TaskTemplate) => {
    const taskInput = buildTaskInputFromTemplate(
      template,
      getTodayDateString(),
      columnIds,
      boardCategories
    );
    await handleCreateTask(taskInput);
    showToast(`Added task from "${template.name.slice(0, 24)}"`);
  };

  const handleImportTasks = async (
    parsed: ParsedBoardImport,
    mode: 'merge' | 'new_board'
  ) => {
    if (mode === 'new_board' && isFreshMode) {
      const now = Date.now();
      const newId = createSafeId('local');
      const snap = createEmptyFreshWorkspace(now, {
        id: newId,
        title: parsed.boardTitle || 'Imported Board',
        description: parsed.boardDescription || 'Imported from backup file.',
        columns: parsed.columns ?? boardColumns,
        categories: parsed.categories ?? boardCategories,
        templates: parsed.templates,
      });
      snap.tasks = parsed.tasks.map((t, idx) => ({
        ...t,
        id: createSafeId('tsk'),
        boardId: newId,
        position: (idx + 1) * 1000,
      }));
      setLocalStore((prev) => ({
        activeBoardId: newId,
        boards: [...prev.boards, snap],
      }));
      setActiveView('board');
      showToast(`Imported new board with ${snap.tasks.length} tasks`);
      return;
    }

    if (mode === 'new_board' && !isPreviewMode && user) {
      const newBoardId = await createBoardInFirestore(user, {
        title: parsed.boardTitle || 'Imported Board',
        description: parsed.boardDescription || 'Imported from backup file.',
        linkAccess: 'open',
        seedSamples: false,
        columns: parsed.columns ?? undefined,
        categories: parsed.categories ?? undefined,
        templates: parsed.templates,
      });
      if (parsed.tasks.length > 0) {
        await restoreTasksInFirestore(
          newBoardId,
          user,
          parsed.tasks.map((t, idx) => ({
            ...t,
            id: createSafeId('tsk'),
            boardId: newBoardId,
            position: (idx + 1) * 1000,
          })),
          `Imported ${parsed.tasks.length} tasks`
        );
      }
      setRequestedBoardId(newBoardId);
      setActiveView('board');
      showToast(`Imported new board with ${parsed.tasks.length} tasks`);
      return;
    }

    // Merge into current board
    if (isPreviewMode) {
      if (parsed.columns || parsed.categories || parsed.templates.length > 0) {
        setLocalBoard((prev) => ({
          ...prev,
          ...(parsed.columns && activeTasks.length === 0 ? { columns: parsed.columns } : {}),
          ...(parsed.categories
            ? {
                categories: Array.from(
                  new Set([...getBoardCategories(prev), ...parsed.categories])
                ).slice(0, FIELD_LIMITS.maxCategories),
              }
            : {}),
          ...(parsed.templates.length > 0
            ? {
                templates: [...getBoardTemplates(prev), ...parsed.templates].slice(
                  0,
                  FIELD_LIMITS.maxTemplates
                ),
              }
            : {}),
          updatedAt: Date.now(),
        }));
      }
      const nextTasks = parsed.tasks.map((t, idx) => ({
        ...t,
        id: createSafeId('tsk'),
        boardId: activeBoard?.id ?? freshBoard.id,
        position: getNextPositionForColumn(activeTasks, t.status) + idx * 1000,
      }));
      setLocalTasks((prev) => [...prev, ...nextTasks]);
      pushPreviewActivity(
        '',
        '',
        'created',
        `Imported ${nextTasks.length} ${nextTasks.length === 1 ? 'task' : 'tasks'}`
      );
      showToast(`Imported ${nextTasks.length} ${nextTasks.length === 1 ? 'task' : 'tasks'}`);
      return;
    }

    if (!user || !cloudBoard) return;
    await restoreTasksInFirestore(
      cloudBoard.id,
      user,
      parsed.tasks.map((t, idx) => ({
        ...t,
        id: createSafeId('tsk'),
        boardId: cloudBoard.id,
        position: getNextPositionForColumn(activeTasks, t.status) + idx * 1000,
      })),
      `Imported ${parsed.tasks.length} tasks`
    );
    showToast(`Imported ${parsed.tasks.length} ${parsed.tasks.length === 1 ? 'task' : 'tasks'}`);
  };

  const handleDeleteBoard = async () => {
    if (isPreviewMode || !user || !cloudBoard || !isOwner) return;
    await deleteBoardInFirestore(cloudBoard.id, user.uid);
    setSelectedTaskId(null);
    setRequestedBoardId(null);
    setActiveView('board');
  };

  const handleExportBoard = (format: ExportFormat) => {
    if (!activeBoard) return;
    triggerBoardExport(activeBoard, activeTasks, format);
  };

  const handleUpdateLinkAccess = async (access: LinkAccess) => {
    if (isPreviewMode) {
      setLocalBoard((prev) => ({ ...prev, linkAccess: access, updatedAt: Date.now() }));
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
      }
    } catch {
      setBannerError('Could not remove member from board.');
    }
  };

  // Activity helper for local (fresh / demo) modes
  const pushPreviewActivity = (
    taskId: string,
    taskTitle: string,
    action: BoardActivity['action'],
    detail: string
  ) => {
    const boardId = isFreshMode ? freshBoard.id : DEMO_BOARD_ID;
    setLocalActivity((prev) => [
      {
        id: createSafeId('act'),
        boardId,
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
    dueDate?: string;
    description?: string;
    recurrence?: TaskRecurrence;
    subtasks?: SubtaskItem[];
  }) => {
    const position = getNextPositionForColumn(activeTasks, input.status);
    const colLabel = getColumnTitle(boardColumns, input.status);
    if (isPreviewMode) {
      const now = Date.now();
      const targetBoard = isFreshMode ? freshBoard : previewBoard;
      const newTask: BoardTask = {
        id: createSafeId('tsk'),
        boardId: targetBoard.id,
        title: input.title,
        description: input.description ?? '',
        status: input.status,
        priority: input.priority,
        category: input.category,
        assigneeUid: currentActorUid,
        assigneeName: currentActorName,
        dueDate: input.dueDate ?? '',
        position,
        blocked: false,
        blockedReason: '',
        archived: false,
        recurrence: normalizeRecurrence(input.recurrence),
        subtasks: input.subtasks ?? [],
        createdBy: currentActorUid,
        updatedBy: currentActorUid,
        updatedByName: currentActorName,
        createdAt: now,
        updatedAt: now,
      };
      setLocalTasks((prev) => [...prev, newTask]);
      pushPreviewActivity(newTask.id, newTask.title, 'created', `Added to ${colLabel}`);
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await createTaskInFirestore(cloudBoard.id, user, {
        ...input,
        assigneeUid: '',
        assigneeName: '',
        dueDate: input.dueDate ?? '',
        description: input.description ?? '',
        recurrence: normalizeRecurrence(input.recurrence),
        subtasks: input.subtasks ?? [],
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

  const spawnRecurringCopy = async (source: BoardTask, baseTasks: BoardTask[]) => {
    const nextPos = getNextPositionForColumn(baseTasks, defaultColumnId);
    const nextCopy = createNextRecurringTask(
      source,
      createSafeId('tsk'),
      defaultColumnId,
      nextPos,
      currentActorUid,
      currentActorName,
      getTodayDateString()
    );
    if (isPreviewMode) {
      setLocalTasks((prev) => [...prev, nextCopy]);
      pushPreviewActivity(
        nextCopy.id,
        nextCopy.title,
        'created',
        `Created next ${nextCopy.recurrence} copy`
      );
      return nextCopy;
    }
    if (!user || !cloudBoard) return null;
    await createTaskInFirestore(
      cloudBoard.id,
      user,
      {
        title: nextCopy.title,
        description: nextCopy.description,
        status: nextCopy.status,
        priority: nextCopy.priority,
        category: nextCopy.category,
        assigneeUid: nextCopy.assigneeUid,
        assigneeName: nextCopy.assigneeName,
        dueDate: nextCopy.dueDate,
        blocked: false,
        blockedReason: '',
        recurrence: nextCopy.recurrence,
        subtasks: nextCopy.subtasks,
        position: nextCopy.position,
      },
      'created',
      `Created next ${nextCopy.recurrence} copy`
    );
    return nextCopy;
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
      targetIndex,
      columnIds
    );
    if (changedTasks.length === 0) return;

    const prevSnapshot = { status: moving.status, position: moving.position };
    const targetLabel = getColumnTitle(boardColumns, targetStatus);
    const shouldSpawn = shouldSpawnNextOccurrence(
      moving.status,
      targetStatus,
      moving.recurrence,
      doneColumnId
    );

    if (isPreviewMode) {
      setLocalTasks(nextTasks);
      if (moving.status !== targetStatus) {
        pushPreviewActivity(
          moving.id,
          moving.title,
          'moved',
          `Moved from ${getColumnTitle(boardColumns, moving.status)} to ${targetLabel}`
        );
        if (shouldSpawn) {
          const spawned = await spawnRecurringCopy(moving, nextTasks);
          showToast(
            `Moved to ${targetLabel} · Created next ${moving.recurrence} copy${
              spawned?.dueDate ? ` (${spawned.dueDate})` : ''
            }`
          );
        } else {
          const undoAction = () => {
            setLocalTasks((prev) =>
              prev.map((item) =>
                item.id === moving.id
                  ? { ...item, status: prevSnapshot.status, position: prevSnapshot.position }
                  : item
              )
            );
          };
          const undoId = pushUndo(`Moved "${moving.title.slice(0, 24)}"`, undoAction);
          showToast(`Moved to ${targetLabel}`, {
            label: 'Undo',
            onClick: () => {
              void consumeUndo(undoId, undoAction);
            },
          });
        }
      }
      return;
    }

    if (!user || !cloudBoard) return;
    const rollback = cloudTasks;
    setCloudTasks(nextTasks);
    if (moving.status !== targetStatus && !shouldSpawn) {
      const undoAction = () => {
        void handleMoveTask(moving.id, prevSnapshot.status);
      };
      const undoId = pushUndo(`Moved "${moving.title.slice(0, 24)}"`, undoAction);
      showToast(`Moved to ${targetLabel}`, {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
    }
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
      if (shouldSpawn) {
        const spawned = await spawnRecurringCopy(moving, nextTasks);
        showToast(
          `Moved to ${targetLabel} · Created next ${moving.recurrence} copy${
            spawned?.dueDate ? ` (${spawned.dueDate})` : ''
          }`
        );
      }
    } catch (err) {
      setCloudTasks(rollback);
      setToastMessage(null);
      setToastAction(null);
      setBannerError(
        isQuotaExceededError(err)
          ? 'Daily Firestore quota reached. Usage resets at midnight Pacific.'
          : 'Could not move task. Changes were reverted.'
      );
    }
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
      blocked: boolean;
      blockedReason: string;
      archived: boolean;
      recurrence?: TaskRecurrence;
      subtasks: SubtaskItem[];
    }
  ) => {
    const nextPosition =
      updates.status !== task.status
        ? getNextPositionForColumn(activeTasks, updates.status)
        : task.position;
    const nextRecurrence = normalizeRecurrence(updates.recurrence ?? task.recurrence);
    const shouldSpawn = shouldSpawnNextOccurrence(
      task.status,
      updates.status,
      nextRecurrence,
      doneColumnId
    );
    const mergedSource: BoardTask = {
      ...task,
      ...updates,
      recurrence: nextRecurrence,
    };

    if (isPreviewMode) {
      setLocalTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? {
                ...item,
                ...updates,
                recurrence: nextRecurrence,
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
          ? `Moved from ${getColumnTitle(boardColumns, task.status)} to ${getColumnTitle(boardColumns, updates.status)}`
          : updates.blocked
            ? 'Updated details (marked blocked)'
            : 'Updated task details'
      );
      if (shouldSpawn) {
        const spawned = await spawnRecurringCopy(mergedSource, activeTasks);
        showToast(
          `Marked Done · Created next ${nextRecurrence} copy${
            spawned?.dueDate ? ` (${spawned.dueDate})` : ''
          }`
        );
      }
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await updateTaskInFirestore(cloudBoard.id, user, task.id, task.status, {
        ...updates,
        recurrence: nextRecurrence,
        position: nextPosition,
      });
      if (shouldSpawn) {
        const spawned = await spawnRecurringCopy(mergedSource, activeTasks);
        showToast(
          `Marked Done · Created next ${nextRecurrence} copy${
            spawned?.dueDate ? ` (${spawned.dueDate})` : ''
          }`
        );
      }
    } catch (err) {
      setBannerError(
        isQuotaExceededError(err)
          ? 'Daily Firestore quota reached. Usage resets at midnight Pacific.'
          : 'Could not save task changes. Please try again.'
      );
      throw err;
    }
  };

  const handleDuplicateTask = async (task: BoardTask) => {
    const position = getNextPositionForColumn(activeTasks, task.status);
    const colLabel = getColumnTitle(boardColumns, task.status);
    if (isPreviewMode) {
      const dup = duplicateTaskDraft(
        task,
        createSafeId('tsk'),
        currentActorUid,
        currentActorName,
        position
      );
      setLocalTasks((prev) => [...prev, dup]);
      pushPreviewActivity(dup.id, dup.title, 'duplicated', `Copied into ${colLabel}`);
      return;
    }

    if (!user || !cloudBoard) return;
    const draft = duplicateTaskDraft(
      task,
      createSafeId('tsk'),
      user.uid,
      currentActorName,
      position
    );
    await createTaskInFirestore(
      cloudBoard.id,
      user,
      {
        title: draft.title,
        description: draft.description,
        status: draft.status,
        priority: draft.priority,
        category: draft.category,
        assigneeUid: draft.assigneeUid,
        assigneeName: draft.assigneeName,
        dueDate: draft.dueDate,
        blocked: draft.blocked,
        blockedReason: draft.blockedReason,
        recurrence: normalizeRecurrence(draft.recurrence),
        subtasks: draft.subtasks,
        position: draft.position,
      },
      'duplicated',
      `Copied into ${colLabel}`
    );
  };

  const showToast = useCallback((message: string, action?: ToastAction | null) => {
    setToastMessage(message);
    setToastAction(action ?? null);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    const delay = action ? 6000 : 2400;
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      setToastAction(null);
    }, delay);
  }, []);

  const pushUndo = useCallback((label: string, undo: () => Promise<void> | void) => {
    const id = createSafeId('und');
    undoStackRef.current = pushUndoEntry(undoStackRef.current, { id, label, undo });
    return id;
  }, []);

  const consumeUndo = useCallback(
    async (id: string, fallbackUndo: () => Promise<void> | void) => {
      const idx = undoStackRef.current.findIndex((entry) => entry.id === id);
      const entry = idx >= 0 ? undoStackRef.current[idx] : null;
      if (idx >= 0) {
        undoStackRef.current = undoStackRef.current.filter((e) => e.id !== id);
      }
      setToastMessage(null);
      setToastAction(null);
      try {
        await (entry ? entry.undo() : fallbackUndo());
        showToast(entry ? `Undid: ${entry.label}` : 'Undid last action');
      } catch {
        setBannerError('Could not undo that action.');
      }
    },
    [showToast]
  );

  const handleUndoLastAction = useCallback(async () => {
    const { entry, rest } = popUndoEntry(undoStackRef.current);
    if (!entry) {
      showToast('Nothing to undo');
      return;
    }
    undoStackRef.current = rest;
    setToastMessage(null);
    setToastAction(null);
    try {
      await entry.undo();
      showToast(`Undid: ${entry.label}`);
    } catch {
      setBannerError('Could not undo the last action.');
    }
  }, [showToast]);

  const handleClearFilters = useCallback(() => {
    setFilters({ search: '', quickFilter: 'all', category: 'all', assignee: 'all' });
    showToast('Cleared all filters');
  }, [showToast]);

  const handleSplashComplete = useCallback(() => {
    setLaunchPhase(user ? 'ready' : 'choose');
  }, [user]);

  const handleChooseFreshBoard = useCallback(() => {
    setGuestMode('fresh');
    setDismissSharedSignInGate(true);
    setSelectedTaskId(null);
    setSelectedTaskIds(new Set());
    setTourOpen(false);
    setLaunchPhase('ready');
  }, []);

  const handleChooseDemoBoard = useCallback(() => {
    setGuestMode('demo');
    setDismissSharedSignInGate(true);
    setSelectedTaskId(null);
    setSelectedTaskIds(new Set());
    setLaunchPhase('ready');
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const isDirectShortcut =
      (viewParam && viewParam !== 'board') || params.get('action') === 'new';
    if (!hasSeenTour() && !isDirectShortcut) {
      setTourStepIndex(0);
      setTourOpen(true);
    }
  }, []);

  const handleResetDemoBoard = useCallback(() => {
    setPreviewBoard(createDemoBoard());
    setPreviewTasks(createDemoTasks());
    setPreviewComments(createDemoComments());
    setPreviewActivity(createDemoActivity());
    setSelectedTaskId(null);
    setSelectedTaskIds(new Set());
    undoStackRef.current = [];
    showToast('Reset demo board to sample tasks');
  }, [showToast]);

  const canDeleteTask = useCallback(
    (task: BoardTask) => isPreviewMode || isOwner || task.createdBy === user?.uid,
    [isPreviewMode, isOwner, user?.uid]
  );

  const handleToggleDayNight = useCallback(() => {
    setTheme((prev) => {
      const next = toggleDayNightTheme(prev);
      const label = BOARD_THEMES.find((option) => option.id === next)?.name ?? next;
      showToast(`Switched to ${label}`);
      return next;
    });
  }, [showToast]);

  const handleInlineUpdateTask = async (
    task: BoardTask,
    patch: { title?: string; dueDate?: string }
  ) => {
    const prevTitle = task.title;
    const prevDueDate = task.dueDate;
    await handleSaveTaskDetail(task, {
      title: patch.title ?? task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      category: task.category,
      assigneeUid: task.assigneeUid,
      assigneeName: task.assigneeName,
      dueDate: patch.dueDate !== undefined ? patch.dueDate : task.dueDate,
      blocked: task.blocked,
      blockedReason: task.blockedReason,
      archived: task.archived,
      subtasks: task.subtasks ?? [],
    });
    if (patch.dueDate !== undefined && patch.dueDate !== prevDueDate) {
      showToast(
        patch.dueDate ? `Due date set to ${patch.dueDate}` : 'Cleared due date',
        {
          label: 'Undo',
          onClick: () => {
            void handleSaveTaskDetail(task, {
              title: prevTitle,
              description: task.description,
              status: task.status,
              priority: task.priority,
              category: task.category,
              assigneeUid: task.assigneeUid,
              assigneeName: task.assigneeName,
              dueDate: prevDueDate,
              blocked: task.blocked,
              blockedReason: task.blockedReason,
              archived: task.archived,
              subtasks: task.subtasks ?? [],
            });
            setToastMessage(null);
            setToastAction(null);
          },
        }
      );
    } else if (patch.title !== undefined && patch.title !== prevTitle) {
      showToast('Updated task title');
    }
  };

  const handleToggleSelectTask = useCallback((taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }, []);

  const handleToggleSelectAll = useCallback((ids: string[]) => {
    setSelectedTaskIds((prev) => {
      const allSelected = ids.length > 0 && ids.every((id) => prev.has(id));
      return allSelected ? new Set() : new Set(ids);
    });
  }, []);

  const handleBulkMove = async (targetStatus: TaskStatus) => {
    const ids = Array.from(selectedTaskIds);
    const snapshot = activeTasks.filter((t) => selectedTaskIds.has(t.id));
    if (snapshot.length === 0) return;

    setSelectedTaskIds(new Set());
    if (isPreviewMode) {
      setLocalTasks((prev) =>
        prev.map((t) =>
          ids.includes(t.id)
            ? { ...t, status: targetStatus, updatedAt: Date.now() }
            : t
        )
      );
      const undoAction = () => {
        const prevMap = new Map(snapshot.map((s) => [s.id, s]));
        setLocalTasks((prev) =>
          prev.map((t) => {
            const old = prevMap.get(t.id);
            return old ? { ...t, status: old.status, position: old.position } : t;
          })
        );
      };
      const undoId = pushUndo(`Moved ${snapshot.length} tasks`, undoAction);
      showToast(`Moved ${snapshot.length} tasks to ${getColumnTitle(boardColumns, targetStatus)}`, {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
      return;
    }

    if (!user || !cloudBoard) return;
    await bulkMoveTasksInFirestore(
      cloudBoard.id,
      user,
      snapshot.map((t) => ({ id: t.id, status: t.status })),
      targetStatus
    );
    showToast(`Moved ${snapshot.length} tasks to ${getColumnTitle(boardColumns, targetStatus)}`);
  };

  const handleBulkAssign = async (assigneeUid: string, assigneeName: string) => {
    const snapshot = activeTasks.filter((t) => selectedTaskIds.has(t.id));
    if (snapshot.length === 0) return;
    const ids = new Set(snapshot.map((s) => s.id));
    setSelectedTaskIds(new Set());

    if (isPreviewMode) {
      setLocalTasks((prev) =>
        prev.map((t) =>
          ids.has(t.id)
            ? { ...t, assigneeUid, assigneeName, updatedAt: Date.now() }
            : t
        )
      );
    } else if (user && cloudBoard) {
      await bulkAssignTasksInFirestore(cloudBoard.id, user, snapshot, assigneeUid, assigneeName);
    }

    showToast(
      assigneeName
        ? `Assigned ${snapshot.length} tasks to ${assigneeName}`
        : `Unassigned ${snapshot.length} tasks`
    );
  };

  const handleBulkArchive = async () => {
    const snapshot = activeTasks.filter((t) => selectedTaskIds.has(t.id));
    if (snapshot.length === 0) return;
    const ids = new Set(snapshot.map((s) => s.id));
    setSelectedTaskIds(new Set());

    if (isPreviewMode) {
      setLocalTasks((prev) =>
        prev.map((t) =>
          ids.has(t.id)
            ? { ...t, archived: true, status: doneColumnId, updatedAt: Date.now() }
            : t
        )
      );
      const undoAction = () => {
        const prevMap = new Map(snapshot.map((s) => [s.id, s]));
        setLocalTasks((prev) =>
          prev.map((t) => {
            const old = prevMap.get(t.id);
            return old ? { ...t, archived: old.archived, status: old.status } : t;
          })
        );
      };
      const undoId = pushUndo(`Archived ${snapshot.length} tasks`, undoAction);
      showToast(`Archived ${snapshot.length} tasks`, {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
      return;
    }

    if (!user || !cloudBoard) return;
    await bulkArchiveTasksInFirestore(cloudBoard.id, user, snapshot);
    showToast(`Archived ${snapshot.length} tasks`);
  };

  const handleRemoveTaskSet = async (
    targets: BoardTask[],
    label: string,
    detail: string
  ) => {
    const deletable = targets.filter((t) => canDeleteTask(t));
    const skippedCount = targets.length - deletable.length;
    if (deletable.length === 0) {
      if (skippedCount > 0) {
        showToast('Only the board owner or task creator can delete these tasks');
      }
      return;
    }

    const removedIds = new Set(deletable.map((t) => t.id));
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      for (const id of removedIds) next.delete(id);
      return next;
    });
    if (selectedTaskId && removedIds.has(selectedTaskId)) {
      setSelectedTaskId(null);
    }

    if (isPreviewMode) {
      setLocalTasks((prev) => filterTasksByIds(prev, removedIds).remaining);
      pushPreviewActivity('', '', 'deleted', detail);
      const undoAction = () => {
        setLocalTasks((prev) => restoreRemovedTasks(prev, deletable));
      };
      const undoId = pushUndo(label, undoAction);
      showToast(label, {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
      return;
    }

    if (!user || !cloudBoard) return;
    const rollback = cloudTasks;
    setCloudTasks((prev) => filterTasksByIds(prev, removedIds).remaining);
    try {
      await bulkDeleteTasksInFirestore(cloudBoard.id, user, deletable, detail);
      const undoAction = async () => {
        await restoreTasksInFirestore(cloudBoard.id, user, deletable, `Restored: ${label}`);
      };
      const undoId = pushUndo(label, undoAction);
      const suffix = skippedCount > 0 ? ` (${skippedCount} skipped)` : '';
      showToast(`${label}${suffix}`, {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
    } catch {
      setCloudTasks(rollback);
      setBannerError('Could not delete those tasks. Please check your permissions and try again.');
    }
  };

  const handleBulkDelete = async () => {
    const targets = activeTasks.filter((t) => selectedTaskIds.has(t.id));
    if (targets.length === 0) return;
    await handleRemoveTaskSet(
      targets,
      `Deleted ${targets.length} ${targets.length === 1 ? 'task' : 'tasks'}`,
      `Deleted ${targets.length} selected ${targets.length === 1 ? 'task' : 'tasks'}`
    );
  };

  const handleClearColumn = async (status: TaskStatus) => {
    const { removed } = filterTasksAfterClearColumn(activeTasks, status);
    if (removed.length === 0) return;
    const colLabel = getColumnTitle(boardColumns, status);
    await handleRemoveTaskSet(
      removed,
      `Cleared ${colLabel} (${removed.length})`,
      `Cleared ${removed.length} ${removed.length === 1 ? 'task' : 'tasks'} from ${colLabel}`
    );
  };

  const handleClearArchive = async () => {
    const { removed } = filterTasksAfterClearArchive(activeTasks);
    if (removed.length === 0) return;
    await handleRemoveTaskSet(
      removed,
      `Cleared archive (${removed.length})`,
      `Cleared ${removed.length} archived ${removed.length === 1 ? 'task' : 'tasks'}`
    );
  };

  const handleClearAllTasks = async () => {
    if (activeTasks.length === 0) return;
    await handleRemoveTaskSet(
      activeTasks,
      `Cleared all tasks (${activeTasks.length})`,
      `Cleared all ${activeTasks.length} tasks`
    );
  };

  const handleToggleDoneTask = (task: BoardTask) => {
    const nextStatus = getNextToggleStatus(task.status, doneColumnId, defaultColumnId);
    void handleMoveTask(task.id, nextStatus);
  };

  const commandPaletteItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: 'act-new-task',
        group: 'Actions',
        label: `New task in ${getColumnTitle(boardColumns, defaultColumnId)}`,
        shortcut: 'N',
        keywords: ['create', 'add', 'todo'],
        onSelect: () => {
          setActiveView('board');
          setFocusedColumn(defaultColumnId);
          setComposerSignals((prev) => ({
            ...prev,
            [defaultColumnId]: (prev[defaultColumnId] ?? 0) + 1,
          }));
        },
      },
      {
        id: 'act-templates',
        group: 'Actions',
        label: 'Task templates',
        keywords: ['template', 'reusable', 'checklist', 'recurring'],
        onSelect: () => setTemplatesOpen(true),
      },
      {
        id: 'act-import',
        group: 'Actions',
        label: 'Import backup (JSON / CSV)',
        keywords: ['restore', 'upload', 'csv', 'json', 'import'],
        onSelect: () => setImportOpen(true),
      },
      {
        id: 'act-day-night',
        group: 'Actions',
        label: isDarkTheme(theme) ? 'Switch to Neon Daylight mode' : 'Switch to Neon Pulse night mode',
        shortcut: 'D',
        keywords: ['light', 'dark', 'theme', 'day', 'night', 'neon'],
        onSelect: handleToggleDayNight,
      },
      {
        id: 'act-share',
        group: 'Actions',
        label: 'Share board link',
        shortcut: 'S',
        keywords: ['invite', 'url', 'link', 'team'],
        onSelect: () => setShareOpen(true),
      },
      {
        id: 'act-settings',
        group: 'Actions',
        label: 'Board settings & themes',
        shortcut: ',',
        keywords: ['preferences', 'export', 'theme'],
        onSelect: () => setSettingsOpen(true),
      },
      {
        id: 'act-export-json',
        group: 'Actions',
        label: 'Export board backup (JSON)',
        keywords: ['download', 'save', 'backup'],
        onSelect: () => handleExportBoard('json'),
      },
      {
        id: 'act-export-csv',
        group: 'Actions',
        label: 'Export tasks spreadsheet (CSV)',
        keywords: ['excel', 'sheets', 'download'],
        onSelect: () => handleExportBoard('csv'),
      },
      {
        id: 'act-tour',
        group: 'Actions',
        label: 'Start guided tour',
        keywords: ['help', 'guide', 'walkthrough', 'onboarding'],
        onSelect: () => {
          setActiveView('board');
          setTourStepIndex(0);
          setTourOpen(true);
        },
      },
      {
        id: 'act-undo',
        group: 'Actions',
        label: 'Undo last action',
        shortcut: 'Ctrl+Z',
        keywords: ['revert', 'back', 'restore', 'undo'],
        onSelect: () => {
          void handleUndoLastAction();
        },
      },
      {
        id: 'act-select-all',
        group: 'Actions',
        label: 'Select all visible tasks',
        shortcut: 'Ctrl+A',
        keywords: ['bulk', 'check', 'all'],
        onSelect: () => {
          setSelectedTaskIds(new Set(filteredActiveTasks.map((t) => t.id)));
        },
      },
      {
        id: 'act-clear-filters',
        group: 'Actions',
        label: 'Clear search & filters',
        shortcut: 'Shift+X',
        keywords: ['reset', 'filter', 'search'],
        onSelect: handleClearFilters,
      },
      ...(selectedTaskIds.size > 0
        ? [
            {
              id: 'act-delete-selected',
              group: 'Actions' as const,
              label: `Delete selected tasks (${selectedTaskIds.size})`,
              shortcut: 'Del',
              keywords: ['remove', 'trash', 'delete'],
              onSelect: () => {
                void handleBulkDelete();
              },
            },
          ]
        : []),
      {
        id: 'act-clear-done',
        group: 'Actions',
        label: `Clear ${getColumnTitle(boardColumns, doneColumnId)} tasks`,
        keywords: ['remove', 'delete', 'done', 'empty'],
        onSelect: () => {
          void handleClearColumn(doneColumnId);
        },
      },
      {
        id: 'act-clear-archive',
        group: 'Actions',
        label: 'Clear archived tasks',
        keywords: ['remove', 'delete', 'archive', 'empty'],
        onSelect: () => {
          void handleClearArchive();
        },
      },
      {
        id: 'act-clear-all',
        group: 'Actions',
        label: 'Clear all tasks on board',
        keywords: ['wipe', 'empty', 'delete', 'reset'],
        onSelect: () => {
          void handleClearAllTasks();
        },
      },
      ...(isPreviewMode
        ? [
            {
              id: 'act-switch-mode',
              group: 'Actions' as const,
              label: 'Switch workspace mode (Google / Fresh / Demo)',
              keywords: ['login', 'welcome', 'demo', 'fresh', 'google'],
              onSelect: () => setLaunchPhase('choose'),
            },
          ]
        : []),
      {
        id: 'act-shortcuts',
        group: 'Actions',
        label: 'Keyboard shortcuts',
        shortcut: '?',
        keywords: ['keys', 'hotkeys'],
        onSelect: () => setShortcutsOpen(true),
      },
      {
        id: 'view-board',
        group: 'Views',
        label: 'Board view',
        description: 'Three draggable columns',
        shortcut: 'B',
        onSelect: () => setActiveView('board'),
      },
      {
        id: 'view-list',
        group: 'Views',
        label: 'List view',
        description: 'Compact table with bulk select',
        shortcut: 'L',
        onSelect: () => setActiveView('list'),
      },
      {
        id: 'view-calendar',
        group: 'Views',
        label: 'Calendar view',
        description: 'Monthly schedule & due dates',
        shortcut: 'C',
        keywords: ['schedule', 'dates', 'month'],
        onSelect: () => setActiveView('calendar'),
      },
      {
        id: 'view-activity',
        group: 'Views',
        label: 'Activity view',
        description: 'Recent updates and changes',
        shortcut: 'A',
        onSelect: () => setActiveView('activity'),
      },
      {
        id: 'view-members',
        group: 'Views',
        label: 'Members view',
        description: 'Teammates and workload',
        shortcut: 'M',
        onSelect: () => setActiveView('members'),
      },
      {
        id: 'view-widget',
        group: 'Views',
        label: 'Widget preview & Android PWA',
        description: 'Interactive home-screen widget studio',
        shortcut: 'W',
        keywords: ['android', 'mobile', 'pwa'],
        onSelect: () => setActiveView('widget'),
      },
    ];

    for (const task of nonArchivedTasks) {
      items.push({
        id: `task-${task.id}`,
        group: 'Tasks',
        label: task.title,
        description: `${getColumnTitle(boardColumns, task.status)} · ${task.category}${task.dueDate ? ` · Due ${task.dueDate}` : ''}`,
        keywords: [task.assigneeName, task.priority, task.blocked ? 'blocked' : ''],
        onSelect: () => setSelectedTaskId(task.id),
      });
    }

    if (isFreshMode) {
      for (const ref of localBoardRefs) {
        items.push({
          id: `local-board-${ref.boardId}`,
          group: 'Boards',
          label: ref.title,
          description: ref.boardId === localStore.activeBoardId ? 'Active local board' : 'Switch local board',
          onSelect: () => {
            setLocalStore((prev) => ({ ...prev, activeBoardId: ref.boardId }));
            setSelectedTaskId(null);
            setSelectedTaskIds(new Set());
            setActiveView('board');
          },
        });
      }
    } else if (!isPreviewMode) {
      for (const ref of boardRefs) {
        items.push({
          id: `board-${ref.boardId}`,
          group: 'Boards',
          label: ref.title,
          description: ref.boardId === requestedBoardId ? 'Active board' : 'Switch board',
          onSelect: () => {
            setRequestedBoardId(ref.boardId);
            setActiveView('board');
          },
        });
      }
    }

    return items;
  }, [
    boardColumns,
    boardRefs,
    defaultColumnId,
    doneColumnId,
    filteredActiveTasks,
    handleClearFilters,
    handleToggleDayNight,
    handleUndoLastAction,
    isFreshMode,
    isPreviewMode,
    localBoardRefs,
    localStore.activeBoardId,
    nonArchivedTasks,
    requestedBoardId,
    selectedTaskIds.size,
    theme,
  ]);

  const handleCopyTask = useCallback(
    (task: BoardTask) => {
      setCopiedTask(task);
      const formatted = formatTaskClipboardText(task);
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(formatted).catch(() => {});
      }
      const shortTitle = task.title.length > 28 ? `${task.title.slice(0, 28)}…` : task.title;
      showToast(`Copied "${shortTitle}" — hover a column or press V to paste`);
    },
    [showToast]
  );

  const handlePasteTask = useCallback(
    async (targetStatus: TaskStatus) => {
      if (!copiedTask) {
        showToast('Copy a task card first before pasting');
        return;
      }
      const position = getNextPositionForColumn(activeTasks, targetStatus);
      const colLabel = getColumnTitle(boardColumns, targetStatus);
      if (isPreviewMode) {
        const pasted = duplicateTaskDraft(
          { ...copiedTask, status: targetStatus },
          createSafeId('tsk'),
          currentActorUid,
          currentActorName,
          position
        );
        setLocalTasks((prev) => [...prev, pasted]);
        pushPreviewActivity(
          pasted.id,
          pasted.title,
          'duplicated',
          `Pasted into ${colLabel}`
        );
        showToast(`Pasted into ${colLabel}`);
        return;
      }

      if (!user || !cloudBoard) return;
      try {
        const draft = duplicateTaskDraft(
          { ...copiedTask, status: targetStatus },
          createSafeId('tsk'),
          user.uid,
          currentActorName,
          position
        );
        await createTaskInFirestore(
          cloudBoard.id,
          user,
          {
            title: draft.title,
            description: draft.description,
            status: targetStatus,
            priority: draft.priority,
            category: draft.category,
            assigneeUid: draft.assigneeUid,
            assigneeName: draft.assigneeName,
            dueDate: draft.dueDate,
            blocked: draft.blocked,
            blockedReason: draft.blockedReason,
            recurrence: normalizeRecurrence(draft.recurrence),
            subtasks: draft.subtasks,
            position: draft.position,
          },
          'duplicated',
          `Pasted into ${colLabel}`
        );
        showToast(`Pasted into ${colLabel}`);
      } catch {
        setBannerError('Could not paste task. Please try again.');
      }
    },
    [copiedTask, activeTasks, boardColumns, isPreviewMode, isFreshMode, currentActorUid, currentActorName, user, cloudBoard, showToast]
  );

  const handleDuplicateTaskWithToast = async (task: BoardTask) => {
    try {
      await handleDuplicateTask(task);
      showToast(`Duplicated into ${getColumnTitle(boardColumns, task.status)}`);
    } catch {
      setBannerError('Could not duplicate task. Please try again.');
    }
  };

  const handleCopyBoardLink = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setBoardLinkCopied(true);
    showToast('Shareable board link copied');
    window.setTimeout(() => setBoardLinkCopied(false), 1800);
  };

  const handleRegenerateShareLink = () => {
    const nextRoomId = createPreviewRoomId();
    setPreviewRoomId(nextRoomId);
    const payload: PreviewSyncPayload = {
      roomId: nextRoomId,
      board: previewBoard,
      tasks: previewTasks,
      activity: previewActivity,
      updatedAt: Date.now(),
      senderId: tabSenderIdRef.current,
    };
    savePreviewRoomSnapshot(payload);
    showToast(`Created new share room ${nextRoomId}`);
  };

  const handleSimulateTeammateUpdate = () => {
    if (!isPreviewMode) return;
    const result = createSimulatedTeammateUpdate(
      previewRoomId,
      previewTasks,
      simTickRef.current,
      Date.now()
    );
    simTickRef.current += 1;
    if (!result) {
      showToast('Add a task first to simulate teammate updates');
      return;
    }
    const nextActivity = [result.activityEntry, ...previewActivity.slice(0, 39)];
    setPreviewTasks(result.tasks);
    setPreviewActivity(nextActivity);
    showToast(result.summary);
    previewChannelRef.current?.postMessage({
      roomId: previewRoomId,
      board: previewBoard,
      tasks: result.tasks,
      activity: nextActivity,
      updatedAt: Date.now(),
      senderId: tabSenderIdRef.current,
      lastSummary: result.summary,
    } satisfies PreviewSyncPayload);
  };

  // Global keyboard shortcuts listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (launchPhase !== 'ready') return;

      // Open/close command palette with Ctrl/Cmd + K (even while focused in inputs)
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      const hasBlockingOverlay =
        shareOpen ||
        settingsOpen ||
        boardsModalOpen ||
        templatesOpen ||
        importOpen ||
        tourOpen ||
        commandPaletteOpen ||
        Boolean(selectedTaskId);

      // Ctrl/Cmd + Z -> Undo last action (when not typing in a text field)
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'z'
      ) {
        if (shouldIgnoreGlobalShortcut(e.target)) return;
        e.preventDefault();
        void handleUndoLastAction();
        return;
      }

      // Ctrl/Cmd + A -> Select all visible tasks (when not typing in a text field)
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'a'
      ) {
        if (shouldIgnoreGlobalShortcut(e.target) || hasBlockingOverlay || shortcutsOpen) return;
        if (activeView === 'board' || activeView === 'list') {
          e.preventDefault();
          setSelectedTaskIds(new Set(filteredActiveTasks.map((t) => t.id)));
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (shouldIgnoreGlobalShortcut(e.target)) return;

      // Escape clears active multi-selection when no overlay is blocking
      if (e.key === 'Escape' && !hasBlockingOverlay && !shortcutsOpen && selectedTaskIds.size > 0) {
        e.preventDefault();
        setSelectedTaskIds(new Set());
        return;
      }

      // Toggle shortcuts modal with '?'
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (shortcutsOpen) return;
      if (hasBlockingOverlay) return;

      // Delete / Backspace removes selected tasks (with Undo toast)
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedTaskIds.size > 0) {
        e.preventDefault();
        void handleBulkDelete();
        return;
      }

      // Shift + X clears all active search & filters
      if (e.shiftKey && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        handleClearFilters();
        return;
      }

      const lower = e.key.toLowerCase();

      // E opens the single selected task for editing
      if (lower === 'e' && selectedTaskIds.size === 1) {
        e.preventDefault();
        const [onlyId] = Array.from(selectedTaskIds);
        setSelectedTaskId(onlyId);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        if (activeView !== 'board' && activeView !== 'list') {
          setActiveView('board');
        }
        window.setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 20);
        return;
      }

      if (lower === 'n') {
        e.preventDefault();
        const targetCol: TaskStatus = focusedColumn ?? defaultColumnId;
        setActiveView('board');
        setFocusedColumn(targetCol);
        setComposerSignals((prev) => ({ ...prev, [targetCol]: (prev[targetCol] ?? 0) + 1 }));
        return;
      }

      if (lower === 'v') {
        e.preventDefault();
        const targetCol: TaskStatus = focusedColumn ?? defaultColumnId;
        void handlePasteTask(targetCol);
        return;
      }

      if (lower === 'd') {
        e.preventDefault();
        handleToggleDayNight();
        return;
      }

      if (/^[1-6]$/.test(e.key)) {
        const colIdx = Number(e.key) - 1;
        const targetCol = boardColumns[colIdx]?.id;
        if (!targetCol) return;
        e.preventDefault();
        setActiveView('board');
        setFocusedColumn(targetCol);
        window.setTimeout(() => {
          const el = document.querySelector(`[data-testid="column-${targetCol}"]`);
          el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }, 20);
        return;
      }

      if (lower === 'b') {
        setActiveView('board');
      } else if (lower === 'l') {
        setActiveView('list');
      } else if (lower === 'c') {
        setActiveView('calendar');
      } else if (lower === 'a') {
        setActiveView('activity');
      } else if (lower === 'm') {
        setActiveView('members');
      } else if (lower === 'w') {
        setActiveView('widget');
      } else if (lower === 's') {
        e.preventDefault();
        setShareOpen(true);
      } else if (e.key === ',') {
        e.preventDefault();
        setSettingsOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeView,
    boardColumns,
    boardsModalOpen,
    commandPaletteOpen,
    defaultColumnId,
    filteredActiveTasks,
    focusedColumn,
    handleBulkDelete,
    handleClearFilters,
    handlePasteTask,
    handleToggleDayNight,
    handleUndoLastAction,
    importOpen,
    launchPhase,
    selectedTaskId,
    selectedTaskIds,
    settingsOpen,
    shareOpen,
    shortcutsOpen,
    templatesOpen,
    tourOpen,
  ]);

  const handleToggleArchive = async (task: BoardTask, archived: boolean) => {
    const prevArchived = task.archived;
    const prevStatus = task.status;
    if (isPreviewMode) {
      setLocalTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? {
                ...item,
                archived,
                status: archived ? doneColumnId : item.status,
                updatedBy: currentActorUid,
                updatedByName: currentActorName,
                updatedAt: Date.now(),
              }
            : item
        )
      );
      pushPreviewActivity(
        task.id,
        task.title,
        archived ? 'archived' : 'moved',
        archived
          ? `Archived from ${getColumnTitle(boardColumns, task.status)}`
          : `Restored to ${getColumnTitle(boardColumns, task.status)}`
      );
      const undoAction = () => {
        setLocalTasks((prev) =>
          prev.map((item) =>
            item.id === task.id
              ? { ...item, archived: prevArchived, status: prevStatus }
              : item
          )
        );
      };
      const undoId = pushUndo(archived ? 'Archived task' : 'Restored task', undoAction);
      showToast(archived ? 'Task archived' : 'Task restored', {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await setTaskArchivedInFirestore(cloudBoard.id, user, task, archived);
      const undoAction = () => {
        void setTaskArchivedInFirestore(
          cloudBoard.id,
          user,
          { ...task, archived, status: archived ? 'done' : task.status },
          prevArchived
        );
      };
      const undoId = pushUndo(archived ? 'Archived task' : 'Restored task', undoAction);
      showToast(archived ? 'Task archived' : 'Task restored', {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
    } catch {
      setBannerError('Could not update archive status. Please try again.');
    }
  };

  const handleDeleteTask = async (task: BoardTask) => {
    const snapshot = { ...task };
    setSelectedTaskIds((prev) => {
      if (!prev.has(task.id)) return prev;
      const next = new Set(prev);
      next.delete(task.id);
      return next;
    });
    if (selectedTaskId === task.id) setSelectedTaskId(null);

    if (isPreviewMode) {
      setLocalTasks((prev) => prev.filter((item) => item.id !== task.id));
      pushPreviewActivity(
        task.id,
        task.title,
        'deleted',
        `Removed from ${getColumnTitle(boardColumns, task.status)}`
      );
      const undoAction = () => {
        setLocalTasks((prev) => restoreRemovedTasks(prev, [snapshot]));
      };
      const undoId = pushUndo(`Deleted "${task.title.slice(0, 24)}"`, undoAction);
      showToast(`Deleted "${task.title.slice(0, 28)}"`, {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await deleteTaskInFirestore(cloudBoard.id, user, task);
      const undoAction = async () => {
        await restoreTasksInFirestore(cloudBoard.id, user, [snapshot], 'Restored deleted task');
      };
      const undoId = pushUndo(`Deleted "${task.title.slice(0, 24)}"`, undoAction);
      showToast(`Deleted "${task.title.slice(0, 28)}"`, {
        label: 'Undo',
        onClick: () => {
          void consumeUndo(undoId, undoAction);
        },
      });
    } catch (err) {
      setBannerError('Could not delete task. Only the owner or task creator can delete it.');
      throw err;
    }
  };

  const handleAddComment = async (task: BoardTask, text: string) => {
    if (isPreviewMode) {
      const targetBoardId = isFreshMode ? freshBoard.id : previewBoard.id;
      const comment: TaskComment = {
        id: createSafeId('cmt'),
        boardId: targetBoardId,
        taskId: task.id,
        authorUid: currentActorUid,
        authorName: currentActorName,
        authorPhotoURL: '',
        text,
        createdAt: Date.now(),
      };
      setLocalComments((prev) => ({
        ...prev,
        [task.id]: [...(prev[task.id] ?? []), comment],
      }));
      pushPreviewActivity(task.id, task.title, 'commented', text.slice(0, 120));
      return;
    }

    if (!user || !cloudBoard) return;
    await addTaskCommentInFirestore(cloudBoard.id, user, task, text);
  };

  const handleDeleteComment = async (task: BoardTask, commentId: string) => {
    if (isPreviewMode) {
      setLocalComments((prev) => ({
        ...prev,
        [task.id]: (prev[task.id] ?? []).filter((c) => c.id !== commentId),
      }));
      return;
    }
    if (!cloudBoard) return;
    try {
      await deleteTaskCommentInFirestore(cloudBoard.id, task.id, commentId);
    } catch {
      setBannerError('Could not delete comment.');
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
    if (draggedTaskRef.current === targetTaskId) return;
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

    const fullColumn = groupTasksByStatus(nonArchivedTasks, 'manual', columnIds)[targetStatus] ?? [];
    const targetIdx = fullColumn.findIndex((t) => t.id === targetTaskId);
    void handleMoveTask(
      movingId,
      targetStatus,
      sortMode === 'manual' && targetIdx >= 0 ? targetIdx : undefined
    );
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
    launchPhase === 'ready' && authReady && !user && Boolean(requestedBoardId) && !dismissSharedSignInGate;

  const canDeleteSelected = selectedTask ? canDeleteTask(selectedTask) : false;

  const isFilteredEmpty = hasActiveFilters(filters);
  const allVisibleSelected =
    filteredActiveTasks.length > 0 &&
    filteredActiveTasks.every((t) => selectedTaskIds.has(t.id));

  return (
    <div className="rb-app-shell min-h-screen text-slate-900 flex flex-col">
      <AnimatePresence>
        {launchPhase === 'splash' && (
          <SplashScreen
            key="syncboard-splash"
            authReady={authReady}
            durationMs={2000}
            onComplete={handleSplashComplete}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {launchPhase === 'choose' && (
          <WelcomeModal
            key="syncboard-welcome"
            open={true}
            signingIn={signingIn}
            authError={authError}
            hasSharedBoardLink={Boolean(requestedBoardId)}
            onSignInGoogle={() => void handleSignIn()}
            onContinueFresh={handleChooseFreshBoard}
            onExploreDemo={handleChooseDemoBoard}
          />
        )}
      </AnimatePresence>
      <TopBar
        activeView={activeView}
        isDarkMode={isDarkTheme(theme)}
        onSelectView={setActiveView}
        onToggleDayNight={handleToggleDayNight}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenTour={() => {
          setActiveView('board');
          setTourStepIndex(0);
          setTourOpen(true);
        }}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 pt-5 pb-24 md:pb-8">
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

        {/* Signed-out banner distinguishing local fresh board vs demo board */}
        {authReady && isPreviewMode && !showSignedOutSharedGate && launchPhase === 'ready' && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <p className="text-sm font-medium text-slate-900">
                {isFreshMode ? 'Local board' : 'Demo board'}
              </p>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300">
                ·
              </span>
              <p className="text-xs text-slate-500">
                {isFreshMode
                  ? 'Saved automatically in this browser. Sign in with Google to sync across devices.'
                  : 'Sample data loaded for exploration. Switch to a fresh board or sign in with Google anytime.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="switch-mode-button"
                onClick={() => setLaunchPhase('choose')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Switch mode
              </button>
              <button
                type="button"
                disabled={signingIn}
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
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
                disabled={signingIn}
                onClick={handleSignIn}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
                {!signingIn && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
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
              Joining lets you add tasks, comment, drag cards, and see teammate updates live.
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
                onClick={() => setRequestedBoardId(null)}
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
            <h1 className="text-xl font-semibold text-slate-900">Create your first board</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Set up three draggable columns (To Do, In Progress, Done) with checklists, comments, and a shareable team link.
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
                <div className="group/title flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 truncate">
                    {activeBoard.title}
                  </h1>
                  <button
                    type="button"
                    onClick={handleCopyBoardLink}
                    aria-label="Copy shareable board link"
                    title="Copy board link"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 opacity-0 transition-all hover:bg-slate-200/70 hover:text-slate-800 group-hover/title:opacity-100 focus-visible:opacity-100 cursor-pointer"
                  >
                    {boardLinkCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs text-slate-500 whitespace-nowrap">
                    {isFreshMode
                      ? 'Saved locally'
                      : activeBoard.linkAccess === 'open'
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

              <div
                data-tour="board-actions"
                className="flex flex-wrap items-center gap-2.5 shrink-0"
              >
                {/* Team avatar row */}
                <div className="flex items-center gap-1.5 mr-1" aria-label="Board members">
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

                <button
                  type="button"
                  data-testid="open-templates-button"
                  onClick={() => setTemplatesOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
                  Templates
                </button>

                <button
                  type="button"
                  data-testid="open-import-button"
                  onClick={() => setImportOpen(true)}
                  aria-label="Import backup"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Import
                </button>

                <ExportMenu
                  activeCount={nonArchivedTasks.length}
                  archivedCount={archivedTasks.length}
                  onExport={handleExportBoard}
                />

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Board settings"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  Settings
                </button>

                {(!isPreviewMode || isFreshMode) && (
                  <button
                    type="button"
                    data-testid="open-boards-button"
                    onClick={() => setBoardsModalOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                    Boards
                  </button>
                )}

                {!isPreviewMode && (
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
                )}
              </div>
            </div>

            {(activeView === 'board' || activeView === 'list' || activeView === 'calendar') && (
              <div className="space-y-4">
                {reminderSnoozedDate !== todayDateStr && dueReminders.totalUrgent > 0 && (
                  <ReminderBanner
                    reminders={dueReminders}
                    notificationPermission={notificationPermission}
                    onRequestNotifications={async () => {
                      const nextPerm = await requestBrowserNotificationPermission();
                      setNotificationPermission(nextPerm);
                      if (nextPerm === 'granted' && activeBoard) {
                        maybeSendUrgentNotification(
                          activeBoard.id,
                          activeBoard.title,
                          todayDateStr,
                          dueReminders
                        );
                        showToast('Browser due-date alerts enabled');
                      }
                    }}
                    onViewDueSoon={() =>
                      setFilters((prev) => ({
                        ...prev,
                        quickFilter: 'due_soon',
                      }))
                    }
                    onOpenTask={(task) => setSelectedTaskId(task.id)}
                    onDismiss={() => {
                      setReminderSnoozedDate(todayDateStr);
                      writeStoredString(REMINDER_SNOOZE_KEY, todayDateStr);
                    }}
                  />
                )}

                <BoardProgressBar
                  total={progress.total}
                  done={progress.done}
                  inProgress={progress.inProgress}
                  blocked={progress.blocked}
                  archived={progress.archived}
                  wipLimit={activeBoard.wipLimit}
                  completionPercent={progress.completionPercent}
                  onFilterBlocked={() =>
                    setFilters((prev) => ({
                      ...prev,
                      quickFilter: prev.quickFilter === 'blocked' ? 'all' : 'blocked',
                    }))
                  }
                />

                <FilterBar
                  filters={filters}
                  sortMode={sortMode}
                  categories={boardCategories}
                  onChange={setFilters}
                  onSortChange={setSortMode}
                  assignees={assignees}
                  visibleCount={filteredActiveTasks.length}
                  totalCount={nonArchivedTasks.length}
                  canFilterMine={Boolean(currentActorUid)}
                  searchInputRef={searchInputRef}
                  onSelectAll={() =>
                    handleToggleSelectAll(filteredActiveTasks.map((t) => t.id))
                  }
                  allSelected={allVisibleSelected}
                  hasVisibleTasks={filteredActiveTasks.length > 0}
                />

                {activeView === 'board' ? (
                  <MotionConfig reducedMotion="user">
                    <div
                      data-tour="board-columns"
                      className={
                        boardColumns.length <= 3
                          ? 'relative grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5 items-stretch'
                          : 'relative flex gap-4 overflow-x-auto pb-3 snap-x board-scroll items-stretch'
                      }
                    >
                      {boardColumns.map((column, idx) => {
                        const isDoneCol = column.id === doneColumnId;
                        const isInProgressCol = column.id === inProgressColumnId;
                        const colEl = (
                          <BoardColumn
                            key={column.id}
                            column={column}
                            columns={boardColumns}
                            categories={boardCategories}
                            isDoneColumn={isDoneCol}
                            isInProgressColumn={isInProgressCol}
                            columnIndex={idx + 1}
                            tasks={groupedTasks[column.id] ?? []}
                            archivedTasks={isDoneCol ? archivedTasks : undefined}
                            wipLimit={isInProgressCol ? activeBoard.wipLimit : 0}
                            totalInColumn={isInProgressCol ? progress.inProgress : undefined}
                            isFilteredEmpty={isFilteredEmpty}
                            draggedTaskId={draggedTaskId}
                            isColumnDragOver={dragOverColumn === column.id}
                            dropTargetTaskId={dropTargetTaskId}
                            isFocused={focusedColumn === column.id}
                            selectedTaskIds={selectedTaskIds}
                            onToggleSelectTask={handleToggleSelectTask}
                            onInlineUpdateTask={handleInlineUpdateTask}
                            onFocusColumn={setFocusedColumn}
                            composerSignal={composerSignals[column.id] ?? 0}
                            canPaste={Boolean(copiedTask)}
                            onPasteTask={(status) => void handlePasteTask(status)}
                            onCopyTask={handleCopyTask}
                            onDuplicateTask={(task) => void handleDuplicateTaskWithToast(task)}
                            onCardDragStart={handleCardDragStart}
                            onCardDragEnd={clearDragState}
                            onCardDragOver={handleCardDragOver}
                            onCardDrop={handleCardDrop}
                            onColumnDragOver={handleColumnDragOver}
                            onColumnDragLeave={handleColumnDragLeave}
                            onColumnDrop={handleColumnDrop}
                            onOpenDetail={(task) => setSelectedTaskId(task.id)}
                            onQuickMove={(id, status) => void handleMoveTask(id, status)}
                            onToggleDone={handleToggleDoneTask}
                            onQuickArchive={(task) => void handleToggleArchive(task, true)}
                            onDeleteTask={(task) => void handleDeleteTask(task)}
                            canDeleteTask={canDeleteTask}
                            onClearColumn={handleClearColumn}
                            onClearArchive={handleClearArchive}
                            onRestoreArchived={(task) => void handleToggleArchive(task, false)}
                            onCreateTask={handleCreateTask}
                          />
                        );
                        return boardColumns.length <= 3 ? (
                          colEl
                        ) : (
                          <div key={column.id} className="min-w-[300px] flex-1 snap-start flex">
                            <div className="w-full flex flex-col">{colEl}</div>
                          </div>
                        );
                      })}
                    </div>
                  </MotionConfig>
                ) : activeView === 'list' ? (
                  <ListView
                    tasks={sortedListTasks}
                    archivedTasks={archivedTasks}
                    columns={boardColumns}
                    isFilteredEmpty={isFilteredEmpty}
                    selectedTaskIds={selectedTaskIds}
                    onToggleSelectTask={handleToggleSelectTask}
                    onToggleSelectAll={handleToggleSelectAll}
                    onOpenDetail={(task) => setSelectedTaskId(task.id)}
                    onChangeStatus={(id, status) => void handleMoveTask(id, status)}
                    onToggleDone={handleToggleDoneTask}
                    onDuplicateTask={(task) => void handleDuplicateTaskWithToast(task)}
                    onDeleteTask={(task) => void handleDeleteTask(task)}
                    canDeleteTask={canDeleteTask}
                    onToggleArchive={(task, archived) => void handleToggleArchive(task, archived)}
                    onClearArchive={handleClearArchive}
                  />
                ) : (
                  <CalendarView
                    tasks={filteredActiveTasks}
                    onOpenDetail={(task) => setSelectedTaskId(task.id)}
                    onRescheduleTask={async (taskId, nextDueDate) => {
                      const task = activeTasks.find((t) => t.id === taskId);
                      if (!task) return;
                      await handleInlineUpdateTask(task, { dueDate: nextDueDate });
                    }}
                    onCreateTaskForDate={async (title, dueDate) => {
                      await handleCreateTask({
                        title,
                        status: defaultColumnId,
                        priority: 'medium',
                        category: boardCategories[0] ?? 'Product',
                        dueDate,
                      });
                      showToast(`Scheduled task for ${dueDate}`);
                    }}
                  />
                )}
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

            {activeView === 'widget' && (
              <WidgetPreviewView
                boardTitle={activeBoard.title}
                tasks={activeTasks}
                boardTheme={theme}
                onToggleComplete={async (task) => {
                  const nextStatus = getNextToggleStatus(task.status, doneColumnId, defaultColumnId);
                  await handleMoveTask(task.id, nextStatus);
                  showToast(
                    nextStatus === doneColumnId
                      ? `Marked "${task.title}" ${getColumnTitle(boardColumns, doneColumnId)}`
                      : `Reopened "${task.title}" to ${getColumnTitle(boardColumns, defaultColumnId)}`
                  );
                }}
                onQuickAddTask={async (title) => {
                  await handleCreateTask({
                    title,
                    status: defaultColumnId,
                    priority: 'medium',
                    category: boardCategories[0] ?? 'Product',
                  });
                  showToast(`Added task to ${getColumnTitle(boardColumns, defaultColumnId)}`);
                }}
                onJumpToBoard={(options) => {
                  setActiveView('board');
                  if (options?.filterBlocked) {
                    setFilters((prev) => ({ ...prev, quickFilter: 'blocked' }));
                  }
                  if (options?.openTaskId) {
                    setSelectedTaskId(options.openTaskId);
                  }
                }}
              />
            )}
          </>
        ) : null}
      </main>

      {/* Modals & Drawers */}
      <TaskDetailDrawer
        task={selectedTask}
        members={activeMembers}
        columns={boardColumns}
        categories={boardCategories}
        comments={activeComments}
        commentsLoading={!isPreviewMode && commentsLoading}
        currentUserId={currentActorUid}
        isOwner={isOwner}
        isPreviewMode={isPreviewMode}
        canDelete={canDeleteSelected}
        onClose={() => setSelectedTaskId(null)}
        onSave={handleSaveTaskDetail}
        onSaveAsTemplate={isOwner || isPreviewMode ? handleSaveAsTemplate : undefined}
        onDuplicate={handleDuplicateTaskWithToast}
        onCopy={handleCopyTask}
        onToggleArchive={handleToggleArchive}
        onDelete={handleDeleteTask}
        onAddComment={handleAddComment}
        onDeleteComment={handleDeleteComment}
      />

      {activeBoard && (
        <>
          <ShareModal
            open={shareOpen}
            board={activeBoard}
            members={activeMembers}
            shareUrl={shareUrl}
            isPreviewMode={isPreviewMode}
            isOwner={isOwner}
            roomId={isPreviewMode ? previewRoomId : undefined}
            onClose={() => setShareOpen(false)}
            onUpdateLinkAccess={handleUpdateLinkAccess}
            onSignIn={handleSignIn}
            signingIn={signingIn}
            authError={authError}
            onRegenerateLink={isPreviewMode ? handleRegenerateShareLink : undefined}
            onSimulateTeammateUpdate={isPreviewMode ? handleSimulateTeammateUpdate : undefined}
          />
          <BoardSettingsDrawer
            open={settingsOpen}
            board={activeBoard}
            isOwner={isOwner}
            isPreviewMode={isPreviewMode}
            isDemoMode={isDemoMode}
            totalTaskCount={activeTasks.length}
            onClose={() => setSettingsOpen(false)}
            onSaveSettings={handleSaveBoardSettings}
            onDeleteBoard={handleDeleteBoard}
            onClearAllTasks={handleClearAllTasks}
            onResetDemoBoard={isDemoMode ? handleResetDemoBoard : undefined}
            onExportBoard={handleExportBoard}
            onOpenImport={() => setImportOpen(true)}
            onOpenTemplates={() => setTemplatesOpen(true)}
            theme={theme}
            onChangeTheme={(next) => {
              setTheme(next);
              const label =
                BOARD_THEMES.find((option) => option.id === next)?.name ?? next;
              showToast(`Switched theme to ${label}`);
            }}
          />
          <TemplatesModal
            open={templatesOpen}
            templates={boardTemplates}
            columns={boardColumns}
            categories={boardCategories}
            canManage={isOwner || isPreviewMode}
            onClose={() => setTemplatesOpen(false)}
            onUseTemplate={handleUseTemplate}
            onSaveTemplates={handleSaveTemplates}
          />
          <ImportModal
            open={importOpen}
            boardId={activeBoard.id}
            columns={boardColumns}
            categories={boardCategories}
            creatorUid={currentActorUid}
            creatorName={currentActorName}
            allowCreateNewBoard={isFreshMode || !isPreviewMode}
            onClose={() => setImportOpen(false)}
            onImportTasks={handleImportTasks}
          />
        </>
      )}

      <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <GuidedTour
        open={tourOpen}
        stepIndex={tourStepIndex}
        onStepChange={setTourStepIndex}
        onClose={() => {
          setTourOpen(false);
          markTourSeen();
        }}
      />
      <CommandPalette
        open={commandPaletteOpen}
        items={commandPaletteItems}
        onClose={() => setCommandPaletteOpen(false)}
      />
      <BulkActionBar
        selectedCount={selectedTaskIds.size}
        members={activeMembers}
        columns={boardColumns}
        onBulkMove={(status) => void handleBulkMove(status)}
        onBulkAssign={(uid, name) => void handleBulkAssign(uid, name)}
        onBulkArchive={() => void handleBulkArchive()}
        onBulkDelete={() => void handleBulkDelete()}
        onClear={() => setSelectedTaskIds(new Set())}
      />
      <MobileBottomNav
        activeView={activeView}
        onSelectView={setActiveView}
        onQuickAdd={() => {
          setActiveView('board');
          setFocusedColumn(defaultColumnId);
          setComposerSignals((prev) => ({
            ...prev,
            [defaultColumnId]: (prev[defaultColumnId] ?? 0) + 1,
          }));
        }}
      />
      <ActionToast message={toastMessage} action={toastAction} />
      <OfflineIndicator />

      {isFreshMode && (
        <BoardSwitcherModal
          open={boardsModalOpen}
          boardRefs={localBoardRefs}
          activeBoardId={localStore.activeBoardId}
          isLocalMode={true}
          onClose={() => setBoardsModalOpen(false)}
          onSelectBoard={(boardId) => {
            setLocalStore((prev) => ({ ...prev, activeBoardId: boardId }));
            setSelectedTaskId(null);
            setSelectedTaskIds(new Set());
            setActiveView('board');
          }}
          onDeleteBoard={handleDeleteLocalBoard}
          onCreateBoard={handleCreateBoard}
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
            setActiveView('board');
          }}
          onCreateBoard={handleCreateBoard}
        />
      )}
    </div>
  );
}
