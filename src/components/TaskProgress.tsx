import { motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';

interface TaskProgressProps {
  totalCount: number;
  completedCount: number;
}

/**
 * Displays the user's overall task completion percentage and an animated
 * progress bar to reinforce momentum and accomplishment.
 */
export function TaskProgress({ totalCount, completedCount }: TaskProgressProps) {
  const percentage =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  const isAllComplete = totalCount > 0 && completedCount === totalCount;

  const getEncouragementMessage = (): string => {
    if (totalCount === 0) {
      return 'Add a task to start tracking your progress.';
    }
    if (isAllComplete) {
      return 'All tasks completed — great work!';
    }
    if (percentage >= 75) {
      return 'Almost there — final stretch.';
    }
    if (percentage >= 50) {
      return 'More than halfway done — keep going.';
    }
    if (percentage > 0) {
      return 'Steady progress — keep the momentum going.';
    }
    return 'Ready to get started.';
  };

  return (
    <section
      aria-label="Task completion progress"
      className="rounded-xl border border-slate-200/85 bg-white/85 px-4 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-md sm:px-6 dark:border-slate-800/80 dark:bg-slate-900/80 dark:shadow-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Progress
            </h2>
            {isAllComplete && (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {getEncouragementMessage()}
          </p>
        </div>

        <div className="flex items-baseline gap-2 font-mono text-xs tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">
            {completedCount} / {totalCount} completed
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <span
            className={`text-sm font-semibold ${
              isAllComplete
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-indigo-600 dark:text-indigo-400'
            }`}
          >
            {percentage}%
          </span>
        </div>
      </div>

      {/* Accessible progress track using compositor-only scaleX transform */}
      <div
        role="progressbar"
        aria-label="Task completion progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
        className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
      >
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: percentage / 100 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: 'left' }}
          className={`h-full w-full rounded-full transition-colors duration-200 ${
            isAllComplete
              ? 'bg-emerald-600 dark:bg-emerald-500'
              : 'bg-indigo-600 dark:bg-indigo-500'
          }`}
        />
      </div>
    </section>
  );
}
