import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Archive, CheckSquare, SearchX } from 'lucide-react';
import { FilterStatus, SmartView, Task, TaskDraft } from '../types/task';
import { TaskItem } from './TaskItem';

interface TaskListProps {
  tasks: Task[];
  totalTaskCount: number;
  filter: FilterStatus;
  smartView: SmartView;
  selectedCategory: string | null;
  searchQuery: string;
  categoryColors: Record<string, string>;
  selectionMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  focusedTaskId: string | null;
  isDragEnabled: boolean;
  onToggleComplete: (id: string) => void;
  onTogglePin: (task: Task) => void;
  onToggleArchive: (task: Task) => void;
  onStartFocus: (task: Task) => void;
  onUpdateTask: (id: string, updates: TaskDraft) => Promise<void> | void;
  onRequestEdit: (task: Task) => void;
  onRequestDelete: (task: Task) => void;
  onReorderTask: (sourceId: string, targetId: string) => void;
  onMoveTaskStep: (taskId: string, direction: 'up' | 'down') => void;
  onResetFilters: () => void;
}

/**
 * Displays the filtered & sorted list of tasks with drag-and-drop support
 * and tailored empty states.
 */
export function TaskList({
  tasks,
  totalTaskCount,
  filter,
  smartView,
  selectedCategory,
  searchQuery,
  categoryColors,
  selectionMode,
  selectedIds,
  onToggleSelect,
  focusedTaskId,
  isDragEnabled,
  onToggleComplete,
  onTogglePin,
  onToggleArchive,
  onStartFocus,
  onUpdateTask,
  onRequestEdit,
  onRequestDelete,
  onReorderTask,
  onMoveTaskStep,
  onResetFilters,
}: TaskListProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  if (tasks.length === 0) {
    const isArchivedView = smartView === SmartView.Archived;
    const hasActiveFilters =
      totalTaskCount > 0 &&
      (filter !== FilterStatus.All ||
        smartView !== SmartView.All ||
        selectedCategory !== null ||
        searchQuery.trim() !== '');

    return (
      <section
        aria-label="Task list empty state"
        className="rounded-xl border border-dashed border-slate-300/90 bg-white/80 px-6 py-12 text-center backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/70"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {isArchivedView ? (
            <Archive className="h-6 w-6" aria-hidden="true" />
          ) : hasActiveFilters ? (
            <SearchX className="h-6 w-6" aria-hidden="true" />
          ) : (
            <CheckSquare className="h-6 w-6" aria-hidden="true" />
          )}
        </div>

        <h2 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          {isArchivedView
            ? 'No archived tasks'
            : hasActiveFilters
              ? 'No matching tasks found'
              : 'No tasks yet'}
        </h2>

        <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {isArchivedView
            ? 'Completed tasks you archive will appear here cleanly out of your active workspace.'
            : hasActiveFilters
              ? 'Try clearing your smart view, category filter, or search query to see your tasks.'
              : 'Add your first task above with a title, natural-language date/tag, priority, or repeat cadence.'}
        </p>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="liquid-btn mt-5 inline-flex min-h-[40px] items-center justify-center px-5 py-2 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
          >
            Reset filters
          </button>
        )}
      </section>
    );
  }

  return (
    <section aria-label="Tasks">
      <ul className="space-y-2.5">
        <AnimatePresence initial={false} mode="popLayout">
          {tasks.map((task, idx) => (
            <TaskItem
              key={task.id}
              task={task}
              categoryColor={
                task.category ? categoryColors[task.category] : undefined
              }
              selectionMode={selectionMode}
              isSelected={selectedIds.has(task.id)}
              onToggleSelect={onToggleSelect}
              isFocusedTask={focusedTaskId === task.id}
              isDragEnabled={isDragEnabled}
              isFirst={idx === 0}
              isLast={idx === tasks.length - 1}
              onToggleComplete={onToggleComplete}
              onTogglePin={onTogglePin}
              onToggleArchive={onToggleArchive}
              onStartFocus={onStartFocus}
              onUpdateTask={onUpdateTask}
              onRequestEdit={onRequestEdit}
              onRequestDelete={onRequestDelete}
              onDragStartTask={(id) => setDraggedTaskId(id)}
              onDragOverTask={() => {}}
              onDropOnTask={(targetId) => {
                if (draggedTaskId && draggedTaskId !== targetId) {
                  onReorderTask(draggedTaskId, targetId);
                }
                setDraggedTaskId(null);
              }}
              onMoveStep={onMoveTaskStep}
            />
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
