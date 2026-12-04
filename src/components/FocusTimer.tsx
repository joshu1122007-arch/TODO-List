import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import { Task } from '../types/task';
import { playFocusCompleteSound } from '../utils/soundEffects';

interface FocusTimerProps {
  isOpen: boolean;
  attachedTask: Task | null;
  soundEnabled: boolean;
  onClose: () => void;
  onDetachTask: () => void;
  onLogMinutes: (taskId: string, addedMinutes: number) => Promise<void> | void;
}

type TimerPhase = 'focus' | 'break';

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Built-in Pomodoro / Focus timer widget (25m Focus / 5m Break)
 * attachable to any task to track and persist focusMinutes in Firestore.
 */
export function FocusTimer({
  isOpen,
  attachedTask,
  soundEnabled,
  onClose,
  onDetachTask,
  onLogMinutes,
}: FocusTimerProps) {
  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedFocusSeconds, setElapsedFocusSeconds] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Automatically start fresh focus session when attaching a new task
  useEffect(() => {
    if (!attachedTask) return;
    setPhase('focus');
    setSecondsLeft(FOCUS_SECONDS);
    setElapsedFocusSeconds(0);
    setIsRunning(true);
    setStatusNote(null);
  }, [attachedTask?.id]);

  // Tick every second while active
  useEffect(() => {
    if (!isRunning) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          playFocusCompleteSound(soundEnabled);

          if (phase === 'focus') {
            const totalFocusSec = elapsedFocusSeconds + 1;
            const minsToLog = Math.max(1, Math.round(totalFocusSec / 60));
            if (attachedTask) {
              void onLogMinutes(attachedTask.id, minsToLog);
              setStatusNote(`Logged ${minsToLog}m focus to "${attachedTask.title}"`);
            } else {
              setStatusNote('25m focus session complete! Take a short break.');
            }
            setElapsedFocusSeconds(0);
            setPhase('break');
            return BREAK_SECONDS;
          } else {
            setStatusNote('Break complete! Ready for another focus sprint.');
            setPhase('focus');
            return FOCUS_SECONDS;
          }
        }
        return prev - 1;
      });

      if (phase === 'focus') {
        setElapsedFocusSeconds((prev) => prev + 1);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRunning, phase, soundEnabled, attachedTask, elapsedFocusSeconds, onLogMinutes]);

  if (!isOpen) return null;

  const totalForPhase = phase === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS;
  const progressPct = Math.round(((totalForPhase - secondsLeft) / totalForPhase) * 100);

  const handleSwitchPhase = (nextPhase: TimerPhase) => {
    setIsRunning(false);
    setPhase(nextPhase);
    setSecondsLeft(nextPhase === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
    setElapsedFocusSeconds(0);
    setStatusNote(null);
  };

  const handleReset = () => {
    setIsRunning(false);
    setSecondsLeft(phase === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
    setElapsedFocusSeconds(0);
    setStatusNote(null);
  };

  const handleLogAndFinish = async () => {
    setIsRunning(false);
    if (attachedTask && elapsedFocusSeconds >= 30) {
      const mins = Math.max(1, Math.round(elapsedFocusSeconds / 60));
      await onLogMinutes(attachedTask.id, mins);
      setStatusNote(`Saved ${mins}m focus time.`);
    } else if (attachedTask) {
      await onLogMinutes(attachedTask.id, 1);
      setStatusNote('Saved 1m focus time.');
    }
    setElapsedFocusSeconds(0);
    setSecondsLeft(FOCUS_SECONDS);
    setPhase('focus');
  };

  return (
    <section
      aria-label="Focus timer"
      className="rounded-xl border border-indigo-200/85 bg-white/90 p-4 shadow-[0_2px_10px_rgba(79,70,229,0.08)] backdrop-blur-md sm:p-5 dark:border-indigo-900/70 dark:bg-slate-900/85 dark:shadow-none"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Mode indicator & attached task */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ${
                phase === 'focus'
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              }`}
            >
              {phase === 'focus' ? (
                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{phase === 'focus' ? 'Focus Sprint' : 'Short Break'}</span>
            </span>

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleSwitchPhase('focus')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  phase === 'focus'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                25m Focus
              </button>
              <button
                type="button"
                onClick={() => handleSwitchPhase('break')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  phase === 'break'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                5m Break
              </button>
            </div>
          </div>

          {attachedTask ? (
            <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <span className="text-slate-500 dark:text-slate-400">Focusing on:</span>
              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {attachedTask.title}
              </span>
              {(attachedTask.focusMinutes ?? 0) > 0 && (
                <span className="shrink-0 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                  ({attachedTask.focusMinutes}m logged)
                </span>
              )}
              <button
                type="button"
                onClick={onDetachTask}
                aria-label="Detach task from timer"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click the timer icon on any task card to log focus minutes directly to it.
            </p>
          )}

          {statusNote && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {statusNote}
            </p>
          )}
        </div>

        {/* Right: Clock readout & controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl dark:text-slate-100">
            {formatClock(secondsLeft)}
          </div>

          <button
            type="button"
            onClick={() => setIsRunning((prev) => !prev)}
            aria-label={isRunning ? 'Pause focus timer' : 'Start focus timer'}
            className="liquid-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0"
          >
            {isRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start</span>
              </>
            )}
          </button>

          {attachedTask && phase === 'focus' && (
            <button
              type="button"
              onClick={() => void handleLogAndFinish()}
              title="Log elapsed focus time to task"
              className="liquid-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 whitespace-nowrap shrink-0 dark:text-emerald-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset timer"
            title="Reset timer"
            className="liquid-btn inline-flex min-h-[40px] min-w-[40px] items-center justify-center text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-300"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              onClose();
            }}
            aria-label="Close focus timer"
            title="Hide focus timer (F)"
            className="liquid-btn inline-flex min-h-[40px] min-w-[40px] items-center justify-center text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Slim progress indicator */}
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            phase === 'focus'
              ? 'bg-indigo-600 dark:bg-indigo-500'
              : 'bg-emerald-600 dark:bg-emerald-500'
          }`}
          style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
        />
      </div>
    </section>
  );
}
