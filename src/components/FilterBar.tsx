import { CheckSquare, ChevronDown, Search, X } from 'lucide-react';
import type { RefObject } from 'react';
import type {
  QuickFilterMode,
  SortMode,
  TaskCategory,
  TaskFilterState,
} from '../types/board';
import { SORT_OPTIONS, TASK_CATEGORIES } from '../types/board';
import { hasActiveFilters } from '../utils/boardLogic';

interface FilterBarProps {
  filters: TaskFilterState;
  sortMode: SortMode;
  onChange: (next: TaskFilterState) => void;
  onSortChange: (next: SortMode) => void;
  assignees: string[];
  visibleCount: number;
  totalCount: number;
  canFilterMine: boolean;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onSelectAll?: () => void;
  allSelected?: boolean;
  hasVisibleTasks?: boolean;
  categories?: TaskCategory[];
}

const QUICK_FILTERS: { id: QuickFilterMode; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Assigned to me' },
  { id: 'high', label: 'High priority' },
  { id: 'due_soon', label: 'Due soon' },
  { id: 'blocked', label: 'Blocked' },
];

export function FilterBar({
  filters,
  sortMode,
  onChange,
  onSortChange,
  assignees,
  visibleCount,
  totalCount,
  canFilterMine,
  searchInputRef,
  onSelectAll,
  allSelected = false,
  hasVisibleTasks = false,
  categories = TASK_CATEGORIES,
}: FilterBarProps) {
  const active = hasActiveFilters(filters);

  return (
    <section
      aria-label="Task filters"
      data-tour="filter-bar"
      className="rb-filter-bar rounded-2xl border border-slate-200 bg-white p-3"
    >
      <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-[220px_minmax(0,1fr)_auto] xl:items-center">
        {/* Search input */}
        <div className="relative w-full">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Filter tasks... (/)"
            aria-label="Search tasks"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange({ ...filters, search: '' })}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Segmented quick filters (symmetric h-9 dock) */}
        <div
          role="group"
          aria-label="Quick filters"
          className="inline-flex h-9 w-full xl:w-fit max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-lg bg-[#EEF1F5] px-1"
        >
          {QUICK_FILTERS.map((item) => {
            const isSelected = filters.quickFilter === item.id;
            const disabled = item.id === 'mine' && !canFilterMine;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => onChange({ ...filters, quickFilter: item.id })}
                title={disabled ? 'Sign in with Google to filter your assigned tasks' : undefined}
                className={`inline-flex h-7 items-center justify-center rounded-md px-2.5 text-xs font-medium whitespace-nowrap shrink-0 flex-1 xl:flex-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-45 disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Right symmetric controls grid: equal-height selects + clear + count */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(3,minmax(126px,1fr))_auto] sm:items-center">
          {/* Category select */}
          <div className="relative w-full">
            <select
              aria-label="Filter by area"
              value={filters.category}
              onChange={(e) =>
                onChange({ ...filters, category: e.target.value as TaskCategory | 'all' })
              }
              className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
            >
              <option value="all">All areas</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* Assignee select */}
          <div className="relative w-full">
            <select
              aria-label="Filter by assignee"
              value={filters.assignee}
              onChange={(e) => onChange({ ...filters, assignee: e.target.value })}
              className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
            >
              <option value="all">Anyone</option>
              <option value="unassigned">Unassigned</option>
              {assignees.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* Sort select */}
          <div className="relative w-full">
            <select
              aria-label="Sort tasks"
              value={sortMode}
              onChange={(e) => onSortChange(e.target.value as SortMode)}
              className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* Tabular task count + clear + select-all controls aligned symmetrically */}
          <div className="flex h-9 items-center justify-end gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3">
            {onSelectAll && hasVisibleTasks && (
              <button
                type="button"
                data-testid="filterbar-select-all"
                onClick={onSelectAll}
                title={allSelected ? 'Deselect all tasks (Esc)' : 'Select all visible tasks (Ctrl+A)'}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#2563EB] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
              >
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                {allSelected ? 'None' : 'Select all'}
              </button>
            )}
            {active && (
              <button
                type="button"
                data-testid="filterbar-clear-filters"
                onClick={() =>
                  onChange({ search: '', quickFilter: 'all', category: 'all', assignee: 'all' })
                }
                title="Clear all filters (Shift+X)"
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
              >
                Clear
              </button>
            )}
            <p className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0">
              {visibleCount === totalCount
                ? `${totalCount} ${totalCount === 1 ? 'task' : 'tasks'}`
                : `${visibleCount}/${totalCount}`}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
