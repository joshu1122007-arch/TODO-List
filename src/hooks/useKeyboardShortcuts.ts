import { useEffect } from 'react';
import { FilterStatus } from '../types/task';

interface UseKeyboardShortcutsOptions {
  enabled: boolean;
  isModalOpen: boolean;
  onFocusNewTask: () => void;
  onFocusSearch: () => void;
  onSelectFilter: (filter: FilterStatus) => void;
  onToggleTheme: () => void;
  onToggleSound?: () => void;
  onToggleCommandPalette?: () => void;
  onToggleFocusTimer?: () => void;
  onToggleShortcutsHelp: () => void;
  onEscape: () => void;
}

/**
 * Checks whether the event originated inside an interactive form control
 * where single-letter shortcuts should not hijack typing.
 */
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName.toLowerCase();
  if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
    return true;
  }
  return target.isContentEditable;
}

/**
 * Registers global keyboard shortcuts for fast navigation and modal dismissal.
 */
export function useKeyboardShortcuts({
  enabled,
  isModalOpen,
  onFocusNewTask,
  onFocusSearch,
  onSelectFilter,
  onToggleTheme,
  onToggleSound,
  onToggleCommandPalette,
  onToggleFocusTimer,
  onToggleShortcutsHelp,
  onEscape,
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Cmd/Ctrl + K toggles the Command Palette anywhere when authenticated
      if (
        enabled &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === 'k' &&
        onToggleCommandPalette
      ) {
        event.preventDefault();
        onToggleCommandPalette();
        return;
      }

      // Escape works globally to close modals or blur active inputs
      if (event.key === 'Escape') {
        onEscape();
        return;
      }

      if (!enabled || isModalOpen) {
        return;
      }

      // Skip shortcuts when modifier keys are held (e.g., Cmd+N, Ctrl+T)
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      // Skip single-key shortcuts while typing inside form inputs
      if (isEditableTarget(event.target)) {
        return;
      }

      const key = event.key.toLowerCase();

      if (key === 'n' && !event.shiftKey) {
        event.preventDefault();
        onFocusNewTask();
      } else if (event.key === '/' && !event.shiftKey) {
        event.preventDefault();
        onFocusSearch();
      } else if (event.key === '1') {
        event.preventDefault();
        onSelectFilter(FilterStatus.All);
      } else if (event.key === '2') {
        event.preventDefault();
        onSelectFilter(FilterStatus.Active);
      } else if (event.key === '3') {
        event.preventDefault();
        onSelectFilter(FilterStatus.Completed);
      } else if (key === 't' && !event.shiftKey) {
        event.preventDefault();
        onToggleTheme();
      } else if (key === 'm' && !event.shiftKey && onToggleSound) {
        event.preventDefault();
        onToggleSound();
      } else if (key === 'f' && !event.shiftKey && onToggleFocusTimer) {
        event.preventDefault();
        onToggleFocusTimer();
      } else if (event.key === '?') {
        event.preventDefault();
        onToggleShortcutsHelp();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    enabled,
    isModalOpen,
    onFocusNewTask,
    onFocusSearch,
    onSelectFilter,
    onToggleTheme,
    onToggleSound,
    onToggleCommandPalette,
    onToggleFocusTimer,
    onToggleShortcutsHelp,
    onEscape,
  ]);
}
