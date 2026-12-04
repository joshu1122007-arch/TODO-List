import {
  CustomCategory,
  FilterStatus,
  Priority,
  RecurrenceRule,
  SmartView,
  SortDirection,
  SortOption,
  Task,
  TaskCategory,
} from '../types/task';

const STORAGE_KEY = 'taskflow_tasks_v1';
const THEME_STORAGE_KEY = 'taskflow_theme_v1';

export const DEFAULT_CATEGORY_COLORS: Record<string, string> = {
  [TaskCategory.Work]: '#4F46E5',
  [TaskCategory.Personal]: '#059669',
  [TaskCategory.Shopping]: '#D97706',
  [TaskCategory.Health]: '#E11D48',
  [TaskCategory.Finance]: '#0284C7',
  [TaskCategory.Other]: '#7C3AED',
  Uncategorized: '#64748B',
};

export interface CategoryOption {
  name: string;
  color: string;
  isCustom: boolean;
  id?: string;
}

/**
 * Merges built-in categories with user-defined custom categories.
 */
export function getMergedCategories(
  customCategories: CustomCategory[]
): CategoryOption[] {
  const builtIns: CategoryOption[] = Object.values(TaskCategory).map((name) => ({
    name,
    color: DEFAULT_CATEGORY_COLORS[name] ?? '#6366F1',
    isCustom: false,
  }));

  const seen = new Set(builtIns.map((c) => c.name.toLowerCase()));
  const customs: CategoryOption[] = [];

  for (const custom of customCategories) {
    const key = custom.name.trim().toLowerCase();
    if (!key) continue;
    if (seen.has(key)) {
      const idx = builtIns.findIndex((b) => b.name.toLowerCase() === key);
      if (idx >= 0) {
        builtIns[idx] = { ...builtIns[idx], color: custom.color };
      }
      continue;
    }
    seen.add(key);
    customs.push({
      id: custom.id,
      name: custom.name,
      color: custom.color,
      isCustom: true,
    });
  }

  return [...builtIns, ...customs];
}

/**
 * Formats a Date object as YYYY-MM-DD in local time.
 */
export function formatDateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's local date in YYYY-MM-DD format so due date comparisons
 * match the user's wall-clock calendar day without UTC timezone shifts.
 */
export function getTodayDateString(): string {
  return formatDateToISO(new Date());
}

/**
 * Returns a local YYYY-MM-DD date offset by `days` from today.
 */
export function getOffsetDateString(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return formatDateToISO(d);
}

/**
 * Computes the next due date for a recurring task when completed.
 */
export function getNextRecurrenceDate(
  baseDateStr: string,
  recurrence: RecurrenceRule
): string {
  if (recurrence === 'none') return baseDateStr;

  const todayStr = getTodayDateString();
  const anchorStr = baseDateStr && baseDateStr >= todayStr ? baseDateStr : todayStr;
  const parts = anchorStr.split('-').map(Number);
  const date =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();

  if (recurrence === 'daily') {
    date.setDate(date.getDate() + 1);
  } else if (recurrence === 'weekdays') {
    do {
      date.setDate(date.getDate() + 1);
    } while (date.getDay() === 0 || date.getDay() === 6);
  } else if (recurrence === 'weekly') {
    date.setDate(date.getDate() + 7);
  } else if (recurrence === 'monthly') {
    const targetDay = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + 1);
    const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(targetDay, daysInMonth));
  }

  return formatDateToISO(date);
}

/**
 * Resets checked checklist items (`- [x]`) back to unchecked (`- [ ]`)
 * when spawning the next occurrence of a recurring task.
 */
export function resetChecklistInNotes(notes?: string): string | undefined {
  if (!notes) return undefined;
  return notes.replace(/^(\s*-\s)\[[xX]\]/gm, '$1[ ]');
}

/**
 * Checks whether an incomplete task's due date is strictly before today.
 */
export function isTaskOverdue(task: Task): boolean {
  if (task.completed || task.archived || !task.dueDate) {
    return false;
  }
  return task.dueDate < getTodayDateString();
}

/**
 * Checks whether an incomplete task is due today.
 */
export function isTaskDueToday(task: Task): boolean {
  if (task.completed || task.archived || !task.dueDate) {
    return false;
  }
  return task.dueDate === getTodayDateString();
}

/**
 * Checks whether an incomplete task is due within the next N days (inclusive of today).
 */
export function isTaskUpcoming(task: Task, days = 7): boolean {
  if (task.completed || task.archived || !task.dueDate) {
    return false;
  }
  const today = getTodayDateString();
  const limit = getOffsetDateString(days);
  return task.dueDate >= today && task.dueDate <= limit;
}

/**
 * Extracts checklist completion stats from a task's notes.
 */
export function getChecklistStats(notes?: string): { total: number; done: number } {
  if (!notes) return { total: 0, done: 0 };
  const lines = notes.split('\n');
  return lines.reduce(
    (acc, line) => {
      if (/^\s*-\s\[ \]\s?/.test(line)) {
        acc.total += 1;
      } else if (/^\s*-\s\[[xX]\]\s?/.test(line)) {
        acc.total += 1;
        acc.done += 1;
      }
      return acc;
    },
    { total: 0, done: 0 }
  );
}

/**
 * Formats a YYYY-MM-DD date string into a readable local date (e.g., "Nov 24, 2026").
 */
export function formatDueDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return dateStr;
  }
  const [year, month, day] = parts;
  const localDate = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(localDate);
}

/**
 * Formats a createdAt epoch timestamp into a concise date + time string.
 */
export function formatCreatedTime(timestamp: number): string {
  const date = new Date(timestamp);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  [Priority.High]: 3,
  [Priority.Medium]: 2,
  [Priority.Low]: 1,
};

/**
 * Filters and sorts tasks according to active tab, smart view, category filter,
 * title/description search query, pinned state, and sort criteria.
 */
export function getVisibleTasks(
  tasks: Task[],
  filter: FilterStatus,
  searchQuery: string,
  sortBy: SortOption,
  sortDirection: SortDirection,
  smartView: SmartView = SmartView.All,
  selectedCategory: string | null = null
): Task[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = tasks.filter((task) => {
    const isArchived = Boolean(task.archived);

    // Archived view shows only archived tasks; all other views exclude archived tasks
    if (smartView === SmartView.Archived) {
      if (!isArchived) return false;
    } else if (isArchived) {
      return false;
    }

    if (smartView === SmartView.Today && !isTaskDueToday(task)) return false;
    if (smartView === SmartView.Upcoming && !isTaskUpcoming(task, 7)) return false;
    if (smartView === SmartView.Overdue && !isTaskOverdue(task)) return false;
    if (smartView === SmartView.Pinned && !task.pinned) return false;

    if (filter === FilterStatus.Active && task.completed) return false;
    if (filter === FilterStatus.Completed && !task.completed) return false;

    if (selectedCategory) {
      if (selectedCategory === 'Uncategorized') {
        if (task.category) return false;
      } else if (task.category !== selectedCategory) {
        return false;
      }
    }

    if (normalizedQuery) {
      const inTitle = task.title.toLowerCase().includes(normalizedQuery);
      const inDesc = task.description.toLowerCase().includes(normalizedQuery);
      const inCategory = task.category?.toLowerCase().includes(normalizedQuery);
      if (!inTitle && !inDesc && !inCategory) {
        return false;
      }
    }

    return true;
  });

  const multiplier = sortDirection === SortDirection.Asc ? 1 : -1;

  return [...filtered].sort((a, b) => {
    // Keep pinned tasks at the top unless using manual drag-and-drop sort
    if (sortBy !== SortOption.Manual) {
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
    }

    if (sortBy === SortOption.Manual) {
      const orderA = a.order ?? a.createdAt;
      const orderB = b.order ?? b.createdAt;
      return (orderA - orderB) * (sortDirection === SortDirection.Asc ? 1 : -1);
    }

    if (sortBy === SortOption.Priority) {
      const diff = (PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]) * multiplier;
      if (diff !== 0) return diff;
      return b.createdAt - a.createdAt;
    }

    if (sortBy === SortOption.DueDate) {
      if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      const cmp = a.dueDate.localeCompare(b.dueDate) * multiplier;
      if (cmp !== 0) return cmp;
      return b.createdAt - a.createdAt;
    }

    return (a.createdAt - b.createdAt) * multiplier;
  });
}

/**
 * Generates a unique task ID with crypto.randomUUID fallback.
 */
export function createTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Loads tasks safely from localStorage.
 */
export function loadTasksFromStorage(): Task[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Task =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.completed === 'boolean'
    );
  } catch {
    return [];
  }
}

/**
 * Clears legacy localStorage tasks after migrating to Firestore.
 */
export function clearTasksFromStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export type ThemeMode = 'light' | 'dark';

/**
 * Loads the persisted theme or falls back to system preference.
 */
export function loadInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Fallback to light mode
  }
  return 'light';
}

/**
 * Persists theme selection to localStorage.
 */
export function saveThemeToStorage(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
