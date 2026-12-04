import { KeyboardEvent as ReactKeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Calendar,
  CheckSquare,
  Command,
  FileUp,
  Moon,
  Plus,
  Search,
  Sparkles,
  Star,
  Sun,
  Tag,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FilterStatus, SmartView, Task } from '../types/task';
import { CategoryOption, ThemeMode } from '../utils/taskHelpers';

export interface CommandPaletteProps {
  isOpen: boolean;
  tasks: Task[];
  categories: CategoryOption[];
  theme: ThemeMode;
  soundEnabled: boolean;
  onClose: () => void;
  onSelectSmartView: (view: SmartView) => void;
  onSelectFilter: (filter: FilterStatus) => void;
  onSelectCategory: (category: string | null) => void;
  onFocusNewTask: () => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onOpenFocusTimer: () => void;
  onOpenCategoryManager: () => void;
  onOpenImportModal: () => void;
  onEditTask: (task: Task) => void;
}

interface CommandItem {
  id: string;
  group: 'Actions' | 'Views' | 'Categories' | 'Tasks';
  label: string;
  subtitle?: string;
  icon: typeof Command;
  color?: string;
  run: () => void;
}

/**
 * Keyboard-first Command Palette (Cmd/Ctrl + K) for instant navigation across
 * views, categories, quick actions, and tasks.
 */
export function CommandPalette({
  isOpen,
  tasks,
  categories,
  theme,
  soundEnabled,
  onClose,
  onSelectSmartView,
  onSelectFilter,
  onSelectCategory,
  onFocusNewTask,
  onToggleTheme,
  onToggleSound,
  onOpenFocusTimer,
  onOpenCategoryManager,
  onOpenImportModal,
  onEditTask,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const allItems = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [
      {
        id: 'act-new',
        group: 'Actions',
        label: 'Create new task',
        subtitle: 'Focus quick-add title input (N)',
        icon: Plus,
        run: () => {
          onClose();
          window.setTimeout(onFocusNewTask, 30);
        },
      },
      {
        id: 'act-timer',
        group: 'Actions',
        label: 'Open Focus / Pomodoro Timer',
        subtitle: '25m focus & 5m break sprints (F)',
        icon: Timer,
        run: () => {
          onClose();
          onOpenFocusTimer();
        },
      },
      {
        id: 'act-cats',
        group: 'Actions',
        label: 'Manage Categories & Color Tags',
        subtitle: 'Add or customize task categories',
        icon: Tag,
        run: () => {
          onClose();
          onOpenCategoryManager();
        },
      },
      {
        id: 'act-import',
        group: 'Actions',
        label: 'Import JSON / CSV Backup',
        subtitle: 'Restore exported tasks into workspace',
        icon: FileUp,
        run: () => {
          onClose();
          onOpenImportModal();
        },
      },
      {
        id: 'act-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle workspace appearance (T)',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'act-sound',
        group: 'Actions',
        label: soundEnabled ? 'Mute Sound Effects' : 'Enable Sound Effects',
        subtitle: 'Toggle UI feedback audio (M)',
        icon: soundEnabled ? VolumeX : Volume2,
        run: () => {
          onToggleSound();
          onClose();
        },
      },
    ];

    const views: CommandItem[] = [
      {
        id: 'view-all',
        group: 'Views',
        label: 'Smart View: All Tasks',
        icon: CheckSquare,
        run: () => {
          onSelectSmartView(SmartView.All);
          onSelectFilter(FilterStatus.All);
          onSelectCategory(null);
          onClose();
        },
      },
      {
        id: 'view-today',
        group: 'Views',
        label: 'Smart View: Today',
        subtitle: 'Tasks due today',
        icon: Calendar,
        run: () => {
          onSelectSmartView(SmartView.Today);
          onClose();
        },
      },
      {
        id: 'view-upcoming',
        group: 'Views',
        label: 'Smart View: Upcoming (7 days)',
        icon: Sparkles,
        run: () => {
          onSelectSmartView(SmartView.Upcoming);
          onClose();
        },
      },
      {
        id: 'view-pinned',
        group: 'Views',
        label: 'Smart View: Pinned / Starred',
        icon: Star,
        run: () => {
          onSelectSmartView(SmartView.Pinned);
          onClose();
        },
      },
      {
        id: 'view-archived',
        group: 'Views',
        label: 'Smart View: Archived Tasks',
        icon: Archive,
        run: () => {
          onSelectSmartView(SmartView.Archived);
          onClose();
        },
      },
    ];

    const catItems: CommandItem[] = categories.map((cat) => ({
      id: `cat-${cat.name}`,
      group: 'Categories',
      label: `Filter by #${cat.name}`,
      icon: Tag,
      color: cat.color,
      run: () => {
        onSelectSmartView(SmartView.All);
        onSelectCategory(cat.name);
        onClose();
      },
    }));

    const taskItems: CommandItem[] = tasks.slice(0, 40).map((task) => ({
      id: `task-${task.id}`,
      group: 'Tasks',
      label: task.title,
      subtitle: `${task.category || 'Uncategorized'} · ${task.priority}${
        task.dueDate ? ` · Due ${task.dueDate}` : ''
      }${task.completed ? ' · Completed' : ''}`,
      icon: CheckSquare,
      run: () => {
        onClose();
        onEditTask(task);
      },
    }));

    return [...actions, ...views, ...catItems, ...taskItems];
  }, [
    tasks,
    categories,
    theme,
    soundEnabled,
    onClose,
    onSelectSmartView,
    onSelectFilter,
    onSelectCategory,
    onFocusNewTask,
    onToggleTheme,
    onToggleSound,
    onOpenFocusTimer,
    onOpenCategoryManager,
    onOpenImportModal,
    onEditTask,
  ]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return allItems.slice(0, 14);
    }
    return allItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.subtitle?.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length > 0
          ? (prev - 1 + filteredItems.length) % filteredItems.length
          : 0
      );
    } else if (e.key === 'Enter' && filteredItems[activeIndex]) {
      e.preventDefault();
      filteredItems[activeIndex].run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] dark:bg-slate-950/75"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <Search
                className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a command, smart view, #category, or task..."
                aria-label="Command search"
                className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                ESC
              </kbd>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {filteredItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching commands or tasks found.
                </p>
              ) : (
                <ul role="listbox" className="space-y-0.5">
                  {filteredItems.map((item, index) => {
                    const Icon = item.icon;
                    const isSelected = index === activeIndex;
                    return (
                      <li key={item.id} role="option" aria-selected={isSelected}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={item.run}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                            isSelected
                              ? 'bg-indigo-50 text-indigo-950 dark:bg-indigo-950/60 dark:text-white'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {item.color ? (
                              <span
                                className="h-3 w-3 shrink-0 rounded-full"
                                style={{ backgroundColor: item.color }}
                                aria-hidden="true"
                              />
                            ) : (
                              <Icon
                                className={`h-4 w-4 shrink-0 ${
                                  isSelected
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium">
                                {item.label}
                              </div>
                              {item.subtitle && (
                                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {item.group}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
              <span>Use ↑↓ to navigate, Enter to run</span>
              <span>Cmd/Ctrl + K</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
