import { RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Download,
  FileJson,
  FileSpreadsheet,
  FileUp,
  Flame,
  Layers,
  ListChecks,
  Search,
  Settings2,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  FilterStatus,
  SmartView,
  SortDirection,
  SortOption,
} from '../types/task';
import { CategoryOption, ThemeMode } from '../utils/taskHelpers';
import { LiquidNavItem, LiquidNavbar } from './ui/liquid-glass-navbar';

export type ExportFormat = 'json' | 'csv';
export type ExportScope = 'all' | 'filtered';

export interface SmartViewCounts {
  all: number;
  today: number;
  upcoming: number;
  overdue: number;
  pinned: number;
  archived: number;
}

interface FilterBarProps {
  filter: FilterStatus;
  onFilterChange: (filter: FilterStatus) => void;
  smartView: SmartView;
  onSmartViewChange: (view: SmartView) => void;
  smartViewCounts: SmartViewCounts;
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  categories: CategoryOption[];
  onManageCategories: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortBy: SortOption;
  onSortByChange: (sort: SortOption) => void;
  sortDirection: SortDirection;
  onToggleSortDirection: () => void;
  totalCount: number;
  visibleCount: number;
  activeCount: number;
  completedCount: number;
  selectionMode: boolean;
  selectedCount: number;
  onToggleSelectionMode: () => void;
  onSelectAllVisible: () => void;
  onClearSelection: () => void;
  onBatchComplete: (completed: boolean) => void;
  onBatchAssignCategory: (category: string | null) => void;
  onBatchArchive: (archived: boolean) => void;
  onBatchDelete: () => void;
  onClearCompleted: () => void;
  onExportTasks: (format: ExportFormat, scope: ExportScope) => void;
  onOpenImportModal: () => void;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  theme: ThemeMode;
  soundEnabled: boolean;
}

/**
 * Toolbar providing LiquidNavbar status tabs, Smart Views, Category chips,
 * live search, sort selector (including Custom Manual Order), batch actions,
 * and Backup (Export/Import) controls.
 */
export function FilterBar({
  filter,
  onFilterChange,
  smartView,
  onSmartViewChange,
  smartViewCounts,
  selectedCategory,
  onSelectCategory,
  categories,
  onManageCategories,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortByChange,
  sortDirection,
  onToggleSortDirection,
  totalCount,
  visibleCount,
  activeCount,
  completedCount,
  selectionMode,
  selectedCount,
  onToggleSelectionMode,
  onSelectAllVisible,
  onClearSelection,
  onBatchComplete,
  onBatchAssignCategory,
  onBatchArchive,
  onBatchDelete,
  onClearCompleted,
  onExportTasks,
  onOpenImportModal,
  searchInputRef,
  theme,
  soundEnabled,
}: FilterBarProps) {
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exportScope, setExportScope] = useState<ExportScope>('all');
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const isFilteredView =
    filter !== FilterStatus.All ||
    smartView !== SmartView.All ||
    selectedCategory !== null ||
    searchQuery.trim().length > 0;

  useEffect(() => {
    if (!isExportMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setIsExportMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsExportMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExportMenuOpen]);

  const handleSelectExport = (format: ExportFormat) => {
    const effectiveScope: ExportScope =
      isFilteredView && exportScope === 'filtered' ? 'filtered' : 'all';
    onExportTasks(format, effectiveScope);
    setIsExportMenuOpen(false);
  };

  const filterTabs = useMemo(
    () => [
      { id: FilterStatus.All, label: `All (${totalCount})` },
      { id: FilterStatus.Active, label: `Active (${activeCount})` },
      { id: FilterStatus.Completed, label: `Completed (${completedCount})` },
    ],
    [totalCount, activeCount, completedCount]
  );

  const navItems = useMemo<LiquidNavItem[]>(
    () => [
      {
        label: filterTabs[0].label,
        icon: <Layers className="h-4 w-4" aria-hidden="true" />,
        fx: 'pop',
      },
      {
        label: filterTabs[1].label,
        icon: <CircleDot className="h-4 w-4" aria-hidden="true" />,
        fx: 'drop',
      },
      {
        label: filterTabs[2].label,
        icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
        fx: 'wave',
      },
    ],
    [filterTabs]
  );

  const smartViewTabs = useMemo(
    () => [
      {
        id: SmartView.All,
        label: 'All Active',
        count: smartViewCounts.all,
        icon: Layers,
      },
      {
        id: SmartView.Today,
        label: 'Today',
        count: smartViewCounts.today,
        icon: Calendar,
      },
      {
        id: SmartView.Upcoming,
        label: 'Upcoming 7d',
        count: smartViewCounts.upcoming,
        icon: Sparkles,
      },
      {
        id: SmartView.Overdue,
        label: 'Overdue',
        count: smartViewCounts.overdue,
        icon: Flame,
      },
      {
        id: SmartView.Pinned,
        label: 'Pinned',
        count: smartViewCounts.pinned,
        icon: Star,
      },
      {
        id: SmartView.Archived,
        label: 'Archived',
        count: smartViewCounts.archived,
        icon: Archive,
      },
    ],
    [smartViewCounts]
  );

  const activeFilterIndex = Math.max(
    0,
    filterTabs.findIndex((tab) => tab.id === filter)
  );

  const remainingLabel =
    activeCount === 1 ? '1 task remaining' : `${activeCount} tasks remaining`;

  const sortDirectionLabel =
    sortDirection === SortDirection.Asc
      ? 'Sorted ascending. Switch to descending'
      : 'Sorted descending. Switch to ascending';

  return (
    <section aria-label="Filter and sort tasks" className="space-y-3">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/85 bg-white/85 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-md sm:p-4 dark:border-slate-800/80 dark:bg-slate-900/80 dark:shadow-none">
        {/* Main controls row: LiquidNavbar Filter Tabs + Search + Sort */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex max-w-full justify-start overflow-visible md:shrink-0">
            <LiquidNavbar
              items={navItems}
              active={activeFilterIndex}
              onChange={(index) => {
                const target = filterTabs[index];
                if (target) {
                  onFilterChange(target.id);
                }
              }}
              tone={theme}
              sound={soundEnabled}
              compact={false}
              size="sm"
              ariaLabel="Filter tasks by status"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-52 md:w-56">
              <label htmlFor="task-search-input" className="sr-only">
                Search tasks by title
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="task-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search tasks... (/)"
                title="Focus search (/)"
                className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:border-indigo-500 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus-visible:bg-slate-950"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search query"
                  className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="task-sort-select" className="sr-only">
                Sort tasks by
              </label>
              <select
                id="task-sort-select"
                value={sortBy}
                onChange={(e) => onSortByChange(e.target.value as SortOption)}
                className="min-h-[40px] flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:flex-initial dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200"
              >
                <option value={SortOption.CreatedAt}>Sort: Date Created</option>
                <option value={SortOption.DueDate}>Sort: Due Date</option>
                <option value={SortOption.Priority}>Sort: Priority</option>
                <option value={SortOption.Manual}>Sort: Custom Order</option>
              </select>

              <button
                type="button"
                onClick={onToggleSortDirection}
                aria-label={sortDirectionLabel}
                title={
                  sortDirection === SortDirection.Asc ? 'Ascending' : 'Descending'
                }
                className="liquid-btn inline-flex min-h-[40px] min-w-[40px] items-center justify-center text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-200"
              >
                {sortDirection === SortDirection.Asc ? (
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Smart Views row */}
        <div
          role="group"
          aria-label="Smart views"
          className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800"
        >
          {smartViewTabs.map((view) => {
            const Icon = view.icon;
            const active = smartView === view.id;
            const isOverdueHighlight = view.id === SmartView.Overdue && view.count > 0;
            return (
              <button
                key={view.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSmartViewChange(view.id)}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200'
                    : isOverdueHighlight
                      ? 'border-red-200/80 bg-red-50/60 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-300'
                      : 'border-slate-200/80 bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{view.label}</span>
                <span className="font-mono text-[11px] opacity-75 tabular-nums">
                  {view.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category Filter Chips row */}
        <div
          role="group"
          aria-label="Filter by category"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === null}
            onClick={() => onSelectCategory(null)}
            className={`inline-flex min-h-[30px] items-center rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === null
                ? 'border-slate-800 bg-slate-900 text-white dark:border-slate-200 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            All categories
          </button>

          {categories.map((cat) => {
            const active = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onSelectCategory(active ? null : cat.name)
                }
                className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-200'
                    : 'border-slate-200 bg-white/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span>{cat.name}</span>
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={selectedCategory === 'Uncategorized'}
            onClick={() =>
              onSelectCategory(
                selectedCategory === 'Uncategorized' ? null : 'Uncategorized'
              )
            }
            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'Uncategorized'
                ? 'border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-200'
                : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-400"
              aria-hidden="true"
            />
            <span>Uncategorized</span>
          </button>

          <button
            type="button"
            onClick={onManageCategories}
            title="Manage custom categories & colors"
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-indigo-600 transition-colors hover:border-indigo-400 hover:bg-indigo-50/60 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
          >
            <Settings2 className="h-3 w-3" aria-hidden="true" />
            <span>Manage</span>
          </button>
        </div>

        {/* Summary bar: Remaining count + Select Mode + Export/Import + Clear completed */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="font-medium text-slate-600 tabular-nums dark:text-slate-400">
              {remainingLabel}
            </p>
            {sortBy === SortOption.Manual && (
              <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                Drag handles or ↑↓ enabled
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={selectionMode}
              disabled={visibleCount === 0 && !selectionMode}
              onClick={onToggleSelectionMode}
              className={`liquid-btn inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:pointer-events-none disabled:opacity-40 whitespace-nowrap shrink-0 ${
                selectionMode
                  ? 'text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{selectionMode ? 'Done selecting' : 'Select'}</span>
            </button>

            {/* Backup (Export & Import) dropdown */}
            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isExportMenuOpen}
                onClick={() => setIsExportMenuOpen((prev) => !prev)}
                className="liquid-btn inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Backup</span>
                <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
              </button>

              {isExportMenuOpen && (
                <div
                  role="menu"
                  aria-label="Export or import task list"
                  className="absolute right-0 z-30 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
                >
                  {isFilteredView && totalCount > 0 && (
                    <div className="mb-1.5 border-b border-slate-100 px-2 pb-2 pt-1 dark:border-slate-800">
                      <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Export scope
                      </p>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() => setExportScope('all')}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                            exportScope === 'all'
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                          }`}
                        >
                          All ({totalCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setExportScope('filtered')}
                          disabled={visibleCount === 0}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                            exportScope === 'filtered'
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                          }`}
                        >
                          Shown ({visibleCount})
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    disabled={
                      totalCount === 0 ||
                      (isFilteredView &&
                        exportScope === 'filtered' &&
                        visibleCount === 0)
                    }
                    onClick={() => handleSelectExport('json')}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <FileJson
                      className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-medium">Export as JSON</div>
                      <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        Structured backup file
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={
                      totalCount === 0 ||
                      (isFilteredView &&
                        exportScope === 'filtered' &&
                        visibleCount === 0)
                    }
                    onClick={() => handleSelectExport('csv')}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <FileSpreadsheet
                      className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-medium">Export as CSV</div>
                      <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        Excel &amp; Google Sheets ready
                      </div>
                    </div>
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      onOpenImportModal();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <FileUp
                      className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-medium">Import JSON / CSV</div>
                      <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        Restore tasks from backup
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClearCompleted}
              disabled={completedCount === 0}
              className="liquid-btn-danger inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:pointer-events-none disabled:opacity-40 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Clear completed{completedCount > 0 ? ` (${completedCount})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Contextual Batch Actions Bar when selectionMode is active */}
        {selectionMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/80 px-3 py-2 text-xs dark:border-indigo-800/80 dark:bg-indigo-950/50">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                {selectedCount} selected
              </span>
              <button
                type="button"
                onClick={onSelectAllVisible}
                className="font-medium text-indigo-700 hover:underline dark:text-indigo-300"
              >
                Select all shown ({visibleCount})
              </button>
              {selectedCount > 0 && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="font-medium text-slate-600 hover:underline dark:text-slate-400"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={() => onBatchComplete(true)}
                className="liquid-btn inline-flex min-h-[32px] items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 disabled:opacity-40 dark:text-emerald-300"
              >
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Complete</span>
              </button>

              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={() => onBatchComplete(false)}
                className="liquid-btn inline-flex min-h-[32px] items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 disabled:opacity-40 dark:text-slate-200"
              >
                <span>Uncomplete</span>
              </button>

              <select
                aria-label="Assign category to selected tasks"
                disabled={selectedCount === 0}
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__clear__') {
                    onBatchAssignCategory(null);
                  } else if (val) {
                    onBatchAssignCategory(val);
                  }
                  e.target.value = '';
                }}
                className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="" disabled>
                  Set category...
                </option>
                {categories.map((cat) => (
                  <option key={cat.name} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
                <option value="__clear__">Clear category</option>
              </select>

              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={() =>
                  onBatchArchive(smartView !== SmartView.Archived)
                }
                className="liquid-btn inline-flex min-h-[32px] items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 disabled:opacity-40 dark:text-slate-200"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {smartView === SmartView.Archived ? 'Restore' : 'Archive'}
                </span>
              </button>

              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onBatchDelete}
                className="liquid-btn-danger inline-flex min-h-[32px] items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 disabled:opacity-40 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
