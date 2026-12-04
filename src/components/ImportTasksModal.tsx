import { ChangeEvent, DragEvent, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Upload,
  X,
} from 'lucide-react';
import { Task } from '../types/task';
import {
  ImportParseResult,
  ParsedImportTask,
  parseImportedTasksFile,
} from '../utils/importTasks';

interface ImportTasksModalProps {
  isOpen: boolean;
  existingTasks: Task[];
  onImport: (tasks: ParsedImportTask[]) => Promise<number>;
  onClose: () => void;
}

/**
 * Accessible modal for restoring tasks from a JSON or CSV backup file
 * with drag-and-drop upload, duplicate detection, and preview summary.
 */
export function ImportTasksModal({
  isOpen,
  existingTasks,
  onImport,
  onClose,
}: ImportTasksModalProps) {
  const [parseResult, setParseResult] = useState<ImportParseResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingSignatures = useMemo(() => {
    const set = new Set<string>();
    for (const task of existingTasks) {
      set.add(`${task.title.trim().toLowerCase()}::${task.dueDate}`);
    }
    return set;
  }, [existingTasks]);

  const { tasksToImport, duplicateCount } = useMemo(() => {
    if (!parseResult) return { tasksToImport: [], duplicateCount: 0 };
    let dupes = 0;
    const filtered: ParsedImportTask[] = [];
    for (const item of parseResult.tasks) {
      const sig = `${item.title.trim().toLowerCase()}::${item.dueDate}`;
      if (existingSignatures.has(sig)) {
        dupes += 1;
        if (skipDuplicates) continue;
      }
      filtered.push(item);
    }
    return { tasksToImport: filtered, duplicateCount: dupes };
  }, [parseResult, existingSignatures, skipDuplicates]);

  const resetState = () => {
    setParseResult(null);
    setFileName('');
    setError('');
    setIsImporting(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    setError('');
    try {
      const text = await file.text();
      const result = parseImportedTasksFile(file.name, text);
      if (result.tasks.length === 0) {
        setError('No valid tasks were found in that file.');
        setParseResult(null);
        return;
      }
      setFileName(file.name);
      setParseResult(result);
    } catch (err) {
      setParseResult(null);
      setError(
        err instanceof Error ? err.message : 'Unable to parse the selected file.'
      );
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleConfirmImport = async () => {
    if (tasksToImport.length === 0) return;
    setIsImporting(true);
    setError('');
    try {
      await onImport(tasksToImport);
      handleClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to import tasks to Firestore.'
      );
      setIsImporting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-tasks-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] dark:bg-slate-950/75"
            onClick={handleClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="import-tasks-title"
                    className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Import Tasks Backup
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Restore tasks from a Taskflow JSON or CSV export file.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close import modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                    : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/50'
                }`}
              >
                <Upload
                  className="h-7 w-7 text-indigo-600 dark:text-indigo-400"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                  {fileName || 'Drop your .json or .csv file here'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  All fields are validated before syncing to Firestore.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="liquid-btn mt-3 inline-flex min-h-[38px] items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Choose file
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {parseResult && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Parsed {parseResult.tasks.length} valid{' '}
                      {parseResult.format.toUpperCase()} tasks
                    </span>
                    {parseResult.skippedCount > 0 && (
                      <span className="text-slate-500 dark:text-slate-400">
                        {parseResult.skippedCount} invalid skipped
                      </span>
                    )}
                  </div>

                  {duplicateCount > 0 && (
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={skipDuplicates}
                        onChange={(e) => setSkipDuplicates(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
                      />
                      <span>
                        Skip {duplicateCount} matching existing{' '}
                        {duplicateCount === 1 ? 'task' : 'tasks'}
                      </span>
                    </label>
                  )}

                  <ul className="max-h-36 space-y-1 overflow-y-auto border-t border-slate-200/80 pt-2 text-xs dark:border-slate-800">
                    {tasksToImport.slice(0, 6).map((t, i) => (
                      <li
                        key={`${t.title}-${i}`}
                        className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300"
                      >
                        <span className="truncate font-medium">{t.title}</span>
                        <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                          {t.category || 'Uncategorized'} · {t.priority}
                        </span>
                      </li>
                    ))}
                    {tasksToImport.length > 6 && (
                      <li className="text-[11px] text-slate-400 dark:text-slate-500">
                        + {tasksToImport.length - 6} more tasks...
                      </li>
                    )}
                  </ul>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleClose}
                  className="liquid-btn inline-flex min-h-[40px] items-center justify-center px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={tasksToImport.length === 0 || isImporting}
                  onClick={() => void handleConfirmImport()}
                  className="liquid-btn-primary inline-flex min-h-[40px] items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white disabled:pointer-events-none disabled:opacity-50"
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isImporting
                      ? 'Importing...'
                      : `Import ${tasksToImport.length} ${
                          tasksToImport.length === 1 ? 'task' : 'tasks'
                        }`}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
