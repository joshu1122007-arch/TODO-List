import { useMemo, useState } from 'react';
import * as d3 from 'd3';
import {
  Award,
  CheckCircle2,
  Flame,
  Layers,
  PieChart,
  Target,
} from 'lucide-react';
import { Priority, Task } from '../types/task';
import {
  CategoryOption,
  formatDateToISO,
  getOffsetDateString,
  getTodayDateString,
  ThemeMode,
} from '../utils/taskHelpers';
import { LiquidNavItem, LiquidNavbar } from './ui/liquid-glass-navbar';

interface TaskStatsProps {
  tasks: Task[];
  categories: CategoryOption[];
  theme: ThemeMode;
  soundEnabled: boolean;
}

type StatsScope = 'completed' | 'all';

interface CategorySlice {
  category: string;
  count: number;
  percentage: number;
  color: string;
}

const SVG_SIZE = 200;
const RADIUS = SVG_SIZE / 2 - 6;

/**
 * Visualizes task category distribution (D3 pie chart), completion streaks,
 * 12-week activity heatmap, priority breakdown, and on-time completion ratio.
 */
export function TaskStats({
  tasks,
  categories,
  theme,
  soundEnabled,
}: TaskStatsProps) {
  const [scope, setScope] = useState<StatsScope>('completed');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const categoryColorMap = useMemo(() => {
    const map: Record<string, string> = { Uncategorized: '#64748B' };
    for (const cat of categories) {
      map[cat.name] = cat.color;
    }
    return map;
  }, [categories]);

  const scopeItems = useMemo<LiquidNavItem[]>(
    () => [
      {
        label: 'Completed',
        icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
        fx: 'pop',
      },
      {
        label: 'All tasks',
        icon: <Layers className="h-4 w-4" aria-hidden="true" />,
        fx: 'wave',
      },
    ],
    []
  );

  const scopedTasks = useMemo(
    () => (scope === 'completed' ? tasks.filter((t) => t.completed) : tasks),
    [tasks, scope]
  );

  const distribution = useMemo<CategorySlice[]>(() => {
    if (scopedTasks.length === 0) return [];

    const counts = new Map<string, number>();
    for (const task of scopedTasks) {
      const label = task.category ?? 'Uncategorized';
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }

    const total = scopedTasks.length;
    return Array.from(counts.entries())
      .map(([category, count]) => ({
        category,
        count,
        percentage: Math.round((count / total) * 100),
        color: categoryColorMap[category] ?? '#6366F1',
      }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
  }, [scopedTasks, categoryColorMap]);

  const pieArcs = useMemo(() => {
    const pieGenerator = d3
      .pie<CategorySlice>()
      .value((d) => d.count)
      .sort(null)
      .padAngle(distribution.length > 1 ? 0.02 : 0);

    const arcGenerator = d3
      .arc<d3.PieArcDatum<CategorySlice>>()
      .innerRadius(0)
      .outerRadius(RADIUS);

    const hoverArcGenerator = d3
      .arc<d3.PieArcDatum<CategorySlice>>()
      .innerRadius(0)
      .outerRadius(RADIUS + 4);

    return pieGenerator(distribution).map((arcDatum) => ({
      datum: arcDatum.data,
      path: arcGenerator(arcDatum) ?? '',
      hoverPath: hoverArcGenerator(arcDatum) ?? '',
    }));
  }, [distribution]);

  // Streaks, 12-week heatmap, priority rates, and on-time completion ratio
  const insights = useMemo(() => {
    const dailyCounts = new Map<string, number>();
    for (const task of tasks) {
      if (!task.completed) continue;
      const stamp = task.completedAt ?? task.createdAt;
      const dayKey = formatDateToISO(new Date(stamp));
      dailyCounts.set(dayKey, (dailyCounts.get(dayKey) ?? 0) + 1);
    }

    // Current streak (allowing today or yesterday as start)
    const todayStr = getTodayDateString();
    const yesterdayStr = getOffsetDateString(-1);
    let currentStreak = 0;
    if (dailyCounts.has(todayStr) || dailyCounts.has(yesterdayStr)) {
      let cursorOffset = dailyCounts.has(todayStr) ? 0 : -1;
      while (dailyCounts.has(getOffsetDateString(cursorOffset))) {
        currentStreak += 1;
        cursorOffset -= 1;
      }
    }

    // Best streak across recorded completion dates
    const sortedDays = Array.from(dailyCounts.keys()).sort();
    let bestStreak = 0;
    let run = 0;
    let prevMs: number | null = null;
    for (const dayStr of sortedDays) {
      const [y, m, d] = dayStr.split('-').map(Number);
      const dayMs = Date.UTC(y, m - 1, d);
      if (prevMs !== null && dayMs - prevMs === 86_400_000) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prevMs = dayMs;
    }

    // 12-week (84-day) activity grid
    const totalDays = 84;
    const heatmapWeeks: { date: string; count: number }[][] = [];
    let week: { date: string; count: number }[] = [];
    for (let i = totalDays - 1; i >= 0; i -= 1) {
      const dateStr = getOffsetDateString(-i);
      week.push({ date: dateStr, count: dailyCounts.get(dateStr) ?? 0 });
      if (week.length === 7) {
        heatmapWeeks.push(week);
        week = [];
      }
    }
    if (week.length > 0) heatmapWeeks.push(week);

    // Priority completion breakdown
    const priorityStats = [Priority.High, Priority.Medium, Priority.Low].map(
      (prio) => {
        const total = tasks.filter((t) => t.priority === prio).length;
        const done = tasks.filter((t) => t.priority === prio && t.completed).length;
        return {
          priority: prio,
          total,
          done,
          pct: total > 0 ? Math.round((done / total) * 100) : 0,
        };
      }
    );

    // On-time ratio among completed tasks with due dates
    const completedWithDue = tasks.filter((t) => t.completed && t.dueDate);
    const onTimeCount = completedWithDue.filter((t) => {
      const doneDay = formatDateToISO(new Date(t.completedAt ?? t.createdAt));
      return doneDay <= t.dueDate;
    }).length;
    const onTimePct =
      completedWithDue.length > 0
        ? Math.round((onTimeCount / completedWithDue.length) * 100)
        : null;

    return {
      currentStreak,
      bestStreak,
      heatmapWeeks,
      priorityStats,
      onTimePct,
      completedWithDueCount: completedWithDue.length,
    };
  }, [tasks]);

  const topSlice = distribution[0] ?? null;
  const highlightedSlice =
    distribution.find((item) => item.category === activeCategory) ?? null;

  return (
    <section
      aria-label="Task analytics and category distribution"
      className="space-y-5 rounded-xl border border-slate-200/85 bg-white/85 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-md sm:p-6 dark:border-slate-800/80 dark:bg-slate-900/80 dark:shadow-none"
    >
      {/* Header & scope toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Insights &amp; Category Distribution
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {topSlice ? (
              <>
                Most active area:{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {topSlice.category}
                </span>{' '}
                <span className="tabular-nums">
                  ({topSlice.count} {topSlice.count === 1 ? 'task' : 'tasks'} ·{' '}
                  {topSlice.percentage}%)
                </span>
              </>
            ) : (
              'Breakdown of tasks, streaks, and completion trends.'
            )}
          </p>
        </div>

        <div className="self-start overflow-visible sm:self-auto">
          <LiquidNavbar
            items={scopeItems}
            active={scope === 'completed' ? 0 : 1}
            onChange={(index) => setScope(index === 0 ? 'completed' : 'all')}
            tone={theme}
            sound={soundEnabled}
            compact={false}
            size="sm"
            ariaLabel="Chart data scope"
          />
        </div>
      </div>

      {/* Streaks & On-Time Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-lg border border-slate-200/70 bg-slate-50/70 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
            <Flame className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Current Streak
            </p>
            <p className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {insights.currentStreak}{' '}
              <span className="text-xs font-normal text-slate-500">
                {insights.currentStreak === 1 ? 'day' : 'days'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-slate-200/70 bg-slate-50/70 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Award className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Best Streak
            </p>
            <p className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {insights.bestStreak}{' '}
              <span className="text-xs font-normal text-slate-500">
                {insights.bestStreak === 1 ? 'day' : 'days'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-slate-200/70 bg-slate-50/70 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Target className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              On-Time Rate
            </p>
            <p className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {insights.onTimePct !== null ? `${insights.onTimePct}%` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* D3 Pie Chart + Breakdown */}
      {distribution.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <PieChart className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
            {tasks.length === 0
              ? 'No tasks to visualize yet'
              : 'No completed tasks yet'}
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            {tasks.length === 0
              ? 'Add tasks with categories above to see your activity distribution.'
              : 'Complete a task to view your completion breakdown, or switch to all tasks.'}
          </p>
          {tasks.length > 0 && scope === 'completed' && (
            <button
              type="button"
              onClick={() => setScope('all')}
              className="liquid-btn mt-4 inline-flex min-h-[38px] items-center justify-center px-4 py-1.5 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
            >
              View all tasks
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
          <div className="flex flex-col items-center justify-center md:col-span-5">
            <svg
              width={SVG_SIZE}
              height={SVG_SIZE}
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              role="img"
              aria-label={`Pie chart of ${
                scope === 'completed' ? 'completed' : 'all'
              } tasks by category`}
              className="overflow-visible"
            >
              <g transform={`translate(${SVG_SIZE / 2}, ${SVG_SIZE / 2})`}>
                {pieArcs.map(({ datum, path, hoverPath }) => {
                  const isActive = activeCategory === datum.category;
                  const isDimmed =
                    activeCategory !== null && activeCategory !== datum.category;

                  return (
                    <path
                      key={datum.category}
                      d={isActive ? hoverPath : path}
                      fill={datum.color}
                      strokeWidth={2}
                      onMouseEnter={() => setActiveCategory(datum.category)}
                      onMouseLeave={() => setActiveCategory(null)}
                      className={`cursor-pointer stroke-white transition-opacity duration-150 dark:stroke-slate-900 ${
                        isDimmed ? 'opacity-45' : 'opacity-100'
                      }`}
                    />
                  );
                })}
              </g>
            </svg>

            <div className="mt-2 min-h-[20px] text-center text-xs tabular-nums text-slate-600 dark:text-slate-400">
              {highlightedSlice ? (
                <span>
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {highlightedSlice.category}
                  </strong>
                  : {highlightedSlice.count}{' '}
                  {highlightedSlice.count === 1 ? 'task' : 'tasks'} (
                  {highlightedSlice.percentage}%)
                </span>
              ) : (
                <span>
                  {scopedTasks.length}{' '}
                  {scopedTasks.length === 1 ? 'task' : 'tasks'} total in view
                </span>
              )}
            </div>
          </div>

          <div className="md:col-span-7">
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {distribution.map((slice) => {
                const isActive = activeCategory === slice.category;
                return (
                  <li key={slice.category}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveCategory(slice.category)}
                      onMouseLeave={() => setActiveCategory(null)}
                      onFocus={() => setActiveCategory(slice.category)}
                      onBlur={() => setActiveCategory(null)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        isActive
                          ? 'bg-slate-50 dark:bg-slate-800/70'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-3 w-3 shrink-0 rounded-xs"
                          style={{ backgroundColor: slice.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {slice.category}
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">
                          {slice.count} {slice.count === 1 ? 'task' : 'tasks'}
                        </span>
                        <span
                          className="text-slate-300 dark:text-slate-700"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        <span className="w-9 text-right font-semibold text-slate-900 dark:text-slate-100">
                          {slice.percentage}%
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* 12-Week Activity Heatmap + Priority Breakdown */}
      <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-4 md:grid-cols-12 dark:border-slate-800">
        {/* 12-week Heatmap */}
        <div className="md:col-span-7">
          <div className="mb-2 flex items-center justify-between text-xs">
            <h3 className="font-semibold text-slate-700 dark:text-slate-300">
              12-Week Completion Activity
            </h3>
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Last 84 days
            </span>
          </div>
          <div className="flex gap-1 overflow-x-auto pb-1">
            {insights.heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1">
                {week.map((day) => {
                  const intensity =
                    day.count === 0
                      ? 'bg-slate-100 dark:bg-slate-800/80'
                      : day.count === 1
                        ? 'bg-indigo-200 dark:bg-indigo-900/80'
                        : day.count <= 3
                          ? 'bg-indigo-400 dark:bg-indigo-600'
                          : 'bg-indigo-600 dark:bg-indigo-400';
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.count} completed`}
                      className={`h-3 w-3 rounded-[3px] ${intensity}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Priority completion breakdown */}
        <div className="md:col-span-5">
          <h3 className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Completion by Priority
          </h3>
          <div className="space-y-2">
            {insights.priorityStats.map((item) => {
              const barColor =
                item.priority === Priority.High
                  ? 'bg-rose-500 dark:bg-rose-400'
                  : item.priority === Priority.Medium
                    ? 'bg-amber-500 dark:bg-amber-400'
                    : 'bg-slate-500 dark:bg-slate-400';
              return (
                <div key={item.priority} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {item.priority}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {item.done}/{item.total} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
