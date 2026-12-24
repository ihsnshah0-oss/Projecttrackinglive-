import { Compass, Keyboard, Share2 } from 'lucide-react';

export type AppView = 'board' | 'list' | 'activity' | 'members' | 'widget';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenShare: () => void;
  onOpenShortcuts: () => void;
  onOpenTour: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'board', label: 'Board' },
  { id: 'list', label: 'List' },
  { id: 'activity', label: 'Activity' },
  { id: 'members', label: 'Members' },
  { id: 'widget', label: 'Widget' },
];

export function TopBar({
  activeView,
  onSelectView,
  onOpenShare,
  onOpenShortcuts,
  onOpenTour,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 transition-colors">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-1.5 sm:gap-8 px-2.5 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('board')}
          className="text-[13px] sm:text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
        >
          SyncBoard
        </button>

        {/* Zone 2: Clean Single-Line Text Navigation */}
        <nav aria-label="Workspace views" className="flex items-center gap-1.5 sm:gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`relative py-4 px-0.5 sm:px-0 text-[11px] sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm ${
                  isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#2563EB]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Guide + Shortcuts + Share actions (uniform h-9) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenTour}
            aria-label="Guided tour"
            title="Start guided tour"
            data-tour="guide-trigger"
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            data-tour="shortcuts-button"
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <Keyboard className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenShare}
            aria-label="Share"
            data-tour="share-button"
            className="inline-flex h-9 items-center gap-1.5 sm:gap-2 rounded-lg bg-[#2563EB] px-2.5 sm:px-4 text-xs sm:text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </div>
    </header>
  );
}
