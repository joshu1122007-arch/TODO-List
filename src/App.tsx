/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Command,
  Keyboard,
  LogOut,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { CelebrationBurst } from './components/CelebrationBurst';
import { CommandPalette } from './components/CommandPalette';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ExportFormat, ExportScope, FilterBar, SmartViewCounts } from './components/FilterBar';
import { FocusTimer } from './components/FocusTimer';
import { ImportTasksModal } from './components/ImportTasksModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAStatus';
import { ShortcutsDialog } from './components/ShortcutsDialog';
import { TaskEditModal } from './components/TaskEditModal';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import { TaskProgress } from './components/TaskProgress';
import { TaskStats } from './components/TaskStats';
import { InteractiveNeuralVortex } from './components/ui/interactive-neural-vortex-background';
import {
  LiquidToggle,
  NimbusToggleIcons,
} from './components/ui/liquid-glass-toggle';
import { useFirebaseAuth } from './contexts/FirebaseContext';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import {
  CustomCategory,
  FilterStatus,
  Priority,
  SmartView,
  SortDirection,
  SortOption,
  Task,
  TaskDraft,
} from './types/task';
import { exportTasksAsCSV, exportTasksAsJSON } from './utils/exportTasks';
import {
  batchArchiveTasksInFirestore,
  batchAssignCategoryInFirestore,
  batchDeleteTasksInFirestore,
  batchUpdateTasksCompletionInFirestore,
  clearCompletedTasksInFirestore,
  createCategoryInFirestore,
  createTaskInFirestore,
  deleteCategoryInFirestore,
  deleteTaskInFirestore,
  importTasksToFirestore,
  logTaskFocusMinutesInFirestore,
  migrateLegacyTasksToFirestore,
  reorderTasksInFirestore,
  subscribeToUserCategories,
  subscribeToUserTasks,
  toggleTaskArchiveInFirestore,
  toggleTaskCompletionInFirestore,
  toggleTaskPinInFirestore,
  updateCategoryInFirestore,
  updateTaskInFirestore,
} from './utils/firestoreTasks';
import { ParsedImportTask } from './utils/importTasks';
import {
  loadSoundEnabled,
  playAddTaskSound,
  playCelebrationSound,
  playDeleteTaskSound,
  playToggleCompleteSound,
  saveSoundEnabled,
} from './utils/soundEffects';
import {
  clearTasksFromStorage,
  getMergedCategories,
  getNextRecurrenceDate,
  getVisibleTasks,
  isTaskDueToday,
  isTaskOverdue,
  isTaskUpcoming,
  loadInitialTheme,
  loadTasksFromStorage,
  resetChecklistInNotes,
  saveThemeToStorage,
  ThemeMode,
} from './utils/taskHelpers';

function parseReadableError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      return parsed.error;
    }
  } catch {
    // Plain error string
  }
  return raw || 'An unexpected error occurred.';
}

export default function App() {
  const {
    user,
    authReady,
    isSigningIn,
    authError,
    signIn,
    logout,
    clearAuthError,
  } = useFirebaseAuth();

  // Real-time tasks & custom categories synced from Firestore
  const [tasks, setTasks] = useState<Task[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Persisted light/dark theme & sound settings
  const [theme, setTheme] = useState<ThemeMode>(() => loadInitialTheme());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());

  // Filtering, smart views, category chips, search, and sorting controls
  const [filter, setFilter] = useState<FilterStatus>(FilterStatus.All);
  const [smartView, setSmartView] = useState<SmartView>(SmartView.All);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>(SortOption.CreatedAt);
  const [sortDirection, setSortDirection] = useState<SortDirection>(SortDirection.Desc);

  // Batch selection mode
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Focus / Pomodoro timer state
  const [isFocusTimerOpen, setIsFocusTimerOpen] = useState(false);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);

  // Celebratory micro-feedback
  const [celebrationBurst, setCelebrationBurst] = useState<{
    key: number;
    message: string | null;
  }>({ key: 0, message: null });

  // Accessible modal dialog state
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [isBatchDeleteConfirmOpen, setIsBatchDeleteConfirmOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);

  // Refs for global keyboard shortcut focus targets
  const titleInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Apply `.dark` class to <html> and persist theme preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemeToStorage(theme);
  }, [theme]);

  // Persist sound effects toggle preference
  useEffect(() => {
    saveSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  // Subscribe to Firestore tasks & custom categories ONLY when auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady) {
      return;
    }

    if (!user) {
      setTasks([]);
      setCustomCategories([]);
      setTasksLoading(false);
      setSyncError(null);
      return;
    }

    let cancelled = false;
    setTasksLoading(true);
    setSyncError(null);

    const legacyTasks = loadTasksFromStorage();
    if (legacyTasks.length > 0) {
      void migrateLegacyTasksToFirestore(user.uid, legacyTasks)
        .then(() => {
          clearTasksFromStorage();
        })
        .catch((error) => {
          if (!cancelled) {
            setSyncError(parseReadableError(error));
          }
        });
    }

    const unsubTasks = subscribeToUserTasks(
      user.uid,
      (nextTasks) => {
        if (!cancelled) {
          setTasks(nextTasks);
          setTasksLoading(false);
          setSyncError(null);
        }
      },
      (error) => {
        if (!cancelled) {
          setSyncError(parseReadableError(error));
          setTasksLoading(false);
        }
      }
    );

    const unsubCategories = subscribeToUserCategories(
      user.uid,
      (nextCategories) => {
        if (!cancelled) {
          setCustomCategories(nextCategories);
        }
      },
      (error) => {
        if (!cancelled) {
          setSyncError(parseReadableError(error));
        }
      }
    );

    return () => {
      cancelled = true;
      unsubTasks();
      unsubCategories();
    };
  }, [authReady, user]);

  // Keep selectedIds pruned to existing tasks
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const validIds = new Set(tasks.map((t) => t.id));
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [tasks]);

  const categories = useMemo(
    () => getMergedCategories(customCategories),
    [customCategories]
  );

  const categoryColors = useMemo(() => {
    const map: Record<string, string> = {};
    for (const cat of categories) {
      map[cat.name] = cat.color;
    }
    return map;
  }, [categories]);

  const focusedTask = useMemo(
    () => tasks.find((t) => t.id === focusedTaskId) ?? null,
    [tasks, focusedTaskId]
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        playAddTaskSound(true);
      }
      return next;
    });
  }, []);

  const handleCloseTopModalOrBlur = useCallback(() => {
    if (isCommandPaletteOpen) {
      setIsCommandPaletteOpen(false);
      return;
    }
    if (isCategoryManagerOpen) {
      setIsCategoryManagerOpen(false);
      return;
    }
    if (isImportModalOpen) {
      setIsImportModalOpen(false);
      return;
    }
    if (isShortcutsOpen) {
      setIsShortcutsOpen(false);
      return;
    }
    if (taskToEdit) {
      setTaskToEdit(null);
      return;
    }
    if (taskToDelete) {
      setTaskToDelete(null);
      return;
    }
    if (isClearConfirmOpen) {
      setIsClearConfirmOpen(false);
      return;
    }
    if (isBatchDeleteConfirmOpen) {
      setIsBatchDeleteConfirmOpen(false);
      return;
    }

    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) {
      active.blur();
    }
  }, [
    isCommandPaletteOpen,
    isCategoryManagerOpen,
    isImportModalOpen,
    isShortcutsOpen,
    taskToEdit,
    taskToDelete,
    isClearConfirmOpen,
    isBatchDeleteConfirmOpen,
  ]);

  const isAnyModalOpen =
    isCommandPaletteOpen ||
    isCategoryManagerOpen ||
    isImportModalOpen ||
    isShortcutsOpen ||
    Boolean(taskToEdit) ||
    Boolean(taskToDelete) ||
    isClearConfirmOpen ||
    isBatchDeleteConfirmOpen;

  useKeyboardShortcuts({
    enabled: Boolean(authReady && user),
    isModalOpen: isAnyModalOpen,
    onFocusNewTask: () => titleInputRef.current?.focus(),
    onFocusSearch: () => searchInputRef.current?.focus(),
    onSelectFilter: setFilter,
    onToggleTheme: handleToggleTheme,
    onToggleSound: handleToggleSound,
    onToggleCommandPalette: () => setIsCommandPaletteOpen((prev) => !prev),
    onToggleFocusTimer: () => setIsFocusTimerOpen((prev) => !prev),
    onToggleShortcutsHelp: () => setIsShortcutsOpen((prev) => !prev),
    onEscape: handleCloseTopModalOrBlur,
  });

  // Derived non-archived metrics & smart view counts
  const activeWorkspaceTasks = useMemo(
    () => tasks.filter((t) => !t.archived),
    [tasks]
  );

  const totalCount = activeWorkspaceTasks.length;
  const completedCount = activeWorkspaceTasks.filter((t) => t.completed).length;
  const activeCount = totalCount - completedCount;
  const overdueCount = activeWorkspaceTasks.filter((t) => isTaskOverdue(t)).length;

  const smartViewCounts = useMemo<SmartViewCounts>(
    () => ({
      all: activeWorkspaceTasks.length,
      today: activeWorkspaceTasks.filter((t) => isTaskDueToday(t)).length,
      upcoming: activeWorkspaceTasks.filter((t) => isTaskUpcoming(t, 7)).length,
      overdue: overdueCount,
      pinned: activeWorkspaceTasks.filter((t) => t.pinned).length,
      archived: tasks.filter((t) => t.archived).length,
    }),
    [activeWorkspaceTasks, overdueCount, tasks]
  );

  const visibleTasks = useMemo(
    () =>
      getVisibleTasks(
        tasks,
        filter,
        searchQuery,
        sortBy,
        sortDirection,
        smartView,
        selectedCategory
      ),
    [tasks, filter, searchQuery, sortBy, sortDirection, smartView, selectedCategory]
  );

  // Create a new task in Firestore
  const handleAddTask = async (draft: TaskDraft) => {
    if (!user) return;
    setSyncError(null);
    try {
      await createTaskInFirestore(user.uid, draft);
      playAddTaskSound(soundEnabled);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  // Toggle completed state in Firestore + auto-spawn recurring occurrence + celebrations
  const handleToggleComplete = async (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const nextCompleted = !target.completed;
    setSyncError(null);
    try {
      await toggleTaskCompletionInFirestore(id, nextCompleted);

      if (nextCompleted) {
        // Auto-spawn next occurrence if recurring
        if (user && target.recurrence && target.recurrence !== 'none') {
          const nextDue = getNextRecurrenceDate(
            target.dueDate,
            target.recurrence
          );
          await createTaskInFirestore(user.uid, {
            title: target.title,
            description: target.description,
            priority: target.priority,
            category: target.category,
            notes: resetChecklistInNotes(target.notes),
            dueDate: nextDue,
            recurrence: target.recurrence,
            pinned: target.pinned,
          });
        }

        const isFinalActiveTask =
          !target.archived && activeCount === 1 && totalCount > 0;
        const isHighPriority = target.priority === Priority.High;

        if (isFinalActiveTask || isHighPriority) {
          setCelebrationBurst({
            key: Date.now(),
            message: isFinalActiveTask
              ? 'All tasks completed! Great momentum.'
              : `Completed high-priority task: "${target.title}"`,
          });
          playCelebrationSound(soundEnabled);
        } else {
          playToggleCompleteSound(soundEnabled, true);
        }
      } else {
        playToggleCompleteSound(soundEnabled, false);
      }
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  const handleTogglePin = async (task: Task) => {
    setSyncError(null);
    try {
      await toggleTaskPinInFirestore(task.id, !task.pinned);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  const handleToggleArchive = async (task: Task) => {
    setSyncError(null);
    try {
      await toggleTaskArchiveInFirestore(task.id, !task.archived);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  const handleStartFocus = (task: Task) => {
    setFocusedTaskId(task.id);
    setIsFocusTimerOpen(true);
  };

  const handleLogFocusMinutes = useCallback(
    async (taskId: string, addedMinutes: number) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextTotal = (target.focusMinutes ?? 0) + addedMinutes;
      try {
        await logTaskFocusMinutesInFirestore(taskId, nextTotal);
      } catch (error) {
        setSyncError(parseReadableError(error));
      }
    },
    [tasks]
  );

  // Update task fields in Firestore
  const handleUpdateTask = async (id: string, updates: TaskDraft) => {
    setSyncError(null);
    try {
      await updateTaskInFirestore(id, updates);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  // Manual drag-and-drop & step reordering
  const handleReorderTask = async (sourceId: string, targetId: string) => {
    const currentList = [...visibleTasks];
    const fromIdx = currentList.findIndex((t) => t.id === sourceId);
    const toIdx = currentList.findIndex((t) => t.id === targetId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const [moved] = currentList.splice(fromIdx, 1);
    currentList.splice(toIdx, 0, moved);

    const baseTime = Date.now();
    const isAsc = sortDirection === SortDirection.Asc;
    const updates = currentList.map((item, idx) => ({
      id: item.id,
      order: isAsc ? baseTime + idx * 10 : baseTime + (currentList.length - idx) * 10,
    }));

    setSyncError(null);
    try {
      await reorderTasksInFirestore(updates);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  const handleMoveTaskStep = (taskId: string, direction: 'up' | 'down') => {
    const idx = visibleTasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= visibleTasks.length) return;
    void handleReorderTask(taskId, visibleTasks[targetIdx].id);
  };

  // Confirm single task deletion in Firestore
  const handleConfirmDeleteTask = async () => {
    if (!taskToDelete) return;
    const targetId = taskToDelete.id;
    setTaskToDelete(null);
    setSyncError(null);
    try {
      await deleteTaskInFirestore(targetId);
      playDeleteTaskSound(soundEnabled);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  // Confirm clearing all completed non-archived tasks in Firestore
  const handleConfirmClearCompleted = async () => {
    const completedIds = activeWorkspaceTasks
      .filter((t) => t.completed)
      .map((t) => t.id);
    setIsClearConfirmOpen(false);
    if (completedIds.length === 0) return;
    setSyncError(null);
    try {
      await clearCompletedTasksInFirestore(completedIds);
      playDeleteTaskSound(soundEnabled);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  // Batch action handlers
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchComplete = async (completed: boolean) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setSyncError(null);
    try {
      await batchUpdateTasksCompletionInFirestore(ids, completed);
      playToggleCompleteSound(soundEnabled, completed);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  const handleBatchAssignCategory = async (category: string | null) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setSyncError(null);
    try {
      await batchAssignCategoryInFirestore(ids, category);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  const handleBatchArchive = async (archived: boolean) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setSyncError(null);
    try {
      await batchArchiveTasksInFirestore(ids, archived);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  const handleConfirmBatchDelete = async () => {
    const ids = Array.from(selectedIds);
    setIsBatchDeleteConfirmOpen(false);
    if (ids.length === 0) return;
    setSyncError(null);
    try {
      await batchDeleteTasksInFirestore(ids);
      playDeleteTaskSound(soundEnabled);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (error) {
      setSyncError(parseReadableError(error));
    }
  };

  const handleImportTasks = async (imported: ParsedImportTask[]) => {
    if (!user) return 0;
    const count = await importTasksToFirestore(user.uid, imported);
    if (count > 0) {
      playAddTaskSound(soundEnabled);
      setCelebrationBurst({
        key: Date.now(),
        message: `Imported ${count} ${count === 1 ? 'task' : 'tasks'} cleanly.`,
      });
    }
    return count;
  };

  // Switch sort field with an intuitive default direction
  const handleSortByChange = (nextSort: SortOption) => {
    setSortBy(nextSort);
    if (nextSort === SortOption.DueDate || nextSort === SortOption.Manual) {
      setSortDirection(SortDirection.Asc);
    } else {
      setSortDirection(SortDirection.Desc);
    }
  };

  const handleToggleSortDirection = () => {
    setSortDirection((prev) =>
      prev === SortDirection.Asc ? SortDirection.Desc : SortDirection.Asc
    );
  };

  const handleResetFilters = () => {
    setFilter(FilterStatus.All);
    setSmartView(SmartView.All);
    setSelectedCategory(null);
    setSearchQuery('');
  };

  const handleExportTasks = (format: ExportFormat, scope: ExportScope) => {
    const targetTasks = scope === 'filtered' ? visibleTasks : tasks;
    if (format === 'json') {
      exportTasksAsJSON(targetTasks);
    } else {
      exportTasksAsCSV(targetTasks);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 transition-colors duration-150 dark:bg-slate-950 dark:text-slate-100">
        {/* Interactive WebGL Neural Vortex Background */}
        <InteractiveNeuralVortex theme={theme} />

        {/* Celebratory particle burst & milestone toast */}
        <CelebrationBurst
          burstKey={celebrationBurst.key}
          message={celebrationBurst.message}
          onComplete={() => setCelebrationBurst({ key: 0, message: null })}
        />

        {/* Top bar */}
        <header className="relative z-10 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/75">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white dark:bg-indigo-500">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100">
                Taskflow
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              <PWAInstallButton />

              {user && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsCommandPaletteOpen(true)}
                    aria-label="Open command palette"
                    title="Command Palette (Cmd/Ctrl + K)"
                    className="liquid-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
                  >
                    <Command className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    <span className="hidden md:inline">Cmd+K</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFocusTimerOpen((prev) => !prev)}
                    aria-pressed={isFocusTimerOpen}
                    aria-label="Toggle focus timer"
                    title="Focus Timer (F)"
                    className={`liquid-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 ${
                      isFocusTimerOpen
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Timer className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden md:inline">Focus</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsShortcutsOpen(true)}
                    aria-label="Open keyboard shortcuts guide"
                    title="Keyboard shortcuts (?)"
                    className="liquid-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
                  >
                    <Keyboard className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    <span className="hidden lg:inline">Shortcuts</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleToggleSound}
                aria-pressed={soundEnabled}
                aria-label={
                  soundEnabled ? 'Disable sound effects' : 'Enable sound effects'
                }
                title={
                  soundEnabled
                    ? 'Sound effects on (M to mute)'
                    : 'Sound effects muted (M to unmute)'
                }
                className="liquid-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span className="hidden lg:inline">Sound</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                    <span className="hidden lg:inline">Muted</span>
                  </>
                )}
              </button>

              <LiquidToggle
                size={40}
                tone={theme}
                checked={theme === 'dark'}
                onCheckedChange={(isDark) =>
                  setTheme(isDark ? 'dark' : 'light')
                }
                icons={{
                  off: NimbusToggleIcons.sun,
                  on: NimbusToggleIcons.moon,
                }}
                sound={soundEnabled}
                label={
                  theme === 'light'
                    ? 'Switch to dark mode'
                    : 'Switch to light mode'
                }
                title="Toggle theme (T)"
              />

              {user && (
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  title={`Signed in as ${user.displayName || user.email || 'user'}`}
                  className="liquid-btn inline-flex min-h-[40px] items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? 'User avatar'}
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  ) : null}
                  <LogOut className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span className="hidden lg:inline">Sign out</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="relative z-10 mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          {!authReady ? (
            <div className="space-y-4" aria-label="Loading workspace">
              <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800/80" />
              <div className="h-36 w-full animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-900/80" />
              <div className="h-24 w-full animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-900/80" />
            </div>
          ) : !user ? (
            <section
              aria-label="Sign in"
              className="mx-auto mt-8 max-w-md rounded-xl border border-slate-200/85 bg-white/85 p-6 text-center shadow-[0_1px_3px_rgba(15,23,42,0.06)] backdrop-blur-md sm:mt-14 sm:p-8 dark:border-slate-800/80 dark:bg-slate-900/80 dark:shadow-none"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>

              <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Sign in to Taskflow
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Sign in with your Google account to securely save your tasks, track streaks, and sync across sessions.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-left text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="flex-1">{authError}</span>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    aria-label="Dismiss sign-in error"
                    className="rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={signIn}
                disabled={isSigningIn}
                className="liquid-btn mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-3 px-5 py-2.5 text-sm font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 dark:text-slate-100"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>{isSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
              </button>
            </section>
          ) : (
            <>
              <div className="mb-6 flex flex-col gap-1 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
                    My Tasks
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {user.displayName
                      ? `Welcome back, ${user.displayName}. Organize priorities and track deadlines.`
                      : 'Organize priorities, track deadlines, and stay focused.'}
                  </p>
                </div>

                {overdueCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setSmartView(SmartView.Overdue)}
                    className="self-start text-xs font-medium text-red-700 underline-offset-2 hover:underline tabular-nums sm:self-auto dark:text-red-400"
                  >
                    {overdueCount === 1
                      ? '1 overdue task needs attention'
                      : `${overdueCount} overdue tasks need attention`}
                  </button>
                )}
              </div>

              {syncError && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="flex-1">{syncError}</span>
                  <button
                    type="button"
                    onClick={() => setSyncError(null)}
                    aria-label="Dismiss error"
                    className="rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="space-y-5">
                <FocusTimer
                  isOpen={isFocusTimerOpen}
                  attachedTask={focusedTask}
                  soundEnabled={soundEnabled}
                  onClose={() => setIsFocusTimerOpen(false)}
                  onDetachTask={() => setFocusedTaskId(null)}
                  onLogMinutes={handleLogFocusMinutes}
                />

                <TaskForm
                  onAddTask={handleAddTask}
                  titleInputRef={titleInputRef}
                  categories={categories}
                  onManageCategories={() => setIsCategoryManagerOpen(true)}
                />

                <TaskProgress
                  totalCount={totalCount}
                  completedCount={completedCount}
                />

                <FilterBar
                  filter={filter}
                  onFilterChange={setFilter}
                  smartView={smartView}
                  onSmartViewChange={setSmartView}
                  smartViewCounts={smartViewCounts}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  categories={categories}
                  onManageCategories={() => setIsCategoryManagerOpen(true)}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  sortBy={sortBy}
                  onSortByChange={handleSortByChange}
                  sortDirection={sortDirection}
                  onToggleSortDirection={handleToggleSortDirection}
                  totalCount={totalCount}
                  visibleCount={visibleTasks.length}
                  activeCount={activeCount}
                  completedCount={completedCount}
                  selectionMode={selectionMode}
                  selectedCount={selectedIds.size}
                  onToggleSelectionMode={() => {
                    setSelectionMode((prev) => {
                      if (prev) setSelectedIds(new Set());
                      return !prev;
                    });
                  }}
                  onSelectAllVisible={() =>
                    setSelectedIds(new Set(visibleTasks.map((t) => t.id)))
                  }
                  onClearSelection={() => setSelectedIds(new Set())}
                  onBatchComplete={handleBatchComplete}
                  onBatchAssignCategory={handleBatchAssignCategory}
                  onBatchArchive={handleBatchArchive}
                  onBatchDelete={() => setIsBatchDeleteConfirmOpen(true)}
                  onClearCompleted={() => setIsClearConfirmOpen(true)}
                  onExportTasks={handleExportTasks}
                  onOpenImportModal={() => setIsImportModalOpen(true)}
                  searchInputRef={searchInputRef}
                  theme={theme}
                  soundEnabled={soundEnabled}
                />

                {tasksLoading ? (
                  <div className="space-y-2.5" aria-label="Loading tasks">
                    <div className="h-20 w-full animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-900" />
                    <div className="h-20 w-full animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-900" />
                  </div>
                ) : (
                  <TaskList
                    tasks={visibleTasks}
                    totalTaskCount={tasks.length}
                    filter={filter}
                    smartView={smartView}
                    selectedCategory={selectedCategory}
                    searchQuery={searchQuery}
                    categoryColors={categoryColors}
                    selectionMode={selectionMode}
                    selectedIds={selectedIds}
                    onToggleSelect={handleToggleSelect}
                    focusedTaskId={focusedTaskId}
                    isDragEnabled={sortBy === SortOption.Manual}
                    onToggleComplete={handleToggleComplete}
                    onTogglePin={handleTogglePin}
                    onToggleArchive={handleToggleArchive}
                    onStartFocus={handleStartFocus}
                    onUpdateTask={handleUpdateTask}
                    onRequestEdit={setTaskToEdit}
                    onRequestDelete={setTaskToDelete}
                    onReorderTask={handleReorderTask}
                    onMoveTaskStep={handleMoveTaskStep}
                    onResetFilters={handleResetFilters}
                  />
                )}

                <TaskStats
                  tasks={activeWorkspaceTasks}
                  categories={categories}
                  theme={theme}
                  soundEnabled={soundEnabled}
                />
              </div>
            </>
          )}
        </main>

        {/* Single-task delete confirmation */}
        <ConfirmDialog
          isOpen={Boolean(taskToDelete)}
          title="Delete task"
          message={
            taskToDelete
              ? `Are you sure you want to delete "${taskToDelete.title}"? This action cannot be undone.`
              : ''
          }
          confirmLabel="Delete task"
          onConfirm={handleConfirmDeleteTask}
          onCancel={() => setTaskToDelete(null)}
        />

        {/* Clear completed tasks confirmation */}
        <ConfirmDialog
          isOpen={isClearConfirmOpen}
          title="Clear completed tasks"
          message={`Are you sure you want to permanently remove ${completedCount} completed ${
            completedCount === 1 ? 'task' : 'tasks'
          }?`}
          confirmLabel="Clear completed"
          onConfirm={handleConfirmClearCompleted}
          onCancel={() => setIsClearConfirmOpen(false)}
        />

        {/* Batch delete confirmation */}
        <ConfirmDialog
          isOpen={isBatchDeleteConfirmOpen}
          title="Delete selected tasks"
          message={`Are you sure you want to permanently delete ${selectedIds.size} selected ${
            selectedIds.size === 1 ? 'task' : 'tasks'
          }? This cannot be undone.`}
          confirmLabel="Delete selected"
          onConfirm={handleConfirmBatchDelete}
          onCancel={() => setIsBatchDeleteConfirmOpen(false)}
        />

        {/* Task edit & long-form notes modal */}
        <TaskEditModal
          task={taskToEdit}
          categories={categories}
          onSave={handleUpdateTask}
          onClose={() => setTaskToEdit(null)}
        />

        {/* Custom Categories & Color Tags modal */}
        <CategoryManagerModal
          isOpen={isCategoryManagerOpen}
          categories={categories}
          customCategories={customCategories}
          onCreateCategory={async (name, color) => {
            if (!user) return;
            await createCategoryInFirestore(user.uid, name, color);
          }}
          onUpdateCategory={updateCategoryInFirestore}
          onDeleteCategory={deleteCategoryInFirestore}
          onClose={() => setIsCategoryManagerOpen(false)}
        />

        {/* JSON / CSV Backup Import modal */}
        <ImportTasksModal
          isOpen={isImportModalOpen}
          existingTasks={tasks}
          onImport={handleImportTasks}
          onClose={() => setIsImportModalOpen(false)}
        />

        {/* Command Palette (Cmd/Ctrl + K) */}
        <CommandPalette
          isOpen={isCommandPaletteOpen}
          tasks={tasks}
          categories={categories}
          theme={theme}
          soundEnabled={soundEnabled}
          onClose={() => setIsCommandPaletteOpen(false)}
          onSelectSmartView={setSmartView}
          onSelectFilter={setFilter}
          onSelectCategory={setSelectedCategory}
          onFocusNewTask={() => titleInputRef.current?.focus()}
          onToggleTheme={handleToggleTheme}
          onToggleSound={handleToggleSound}
          onOpenFocusTimer={() => setIsFocusTimerOpen(true)}
          onOpenCategoryManager={() => setIsCategoryManagerOpen(true)}
          onOpenImportModal={() => setIsImportModalOpen(true)}
          onEditTask={setTaskToEdit}
        />

        {/* Keyboard shortcuts guide modal */}
        <ShortcutsDialog
          isOpen={isShortcutsOpen}
          onClose={() => setIsShortcutsOpen(false)}
        />

        {/* PWA Offline status indicator */}
        <OfflineIndicator />
      </div>
    </MotionConfig>
  );
}
