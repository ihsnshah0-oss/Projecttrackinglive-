import { ChevronDown, Search, X } from 'lucide-react';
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
}: FilterBarProps) {
  const active = hasActiveFilters(filters);

  return (
    <section
      aria-label="Task filters"
      className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between border-b border-slate-200 pb-4"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search input */}
        <div className="relative w-full sm:w-52">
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

        {/* Segmented quick filters */}
        <div
          role="group"
          aria-label="Quick filters"
          className="inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-lg bg-[#EEF1F5] p-1"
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
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-45 disabled:cursor-not-allowed ${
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

        {/* Category select */}
        <div className="relative">
          <select
            aria-label="Filter by area"
            value={filters.category}
            onChange={(e) =>
              onChange({ ...filters, category: e.target.value as TaskCategory | 'all' })
            }
            className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
          >
            <option value="all">All areas</option>
            {TASK_CATEGORIES.map((cat) => (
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
        <div className="relative">
          <select
            aria-label="Filter by assignee"
            value={filters.assignee}
            onChange={(e) => onChange({ ...filters, assignee: e.target.value })}
            className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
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

        {active && (
          <button
            type="button"
            onClick={() =>
              onChange({ search: '', quickFilter: 'all', category: 'all', assignee: 'all' })
            }
            className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm px-1 py-1"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Right zone: Sort + Tabular count */}
      <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
        <div className="relative">
          <select
            aria-label="Sort tasks"
            value={sortMode}
            onChange={(e) => onSortChange(e.target.value as SortMode)}
            className="h-9 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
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

        <p className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
          {visibleCount === totalCount
            ? `${totalCount} ${totalCount === 1 ? 'task' : 'tasks'}`
            : `Showing ${visibleCount} of ${totalCount}`}
        </p>
      </div>
    </section>
  );
}
