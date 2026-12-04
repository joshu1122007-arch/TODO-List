import { FormEvent, RefObject, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Flag,
  Plus,
  Repeat,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  DESCRIPTION_MAX_LENGTH,
  Priority,
  RecurrenceRule,
  TaskDraft,
  TITLE_MAX_LENGTH,
} from '../types/task';
import { parseQuickTaskInput } from '../utils/nlpParser';
import { CategoryOption } from '../utils/taskHelpers';

interface TaskFormProps {
  onAddTask: (draft: TaskDraft) => Promise<void> | void;
  titleInputRef?: RefObject<HTMLInputElement | null>;
  categories: CategoryOption[];
  onManageCategories: () => void;
}

/**
 * Form card for creating a new task with natural-language quick-add parsing,
 * custom categories, priority, due date, and optional recurrence cadence.
 */
export function TaskForm({
  onAddTask,
  titleInputRef: externalTitleRef,
  categories,
  onManageCategories,
}: TaskFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>(Priority.Medium);
  const [priorityTouched, setPriorityTouched] = useState(false);
  const [category, setCategory] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [error, setError] = useState('');

  const internalTitleRef = useRef<HTMLInputElement>(null);
  const titleInputRef = externalTitleRef ?? internalTitleRef;

  const categoryNames = useMemo(
    () => categories.map((c) => c.name),
    [categories]
  );

  const parsedQuickAdd = useMemo(
    () => parseQuickTaskInput(title, categoryNames),
    [title, categoryNames]
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please enter a task title before adding.');
      titleInputRef.current?.focus();
      return;
    }

    const finalTitle =
      parsedQuickAdd.tokens.length > 0
        ? parsedQuickAdd.cleanedTitle
        : trimmedTitle;

    if (finalTitle.length > TITLE_MAX_LENGTH) {
      setError(`Task title must be ${TITLE_MAX_LENGTH} characters or fewer.`);
      titleInputRef.current?.focus();
      return;
    }

    const resolvedPriority = priorityTouched
      ? priority
      : parsedQuickAdd.priority ?? priority;
    const resolvedCategory = category || parsedQuickAdd.category || undefined;
    const resolvedDueDate = dueDate || parsedQuickAdd.dueDate || '';
    const resolvedRecurrence =
      recurrence !== 'none'
        ? recurrence
        : parsedQuickAdd.recurrence ?? 'none';

    void onAddTask({
      title: finalTitle,
      description: description.trim(),
      priority: resolvedPriority,
      category: resolvedCategory,
      dueDate: resolvedDueDate,
      recurrence: resolvedRecurrence === 'none' ? undefined : resolvedRecurrence,
    });

    // Reset form fields and return focus for fast sequential entry
    setTitle('');
    setDescription('');
    setPriority(Priority.Medium);
    setPriorityTouched(false);
    setCategory('');
    setDueDate('');
    setRecurrence('none');
    setError('');
    titleInputRef.current?.focus();
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (error && value.trim().length > 0) {
      setError('');
    }
  };

  return (
    <section
      aria-label="Create a new task"
      className="rounded-xl border border-slate-200/85 bg-white/85 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.03)] backdrop-blur-md sm:p-6 dark:border-slate-800/80 dark:bg-slate-900/80 dark:shadow-none"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Primary row: Task title input + Add Task submit button */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="new-task-title"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Task title{' '}
              <span className="text-red-600 dark:text-red-400" aria-hidden="true">
                *
              </span>
            </label>
            <span className="hidden items-center gap-1 text-[11px] text-slate-400 sm:inline-flex dark:text-slate-500">
              <span>Quick-add:</span>
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                tomorrow #Work !high @weekly
              </code>
              <span className="mx-1">·</span>
              <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                N
              </kbd>
            </span>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
            <input
              ref={titleInputRef}
              id="new-task-title"
              type="text"
              maxLength={TITLE_MAX_LENGTH}
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g., Finalize Q4 roadmap tomorrow #Work !high"
              aria-required="true"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'new-task-title-error' : undefined}
              className={`min-h-[44px] flex-1 rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                error
                  ? 'border-red-400 bg-red-50/40 focus-visible:ring-red-500 dark:border-red-700 dark:bg-red-950/20'
                  : 'border-slate-200 bg-slate-50/50 focus-visible:border-indigo-500 focus-visible:ring-indigo-500 dark:border-slate-700 dark:focus-visible:border-indigo-400'
              }`}
            />
            <button
              type="submit"
              className="liquid-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 dark:focus-visible:ring-offset-slate-900"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Task</span>
            </button>
          </div>

          {/* Live natural-language token preview */}
          {parsedQuickAdd.tokens.length > 0 && (
            <div
              aria-live="polite"
              className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]"
            >
              <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Detected:</span>
              </span>
              {parsedQuickAdd.tokens.map((tok, i) => (
                <span
                  key={`${tok.kind}-${tok.label}-${i}`}
                  className="inline-flex items-center gap-1 rounded-md border border-indigo-200/80 bg-indigo-50/80 px-2 py-0.5 font-medium text-indigo-700 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  {tok.kind === 'date' && <Calendar className="h-3 w-3" aria-hidden="true" />}
                  {tok.kind === 'category' && <Tag className="h-3 w-3" aria-hidden="true" />}
                  {tok.kind === 'priority' && <Flag className="h-3 w-3" aria-hidden="true" />}
                  {tok.kind === 'recurrence' && <Repeat className="h-3 w-3" aria-hidden="true" />}
                  <span>{tok.label}</span>
                </span>
              ))}
            </div>
          )}

          {error && (
            <p
              id="new-task-title-error"
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>

        {/* Secondary metadata row: Description, Category, Priority, Due Date, Repeat */}
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-4">
            <label
              htmlFor="new-task-description"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Description{' '}
              <span className="font-normal text-slate-400 dark:text-slate-500">
                (optional)
              </span>
            </label>
            <input
              id="new-task-description"
              type="text"
              maxLength={DESCRIPTION_MAX_LENGTH}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context or sub-steps..."
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="lg:col-span-2">
            <div className="mb-1.5 flex items-center justify-between gap-1">
              <label
                htmlFor="new-task-category"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Category
              </label>
              <button
                type="button"
                onClick={onManageCategories}
                className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Manage
              </button>
            </div>
            <select
              id="new-task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            >
              <option value="">None</option>
              {categories.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="new-task-priority"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Priority
            </label>
            <select
              id="new-task-priority"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value as Priority);
                setPriorityTouched(true);
              }}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            >
              <option value={Priority.Low}>Low</option>
              <option value={Priority.Medium}>Medium</option>
              <option value={Priority.High}>High</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="new-task-due-date"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Due date
            </label>
            <input
              id="new-task-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 tabular-nums transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="new-task-recurrence"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Repeat
            </label>
            <select
              id="new-task-recurrence"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
            >
              <option value="none">No repeat</option>
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
        </div>
      </form>
    </section>
  );
}
