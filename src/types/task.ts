/**
 * Core domain types and validation constraints for the Taskflow To-Do application.
 * Limits are synchronized with firebase-blueprint.json and firestore.rules.
 */

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 1000;
export const NOTES_MAX_LENGTH = 5000;
export const CATEGORY_MAX_LENGTH = 40;
export const DUE_DATE_PATTERN = /^(|\d{4}-\d{2}-\d{2})$/;
export const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export enum Priority {
  Low = 'Low',
  Medium = 'Medium',
  High = 'High',
}

export enum FilterStatus {
  All = 'all',
  Active = 'active',
  Completed = 'completed',
}

export enum SmartView {
  All = 'all',
  Today = 'today',
  Upcoming = 'upcoming',
  Overdue = 'overdue',
  Pinned = 'pinned',
  Archived = 'archived',
}

export enum SortOption {
  CreatedAt = 'createdAt',
  DueDate = 'dueDate',
  Priority = 'priority',
  Manual = 'manual',
}

export enum SortDirection {
  Asc = 'asc',
  Desc = 'desc',
}

export enum TaskCategory {
  Work = 'Work',
  Personal = 'Personal',
  Shopping = 'Shopping',
  Health = 'Health',
  Finance = 'Finance',
  Other = 'Other',
}

export type RecurrenceRule = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface CustomCategory {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  /** Built-in or custom category label for organizing tasks */
  category?: string;
  /** Optional long-form notes, checklists, or quick thoughts */
  notes?: string;
  /** Optional ISO local date string in YYYY-MM-DD format */
  dueDate: string;
  /** Optional repeat cadence when task is completed */
  recurrence?: RecurrenceRule;
  /** Pinned tasks stay surfaced at the top of active lists */
  pinned?: boolean;
  /** Archived tasks are hidden from main views and accessible in Archived view */
  archived?: boolean;
  /** Manual sort order timestamp/index */
  order?: number;
  /** Total Pomodoro/focus minutes logged on this task */
  focusMinutes?: number;
  completed: boolean;
  /** Epoch timestamp (ms) when the task was marked completed */
  completedAt?: number;
  /** Epoch timestamp (ms) when the task was created */
  createdAt: number;
}

export interface TaskDraft {
  title: string;
  description: string;
  priority: Priority;
  category?: string;
  notes?: string;
  dueDate: string;
  recurrence?: RecurrenceRule;
  pinned?: boolean;
  archived?: boolean;
  order?: number;
  focusMinutes?: number;
}
