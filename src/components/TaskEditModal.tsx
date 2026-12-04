import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Archive,
  CheckSquare,
  FileText,
  Save,
  Star,
  Timer,
  X,
} from 'lucide-react';
import {
  DESCRIPTION_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  Priority,
  RecurrenceRule,
  Task,
  TaskDraft,
  TITLE_MAX_LENGTH,
} from '../types/task';
import { CategoryOption } from '../utils/taskHelpers';

interface TaskEditModalProps {
  task: Task | null;
  categories: CategoryOption[];
  onSave: (id: string, updates: TaskDraft) => Promise<void> | void;
  onClose: () => void;
}

/**
 * Accessible modal for editing a task's metadata, recurrence, pin/archive state,
 * and long-form notes, checklists, or quick thoughts.
 */
export function TaskEditModal({
  task,
  categories,
  onSave,
  onClose,
}: TaskEditModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<Priority>(Priority.Medium);
  const [category, setCategory] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [pinned, setPinned] = useState(false);
  const [archived, setArchived] = useState(false);
  const [error, setError] = useState('');
  const [notesMode, setNotesMode] = useState<'write' | 'preview'>('write');

  const titleInputRef = useRef<HTMLInputElement>(null);
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!task) return;

    setTitle(task.title);
    setDescription(task.description);
    setNotes(task.notes ?? '');
    setPriority(task.priority);
    setCategory(task.category ?? '');
    setDueDate(task.dueDate);
    setRecurrence(task.recurrence ?? 'none');
    setPinned(Boolean(task.pinned));
    setArchived(Boolean(task.archived));
    setError('');
    setNotesMode('write');

    const focusTimer = window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 15);

    return () => window.clearTimeout(focusTimer);
  }, [task]);

  const categoryOptions = useMemo(() => {
    if (
      category &&
      !categories.some((c) => c.name.toLowerCase() === category.toLowerCase())
    ) {
      return [
        ...categories,
        { name: category, color: '#6366F1', isCustom: true },
      ];
    }
    return categories;
  }, [categories, category]);

  const handleInsertChecklistItem = () => {
    setNotesMode('write');
    const textarea = notesTextareaRef.current;

    if (!textarea) {
      setNotes((prev) => {
        const prefix = prev.length > 0 && !prev.endsWith('\n') ? '\n' : '';
        return `${prev}${prefix}- [ ] `.slice(0, NOTES_MAX_LENGTH);
      });
      return;
    }

    const start = textarea.selectionStart ?? notes.length;
    const end = textarea.selectionEnd ?? notes.length;
    const before = notes.slice(0, start);
    const after = notes.slice(end);
    const needsNewline = before.length > 0 && !before.endsWith('\n');
    const insertion = `${needsNewline ? '\n' : ''}- [ ] `;
    const nextNotes = `${before}${insertion}${after}`.slice(0, NOTES_MAX_LENGTH);

    setNotes(nextNotes);
    window.setTimeout(() => {
      textarea.focus();
      const cursorPos = Math.min(start + insertion.length, nextNotes.length);
      textarea.setSelectionRange(cursorPos, cursorPos);
    }, 0);
  };

  const handleTogglePreviewChecklistLine = (lineIndex: number) => {
    const lines = notes.split('\n');
    const line = lines[lineIndex];
    if (line === undefined) return;

    if (/^\s*-\s\[ \]\s?/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s)\[ \]/, '$1[x]');
    } else if (/^\s*-\s\[[xX]\]\s?/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*-\s)\[[xX]\]/, '$1[ ]');
    }
    setNotes(lines.join('\n'));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!task) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Task title cannot be empty.');
      titleInputRef.current?.focus();
      return;
    }

    if (trimmedTitle.length > TITLE_MAX_LENGTH) {
      setError(`Task title must be ${TITLE_MAX_LENGTH} characters or fewer.`);
      titleInputRef.current?.focus();
      return;
    }

    await onSave(task.id, {
      title: trimmedTitle,
      description: description.trim(),
      priority,
      category: category || undefined,
      notes: notes.trim() ? notes.slice(0, NOTES_MAX_LENGTH) : undefined,
      dueDate,
      recurrence,
      pinned,
      archived,
    });
    onClose();
  };

  const noteLines = notes.split('\n');

  return (
    <AnimatePresence>
      {task && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-task-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] dark:bg-slate-950/75"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Modal panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="edit-task-modal-title"
                    className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Edit Task
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Update details, recurrence, or long-form notes and checklists.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close edit task modal"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
              {/* Quick toggles: Pin, Archive, Focus logged */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPinned((prev) => !prev)}
                  aria-pressed={pinned}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                    pinned
                      ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${pinned ? 'fill-amber-500 text-amber-500' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{pinned ? 'Pinned' : 'Pin task'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setArchived((prev) => !prev)}
                  aria-pressed={archived}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                    archived
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300'
                  }`}
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{archived ? 'Archived' : 'Archive'}</span>
                </button>

                {(task.focusMinutes ?? 0) > 0 && (
                  <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                    <Timer className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span>{task.focusMinutes}m focus logged</span>
                  </span>
                )}
              </div>

              {/* Title */}
              <div>
                <label
                  htmlFor="modal-edit-title"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Title <span className="text-red-600 dark:text-red-400">*</span>
                </label>
                <input
                  ref={titleInputRef}
                  id="modal-edit-title"
                  type="text"
                  maxLength={TITLE_MAX_LENGTH}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error && e.target.value.trim()) setError('');
                  }}
                  aria-required="true"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'modal-edit-title-error' : undefined}
                  className={`min-h-[40px] w-full rounded-lg border px-3 py-2 text-sm text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                    error
                      ? 'border-red-400 bg-red-50/40 focus-visible:ring-red-500 dark:border-red-700'
                      : 'border-slate-200 bg-slate-50/60 focus-visible:border-indigo-500 focus-visible:ring-indigo-500 dark:border-slate-700'
                  }`}
                />
                {error && (
                  <p
                    id="modal-edit-title-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
              </div>

              {/* Short Description */}
              <div>
                <label
                  htmlFor="modal-edit-description"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Summary{' '}
                  <span className="font-normal text-slate-400 dark:text-slate-500">
                    (optional)
                  </span>
                </label>
                <input
                  id="modal-edit-description"
                  type="text"
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief 1-line summary..."
                  className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </div>

              {/* Category, Priority, Due date, Repeat */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label
                    htmlFor="modal-edit-category"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Category
                  </label>
                  <select
                    id="modal-edit-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="">None</option>
                    {categoryOptions.map((cat) => (
                      <option key={cat.name} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="modal-edit-priority"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Priority
                  </label>
                  <select
                    id="modal-edit-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value={Priority.Low}>Low</option>
                    <option value={Priority.Medium}>Medium</option>
                    <option value={Priority.High}>High</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="modal-edit-due-date"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Due date
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="modal-edit-due-date"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-sm text-slate-900 tabular-nums transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    {dueDate && (
                      <button
                        type="button"
                        onClick={() => setDueDate('')}
                        aria-label="Clear due date"
                        title="Clear due date"
                        className="inline-flex min-h-[40px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="modal-edit-recurrence"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Repeat
                  </label>
                  <select
                    id="modal-edit-recurrence"
                    value={recurrence}
                    onChange={(e) =>
                      setRecurrence(e.target.value as RecurrenceRule)
                    }
                    className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="none">No repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekdays">Weekdays</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              {/* Long-form Notes & Checklists */}
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="modal-edit-notes"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Notes &amp; Checklists{' '}
                    <span className="font-normal text-slate-400 dark:text-slate-500">
                      (optional)
                    </span>
                  </label>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleInsertChecklistItem}
                      className="liquid-btn inline-flex min-h-[30px] items-center gap-1 px-3 py-1 text-[11px] font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
                    >
                      <CheckSquare className="h-3 w-3 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                      <span>Add checklist item</span>
                    </button>

                    <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setNotesMode('write')}
                        className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                          notesMode === 'write'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        Write
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesMode('preview')}
                        className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                          notesMode === 'preview'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        Preview
                      </button>
                    </div>
                  </div>
                </div>

                {notesMode === 'write' ? (
                  <textarea
                    ref={notesTextareaRef}
                    id="modal-edit-notes"
                    rows={5}
                    maxLength={NOTES_MAX_LENGTH}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      'Write long-form notes, quick thoughts, or checklists:\n- [ ] First sub-task\n- [ ] Second sub-task'
                    }
                    className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                  />
                ) : (
                  <div className="min-h-[136px] rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-sm leading-relaxed dark:border-slate-700 dark:bg-slate-950">
                    {notes.trim().length === 0 ? (
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        No notes yet. Switch to Write or click &ldquo;Add checklist item&rdquo;.
                      </p>
                    ) : (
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
                                className="flex cursor-pointer items-start gap-2 rounded py-0.5 text-slate-800 dark:text-slate-200"
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() =>
                                    handleTogglePreviewChecklistLine(index)
                                  }
                                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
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
                              className="min-h-[1.25rem] whitespace-pre-wrap text-slate-700 dark:text-slate-300"
                            >
                              {line}
                            </p>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                  <span>Tip: Use &ldquo;- [ ] item&rdquo; for interactive checklists</span>
                  <span>
                    {notes.length} / {NOTES_MAX_LENGTH}
                  </span>
                </div>
              </div>

              {/* Modal footer */}
              <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="liquid-btn inline-flex min-h-[40px] items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  className="liquid-btn-primary inline-flex min-h-[40px] items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 dark:focus-visible:ring-offset-slate-900"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
