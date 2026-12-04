import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_ITEMS: { keys: string[]; description: string }[] = [
  { keys: ['Cmd/Ctrl', 'K'], description: 'Open Command Palette' },
  { keys: ['N'], description: 'Focus new task title input' },
  { keys: ['/'], description: 'Focus task search bar' },
  { keys: ['F'], description: 'Toggle Focus / Pomodoro Timer' },
  { keys: ['1'], description: 'Show All tasks' },
  { keys: ['2'], description: 'Show Active tasks' },
  { keys: ['3'], description: 'Show Completed tasks' },
  { keys: ['T'], description: 'Toggle light / dark mode' },
  { keys: ['M'], description: 'Mute / unmute sound effects' },
  { keys: ['?'], description: 'Open or close shortcuts guide' },
  { keys: ['Esc'], description: 'Close dialogs, cancel edit, or unfocus input' },
];

/**
 * Accessible modal displaying available global keyboard shortcuts.
 */
export function ShortcutsDialog({ isOpen, onClose }: ShortcutsDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-dialog-title"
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

          {/* Dialog surface */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <Keyboard className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="shortcuts-dialog-title"
                    className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Keyboard Shortcuts
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Navigate and manage tasks without leaving the keyboard.
                  </p>
                </div>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close keyboard shortcuts dialog"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ul className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
              {SHORTCUT_ITEMS.map((item) => (
                <li
                  key={item.description}
                  className="flex items-center justify-between gap-4 py-2.5 text-sm"
                >
                  <span className="text-slate-700 dark:text-slate-300">
                    {item.description}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.keys.map((keyLabel) => (
                      <kbd
                        key={keyLabel}
                        className="inline-flex min-w-[28px] items-center justify-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {keyLabel}
                      </kbd>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
