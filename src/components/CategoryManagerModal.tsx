import { FormEvent, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { CATEGORY_MAX_LENGTH, CustomCategory } from '../types/task';
import { CategoryOption } from '../utils/taskHelpers';

interface CategoryManagerModalProps {
  isOpen: boolean;
  categories: CategoryOption[];
  customCategories: CustomCategory[];
  onCreateCategory: (name: string, color: string) => Promise<void>;
  onUpdateCategory: (id: string, name: string, color: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onClose: () => void;
}

const PRESET_COLORS = [
  '#4F46E5',
  '#059669',
  '#D97706',
  '#E11D48',
  '#0284C7',
  '#7C3AED',
  '#0D9488',
  '#DB2777',
  '#EA580C',
  '#475569',
];

/**
 * Modal for creating, recoloring, renaming, and deleting user custom categories.
 */
export function CategoryManagerModal({
  isOpen,
  categories,
  customCategories,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onClose,
}: CategoryManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PRESET_COLORS[6]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(PRESET_COLORS[0]);
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setError('Enter a category name.');
      return;
    }
    if (
      categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())
    ) {
      setError('A category with that name already exists.');
      return;
    }

    setError('');
    setIsBusy(true);
    try {
      await onCreateCategory(trimmed, newColor);
      setNewName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create category.');
    } finally {
      setIsBusy(false);
    }
  };

  const startEdit = (cat: CustomCategory) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setError('');
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      setError('Category name cannot be empty.');
      return;
    }
    setError('');
    setIsBusy(true);
    try {
      await onUpdateCategory(id, trimmed, editColor);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update category.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-manager-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] dark:bg-slate-950/75"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <Tag className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="category-manager-title"
                    className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Manage Categories &amp; Color Tags
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Create custom labels with colors synced across tasks and analytics.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close category manager"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Add new custom category */}
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  maxLength={CATEGORY_MAX_LENGTH}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="New category name (e.g., Fitness, Study)"
                  aria-label="New category name"
                  className="min-h-[40px] flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={isBusy}
                  className="liquid-btn-primary inline-flex min-h-[40px] items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Category</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Color:
                </span>
                {PRESET_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setNewColor(swatch)}
                    aria-label={`Select color ${swatch}`}
                    aria-pressed={newColor === swatch}
                    style={{ backgroundColor: swatch }}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      newColor === swatch
                        ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900'
                        : 'hover:scale-105'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  aria-label="Custom color picker"
                  className="h-6 w-8 cursor-pointer rounded border border-slate-200 bg-transparent p-0 dark:border-slate-700"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
            </form>

            {/* Custom categories list */}
            <div className="mt-5 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Custom Categories ({customCategories.length})
              </h3>

              {customCategories.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  No custom categories yet. Built-in categories (Work, Personal, Shopping, Health, Finance, Other) are always available.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {customCategories.map((cat) => (
                    <li key={cat.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                      {editingId === cat.id ? (
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <input
                            type="color"
                            value={editColor}
                            onChange={(e) => setEditColor(e.target.value)}
                            aria-label="Edit category color"
                            className="h-7 w-7 cursor-pointer rounded border border-slate-200 bg-transparent p-0 dark:border-slate-700"
                          />
                          <input
                            type="text"
                            maxLength={CATEGORY_MAX_LENGTH}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="min-h-[34px] flex-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveEdit(cat.id)}
                            aria-label="Save category edit"
                            className="liquid-btn-primary inline-flex min-h-[34px] items-center gap-1 px-2.5 text-xs font-semibold text-white"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel edit"
                            className="liquid-btn inline-flex min-h-[34px] items-center px-2.5 text-xs text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full"
                              style={{ backgroundColor: cat.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                              {cat.name}
                            </span>
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(cat)}
                              aria-label={`Edit category ${cat.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void onDeleteCategory(cat.id)}
                              aria-label={`Delete category ${cat.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Built-in categories reference */}
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                Built-in Categories
              </p>
              <div className="flex flex-wrap gap-1.5">
                {categories
                  .filter((c) => !c.isCustom)
                  .map((cat) => (
                    <span
                      key={cat.name}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span>{cat.name}</span>
                    </span>
                  ))}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
