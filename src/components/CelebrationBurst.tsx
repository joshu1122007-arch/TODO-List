import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Sparkles } from 'lucide-react';

interface CelebrationBurstProps {
  burstKey: number;
  message?: string | null;
  onComplete: () => void;
}

interface Particle {
  id: number;
  angle: number;
  distance: number;
  size: number;
  color: string;
}

const COLORS = [
  '#6366F1',
  '#06B6D4',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
];

/**
 * Celebratory micro-feedback particle burst & brief pill toast triggered on
 * High-priority task completions or reaching 100% completion.
 * Respects prefers-reduced-motion automatically.
 */
export function CelebrationBurst({
  burstKey,
  message,
  onComplete,
}: CelebrationBurstProps) {
  const prefersReducedMotion = useReducedMotion();

  const particles = useMemo<Particle[]>(() => {
    return Array.from({ length: 18 }, (_, i) => ({
      id: i,
      angle: (i / 18) * Math.PI * 2 + (i % 2) * 0.15,
      distance: 54 + (i % 3) * 28,
      size: 6 + (i % 3) * 2,
      color: COLORS[i % COLORS.length],
    }));
  }, []);

  useEffect(() => {
    if (burstKey === 0) return;
    const timer = window.setTimeout(onComplete, 1800);
    return () => window.clearTimeout(timer);
  }, [burstKey, onComplete]);

  return (
    <AnimatePresence>
      {burstKey > 0 && (
        <div
          key={burstKey}
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-16 z-40 flex flex-col items-center justify-center"
        >
          {!prefersReducedMotion && (
            <div className="relative h-0 w-0">
              {particles.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                  animate={{
                    x: Math.cos(p.angle) * p.distance,
                    y: Math.sin(p.angle) * p.distance + 12,
                    scale: 0.2,
                    opacity: 0,
                  }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    width: p.size,
                    height: p.size,
                    backgroundColor: p.color,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                />
              ))}
            </div>
          )}

          {message && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="mt-2 inline-flex items-center gap-2 rounded-xl border border-indigo-200/80 bg-white/95 px-4 py-2 text-xs font-semibold text-slate-900 shadow-lg backdrop-blur-md dark:border-indigo-700/70 dark:bg-slate-900/95 dark:text-slate-100"
            >
              <Sparkles
                className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400"
                aria-hidden="true"
              />
              <span>{message}</span>
            </motion.div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
