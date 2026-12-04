import { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Flag,
  GripVertical,
  Pencil,
  Repeat,
  Star,
  Timer,
  Trash2,
} from 'lucide-react';
import { Priority, RecurrenceRule, Task, TaskDraft } from '../types/task';
import {
  formatCreatedTime,
  formatDueDate,
  getChecklistStats,
  isTaskDueToday,
  isTaskOverdue,
} from '../utils/taskHelpers';

interface TaskItemProps {
  task: Task;
  categoryColor?: string;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  isFocusedTask?: boolean;
  isDragEnabled?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onToggleComplete: (id: string) => void;
  onTogglePin: (task: Task) => void;
  onToggleArchive: (task: Task) => void;
  onStartFocus: (task: Task) => void;
  onUpdateTask: (id: string, updates: TaskDraft) => Promise<void> | void;
  onRequestEdit: (task: Task) => void;
  onRequestDelete: (task: Task) => void;
  onDragStartTask?: (taskId: string) => void;
  onDragOverTask?: (taskId: string) => void;
  onDropOnTask?: (targetTaskId: string) => void;
  onMoveStep?: (taskId: string, direction: 'up' | 'down') => void;
}

const PRIORITY_STYLES: Record<
  Priority,
  { label: string; containerClass: string; iconClass: string }
> = {
  [Priority.High]: {
    label: 'High',
    containerClass:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300',
    iconClass: 'text-red-600 dark:text-red-400',
  },
  [Priority.Medium]: {
    label: 'Medium',
    containerClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300',
    iconClass: 'text-amber-600 dark:text-amber-400',
  },
  [Priority.Low]: {
    label: 'Low',
    containerClass:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    iconClass: 'text-slate-500 dark:text-slate-400',
  },
};

const RECURRENCE_LABELS: Record<Exclude<RecurrenceRule, 'none'>, string> = {
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

/**
 * Renders a single task card with completion checkbox, batch-select checkbox,
 * drag-and-drop handle, pin/focus/archive/edit/delete controls, inline checklist
 * progress bar, recurrence & category tags, and expandable interactive notes.
 */
export function TaskItem({
  task,
  categoryColor,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
  isFocusedTask = false,
  isDragEnabled = false,
  isFirst = false,
  isLast = false,
  onToggleComplete,
  onTogglePin,
  onToggleArchive,
  onStartFocus,
  onUpdateTask,
  onRequestEdit,
  onRequestDelete,
  onDragStartTask,
  onDragOverTask,
  onDropOnTask,
  onMoveStep,
}: TaskItemProps) {
  const [isNotesExpanded, setIsNotesExpanded] = useState(false);

  const overdue = isTaskOverdue(task);
  const dueToday = isTaskDueToday(task);
  const priorityStyle = PRIORITY_STYLES[task.priority];

  const noteLines = task.notes ? task.notes.split('\n') : [];
  const checklistStats = getChecklistStats(task.notes);
  const checklistPct =
    checklistStats.total > 0
      ? Math.round((checklistStats.done / checklistStats.total) * 100)
      : 0;

  const handleToggleChecklistLine = (lineIndex: number) => {
    if (!task.notes) return;
    const lines = task.notes.split('\n');
    const line = lines[lineIndex];
    if (line === undefined) return;

    if (/^\s*-\s\[ \]\s?/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s)\[ \]/, '$1[x]');
    } else if (/^\s*-\s\[[xX]\]\s?/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s)\[[xX]\]/, '$1[ ]');
    } else {
      return;
    }

    void onUpdateTask(task.id, {
      title: task.title,
      description: task.description,
      priority: task.priority,
      category: task.category,
      notes: lines.join('\n'),
      dueDate: task.dueDate,
      recurrence: task.recurrence,
      pinned: task.pinned,
      archived: task.archived,
    });
  };

  const cardSurfaceClass = isSelected
    ? 'border-indigo-400 bg-indigo-50/75 dark:border-indigo-600 dark:bg-indigo-950/45'
    : overdue
      ? 'border-red-300/90 bg-red-50/80 dark:border-red-900/80 dark:bg-red-950/55'
      : task.pinned && !task.completed
        ? 'border-amber-200/90 bg-white/90 dark:border-amber-800/70 dark:bg-slate-900/85'
        : task.completed
          ? 'border-slate-200/75 bg-slate-50/75 dark:border-slate-800/75 dark:bg-slate-900/60'
          : 'border-slate-200/85 bg-white/85 dark:border-slate-800/80 dark:bg-slate-900/80';

  const recurrenceBadge =
    task.recurrence && task.recurrence !== 'none'
      ? RECURRENCE_LABELS[task.recurrence]
      : null;

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      draggable={isDragEnabled}
      onDragStart={() => onDragStartTask?.(task.id)}
      onDragOver={(e) => {
        if (!isDragEnabled) return;
        e.preventDefault();
        onDragOverTask?.(task.id);
      }}
      onDrop={(e) => {
        if (!isDragEnabled) return;
        e.preventDefault();
        onDropOnTask?.(task.id);
      }}
      className={`rounded-xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-md transition-colors sm:px-5 sm:py-4 dark:shadow-none ${cardSurfaceClass}`}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        {/* Manual reorder controls (visible when SortOption.Manual is active) */}
        {isDragEnabled && (
          <div className="-ml-1 flex flex-col items-center gap-0.5 pt-0.5 text-slate-400 dark:text-slate-500">
            <span
              title="Drag to reorder"
              className="cursor-grab rounded p-0.5 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <GripVertical className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={isFirst}
                onClick={() => onMoveStep?.(task.id, 'up')}
                aria-label={`Move "${task.title}" up`}
                className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <ArrowUp className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={isLast}
                onClick={() => onMoveStep?.(task.id, 'down')}
                aria-label={`Move "${task.title}" down`}
                className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <ArrowDown className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Batch selection checkbox (when selectionMode is enabled) */}
        {selectionMode && (
          <label className="-ml-1 -mt-1 flex min-h-[40px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggleSelect?.(task.id)}
              aria-label={`Select "${task.title}" for batch action`}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
            />
          </label>
        )}

        {/* Accessible completion checkbox with 40x40 touch target */}
        <button
          type="button"
          role="checkbox"
          aria-checked={task.completed}
          aria-label={
            task.completed
              ? `Mark "${task.title}" as incomplete`
              : `Mark "${task.title}" as completed`
          }
          onClick={() => onToggleComplete(task.id)}
          className="group -ml-1.5 -mt-1 flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-150 ${
              task.completed
                ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                : overdue
                  ? 'border-red-400 bg-white group-hover:border-red-600 dark:border-red-700 dark:bg-slate-950'
                  : 'border-slate-300 bg-white group-hover:border-indigo-500 dark:border-slate-600 dark:bg-slate-950 dark:group-hover:border-indigo-400'
            }`}
          >
            {task.completed && (
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.14 }}
                className="flex items-center justify-center"
              >
                <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
              </motion.span>
            )}
          </span>
        </button>

        {/* Main task details */}
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h3
                className={`text-[15px] font-medium leading-snug break-words transition-colors ${
                  task.completed
                    ? 'text-slate-400 line-through dark:text-slate-500'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {task.title}
              </h3>

              {/* Priority badge */}
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  task.completed ? 'opacity-65' : ''
                } ${priorityStyle.containerClass}`}
              >
                <Flag
                  className={`h-3 w-3 ${priorityStyle.iconClass}`}
                  aria-hidden="true"
                />
                <span>{priorityStyle.label}</span>
              </span>

              {/* Recurrence badge */}
              {recurrenceBadge && (
                <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200/80 bg-indigo-50/70 px-2 py-0.5 text-[11px] font-medium text-indigo-700 whitespace-nowrap shrink-0 dark:border-indigo-900/70 dark:bg-indigo-950/50 dark:text-indigo-300">
                  <Repeat className="h-3 w-3" aria-hidden="true" />
                  <span>{recurrenceBadge}</span>
                </span>
              )}

              {/* Focus minutes badge */}
              {(task.focusMinutes ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100/80 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Timer className="h-3 w-3 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>{task.focusMinutes}m</span>
                </span>
              )}
            </div>
          </div>

          {task.description && (
            <p
              className={`mt-1.5 text-sm leading-relaxed break-words ${
                task.completed
                  ? 'text-slate-400 line-through dark:text-slate-500'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {task.description}
            </p>
          )}

          {/* Inline Checklist Progress Bar directly on task card */}
          {checklistStats.total > 0 && (
            <div className="mt-2.5 flex max-w-xs items-center gap-2.5">
              <div
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                role="progressbar"
                aria-valuenow={checklistPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Subtask checklist progress"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    checklistPct === 100
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : 'bg-indigo-600 dark:bg-indigo-500'
                  }`}
                  style={{ width: `${checklistPct}%` }}
                />
              </div>
              <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {checklistStats.done}/{checklistStats.total} steps
              </span>
            </div>
          )}

          {/* Metadata row: Category, Due date, Created time, Notes toggle */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
            {task.category && (
              <>
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    task.completed
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: categoryColor ?? '#6366F1' }}
                    aria-hidden="true"
                  />
                  <span>{task.category}</span>
                </span>
                <span
                  className="text-slate-300 dark:text-slate-700"
                  aria-hidden="true"
                >
                  ·
                </span>
              </>
            )}

            {task.dueDate && (
              <>
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    overdue
                      ? 'font-semibold text-red-700 dark:text-red-400'
                      : dueToday
                        ? 'font-medium text-amber-700 dark:text-amber-400'
                        : task.completed
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {overdue ? (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {overdue
                      ? `Overdue · Due ${formatDueDate(task.dueDate)}`
                      : dueToday
                        ? `Due today · ${formatDueDate(task.dueDate)}`
                        : `Due ${formatDueDate(task.dueDate)}`}
                  </span>
                </span>

                <span
                  className="text-slate-300 dark:text-slate-700"
                  aria-hidden="true"
                >
                  ·
                </span>
              </>
            )}

            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-500">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Created {formatCreatedTime(task.createdAt)}</span>
            </span>

            {task.notes && (
              <>
                <span
                  className="text-slate-300 dark:text-slate-700"
                  aria-hidden="true"
                >
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => setIsNotesExpanded((prev) => !prev)}
                  aria-expanded={isNotesExpanded}
                  className="liquid-btn inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Notes
                    {checklistStats.total > 0
                      ? ` (${checklistStats.done}/${checklistStats.total})`
                      : ''}
                  </span>
                  {isNotesExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </>
            )}
          </div>

          {/* Expandable long-form notes & interactive checklists */}
          {task.notes && isNotesExpanded && (
            <div className="mt-3 border-t border-slate-100 pt-3 text-sm leading-relaxed dark:border-slate-800">
              <div className="space-y-1.5">
                {noteLines.map((line, index) => {
                  const uncheckedMatch = line.match(/^\s*-\s\[ \]\s?(.*)$/);
                  const checkedMatch = line.match(/^\s*-\s\[[xX]\]\s?(.*)$/);

                  if (uncheckedMatch || checkedMatch) {
                    const isChecked = Boolean(checkedMatch);
                    const labelText = (
                      checkedMatch?.[1] ??
                      uncheckedMatch?.[1] ??
                      ''
                    ).trim();

                    return (
                      <label
                        key={`${index}-${line}`}
                        className="flex cursor-pointer items-start gap-2 rounded py-0.5 text-slate-700 dark:text-slate-300"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleChecklistLine(index)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-950"
                        />
                        <span
                          className={
                            isChecked
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : ''
                          }
                        >
                          {labelText || 'Checklist item'}
                        </span>
                      </label>
                    );
                  }

                  return (
                    <p
                      key={`${index}-${line}`}
                      className="min-h-[1.25rem] whitespace-pre-wrap break-words text-slate-600 dark:text-slate-400"
                    >
                      {line}
                    </p>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Action buttons: Pin, Focus, Archive, Edit, Delete */}
        <div className="-mr-1 -mt-1 flex shrink-0 flex-wrap items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => onTogglePin(task)}
            aria-pressed={Boolean(task.pinned)}
            aria-label={task.pinned ? `Unpin "${task.title}"` : `Pin "${task.title}"`}
            title={task.pinned ? 'Unpin task' : 'Pin task to top'}
            className={`liquid-btn inline-flex min-h-[38px] min-w-[38px] items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              task.pinned
                ? 'text-amber-500 dark:text-amber-400'
                : 'text-slate-500 hover:text-amber-500 dark:text-slate-400 dark:hover:text-amber-400'
            }`}
          >
            <Star
              className={`h-4 w-4 ${task.pinned ? 'fill-amber-500 dark:fill-amber-400' : ''}`}
              aria-hidden="true"
            />
          </button>

          {!task.archived && (
            <button
              type="button"
              onClick={() => onStartFocus(task)}
              aria-label={`Start focus timer for "${task.title}"`}
              title="Start 25m focus sprint"
              className={`liquid-btn inline-flex min-h-[38px] min-w-[38px] items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isFocusedTask
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400'
              }`}
            >
              <Timer className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {(task.completed || task.archived) && (
            <button
              type="button"
              onClick={() => onToggleArchive(task)}
              aria-label={
                task.archived
                  ? `Restore "${task.title}" from archive`
                  : `Archive "${task.title}"`
              }
              title={task.archived ? 'Restore from archive' : 'Archive task'}
              className="liquid-btn inline-flex min-h-[38px] min-w-[38px] items-center justify-center text-slate-500 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:text-indigo-400"
            >
              {task.archived ? (
                <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Archive className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onRequestEdit(task)}
            aria-label={`Edit task "${task.title}"`}
            title="Edit task & notes"
            className="liquid-btn inline-flex min-h-[38px] min-w-[38px] items-center justify-center text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-300 dark:hover:text-white"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onRequestDelete(task)}
            aria-label={`Delete task "${task.title}"`}
            title="Delete task"
            className="liquid-btn-danger inline-flex min-h-[38px] min-w-[38px] items-center justify-center text-slate-600 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-slate-300 dark:hover:text-red-400"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </motion.li>
  );
}
