export const TOUR_STORAGE_KEY = 'syncboard.tour.seen.v1';

export interface TourStep {
  id: string;
  target: string; // matches data-tour="..."
  title: string;
  description: string;
  tip?: string;
}

export const SYNCBOARD_TOUR_STEPS: TourStep[] = [
  {
    id: 'columns',
    target: 'board-columns',
    title: 'Welcome to SyncBoard',
    description:
      'Organize work across three glowing columns: To Do, In Progress, and Done. Drag and drop any card between columns or reorder vertically to update status instantly.',
    tip: 'Use arrow buttons on any card or press 1, 2, 3 to jump between columns.',
  },
  {
    id: 'filters',
    target: 'filter-bar',
    title: 'Symmetric search, filters & sort',
    description:
      'Filter by keyword, quick view (All, Assigned to me, High priority, Due soon, Blocked), area, assignee, or sort order—all neatly aligned in one toolbar.',
    tip: 'Press / anywhere to jump straight into search.',
  },
  {
    id: 'progress',
    target: 'progress-bar',
    title: 'Live progress & WIP tracking',
    description:
      'Track completion percentage, active tasks, blocked flags, and In Progress WIP limits at a glance. Click the blocked count to filter straight to stalled cards.',
  },
  {
    id: 'actions',
    target: 'board-actions',
    title: 'Export backups & board settings',
    description:
      'Download a full JSON backup or Excel-ready CSV anytime. Open Settings to rename your board, adjust WIP limits, or switch between 4 themes including Neon Pulse.',
    tip: 'Press , to open Settings right away.',
  },
  {
    id: 'share',
    target: 'share-button',
    title: 'Share & sync in real time',
    description:
      'Generate a unique shareable URL with your active filters preserved. Open it in a second tab to see real-time sync—or use "Simulate teammate update" inside Share.',
    tip: 'Press S to open the Share modal.',
  },
  {
    id: 'shortcuts',
    target: 'shortcuts-button',
    title: 'Speed up with keyboard shortcuts',
    description:
      'Hover any task card to copy or duplicate, hover any column to paste, or open the shortcuts legend anytime to see every keybinding.',
    tip: 'Press ? anytime to view shortcuts, or click Guide to replay this tour.',
  },
];

export function hasSeenTour(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === 'true';
  } catch {
    return true;
  }
}

export function markTourSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, 'true');
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clampTourStepIndex(index: number, totalSteps: number = SYNCBOARD_TOUR_STEPS.length): number {
  if (totalSteps <= 0) return 0;
  return Math.max(0, Math.min(index, totalSteps - 1));
}
