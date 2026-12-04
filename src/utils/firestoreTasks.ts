import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CATEGORY_MAX_LENGTH,
  CustomCategory,
  DESCRIPTION_MAX_LENGTH,
  DUE_DATE_PATTERN,
  HEX_COLOR_PATTERN,
  NOTES_MAX_LENGTH,
  Priority,
  RecurrenceRule,
  Task,
  TaskDraft,
  TITLE_MAX_LENGTH,
} from '../types/task';
import { ParsedImportTask } from './importTasks';
import { createTaskId } from './taskHelpers';

const TASKS_COLLECTION = 'tasks';
const CATEGORIES_COLLECTION = 'categories';
const VALID_PRIORITIES = new Set<string>(Object.values(Priority));
const VALID_RECURRENCES = new Set<string>([
  'none',
  'daily',
  'weekdays',
  'weekly',
  'monthly',
]);

/**
 * Normalizes and truncates outgoing task fields to guarantee compliance with
 * firebase-blueprint.json and firestore.rules constraints.
 */
function sanitizeDraft(draft: TaskDraft): {
  title: string;
  description: string;
  priority: Priority;
  category?: string;
  notes?: string;
  dueDate: string;
  recurrence?: RecurrenceRule;
  pinned?: boolean;
  archived?: boolean;
  order?: number;
  focusMinutes?: number;
} {
  const title = draft.title.trim().slice(0, TITLE_MAX_LENGTH);
  const description = draft.description.trim().slice(0, DESCRIPTION_MAX_LENGTH);
  const priority = VALID_PRIORITIES.has(draft.priority)
    ? draft.priority
    : Priority.Medium;
  const rawCategory =
    typeof draft.category === 'string'
      ? draft.category.trim().slice(0, CATEGORY_MAX_LENGTH)
      : '';
  const category = rawCategory || undefined;
  const rawNotes = typeof draft.notes === 'string' ? draft.notes : '';
  const notes = rawNotes.trim() ? rawNotes.slice(0, NOTES_MAX_LENGTH) : undefined;
  const dueDate = DUE_DATE_PATTERN.test(draft.dueDate) ? draft.dueDate : '';
  const recurrence =
    draft.recurrence && VALID_RECURRENCES.has(draft.recurrence)
      ? draft.recurrence
      : undefined;
  const pinned = typeof draft.pinned === 'boolean' ? draft.pinned : undefined;
  const archived = typeof draft.archived === 'boolean' ? draft.archived : undefined;
  const order =
    typeof draft.order === 'number' &&
    Number.isFinite(draft.order) &&
    draft.order >= 0
      ? Math.min(Math.round(draft.order), 9999999999999)
      : undefined;
  const focusMinutes =
    typeof draft.focusMinutes === 'number' &&
    Number.isFinite(draft.focusMinutes) &&
    draft.focusMinutes >= 0
      ? Math.min(Math.round(draft.focusMinutes), 100000)
      : undefined;

  return {
    title,
    description,
    priority,
    category,
    notes,
    dueDate,
    recurrence,
    pinned,
    archived,
    order,
    focusMinutes,
  };
}

/**
 * Subscribes to real-time Firestore updates for the authenticated user's tasks.
 */
export function subscribeToUserTasks(
  userId: string,
  onTasks: (tasks: Task[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const tasksQuery = query(
    collection(db, TASKS_COLLECTION),
    where('userId', '==', userId)
  );

  return onSnapshot(
    tasksQuery,
    (snapshot) => {
      const nextTasks: Task[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data({ serverTimestamps: 'estimate' });
        const createdAt =
          data.createdAt instanceof Timestamp
            ? data.createdAt.toMillis()
            : Date.now();
        const completedAt =
          data.completedAt instanceof Timestamp
            ? data.completedAt.toMillis()
            : undefined;

        const rawCategory =
          typeof data.category === 'string' &&
          data.category.trim().length > 0
            ? data.category.trim().slice(0, CATEGORY_MAX_LENGTH)
            : undefined;

        const rawPriority =
          typeof data.priority === 'string' && VALID_PRIORITIES.has(data.priority)
            ? (data.priority as Priority)
            : Priority.Medium;

        const rawNotes =
          typeof data.notes === 'string' && data.notes.trim().length > 0
            ? data.notes
            : undefined;

        const rawRecurrence =
          typeof data.recurrence === 'string' &&
          VALID_RECURRENCES.has(data.recurrence)
            ? (data.recurrence as RecurrenceRule)
            : undefined;

        const order =
          typeof data.order === 'number' && Number.isFinite(data.order)
            ? data.order
            : undefined;

        const focusMinutes =
          typeof data.focusMinutes === 'number' &&
          Number.isFinite(data.focusMinutes)
            ? data.focusMinutes
            : undefined;

        return {
          id: docSnap.id,
          title: typeof data.title === 'string' ? data.title : '',
          description:
            typeof data.description === 'string' ? data.description : '',
          priority: rawPriority,
          category: rawCategory,
          notes: rawNotes,
          dueDate: typeof data.dueDate === 'string' ? data.dueDate : '',
          recurrence: rawRecurrence,
          pinned: Boolean(data.pinned),
          archived: Boolean(data.archived),
          order,
          focusMinutes,
          completed: Boolean(data.completed),
          completedAt,
          createdAt,
        };
      });

      onTasks(nextTasks);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, TASKS_COLLECTION);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  );
}

/**
 * Creates a new task document in Firestore owned by userId.
 */
export async function createTaskInFirestore(
  userId: string,
  draft: TaskDraft
): Promise<string> {
  const sanitized = sanitizeDraft(draft);
  if (!sanitized.title) {
    throw new Error('Task title is required.');
  }

  const taskId = createTaskId();
  const docPath = `${TASKS_COLLECTION}/${taskId}`;

  const payload: Record<string, unknown> = {
    userId,
    title: sanitized.title,
    description: sanitized.description,
    priority: sanitized.priority,
    dueDate: sanitized.dueDate,
    completed: false,
    order: sanitized.order ?? Date.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (sanitized.category) payload.category = sanitized.category;
  if (sanitized.notes) payload.notes = sanitized.notes;
  if (sanitized.recurrence && sanitized.recurrence !== 'none') {
    payload.recurrence = sanitized.recurrence;
  }
  if (sanitized.pinned) payload.pinned = true;
  if (sanitized.archived) payload.archived = true;
  if (typeof sanitized.focusMinutes === 'number' && sanitized.focusMinutes > 0) {
    payload.focusMinutes = sanitized.focusMinutes;
  }

  try {
    await setDoc(doc(db, TASKS_COLLECTION, taskId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
  return taskId;
}

/**
 * Toggles the completion state of a task document in Firestore.
 */
export async function toggleTaskCompletionInFirestore(
  taskId: string,
  nextCompleted: boolean
): Promise<void> {
  const docPath = `${TASKS_COLLECTION}/${taskId}`;
  try {
    await updateDoc(doc(db, TASKS_COLLECTION, taskId), {
      completed: nextCompleted,
      completedAt: nextCompleted ? serverTimestamp() : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Toggles the pinned status of a task document in Firestore.
 */
export async function toggleTaskPinInFirestore(
  taskId: string,
  nextPinned: boolean
): Promise<void> {
  const docPath = `${TASKS_COLLECTION}/${taskId}`;
  try {
    await updateDoc(doc(db, TASKS_COLLECTION, taskId), {
      pinned: nextPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Toggles the archived status of a task document in Firestore.
 */
export async function toggleTaskArchiveInFirestore(
  taskId: string,
  nextArchived: boolean
): Promise<void> {
  const docPath = `${TASKS_COLLECTION}/${taskId}`;
  try {
    await updateDoc(doc(db, TASKS_COLLECTION, taskId), {
      archived: nextArchived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Logs focus/Pomodoro minutes onto a task document in Firestore.
 */
export async function logTaskFocusMinutesInFirestore(
  taskId: string,
  nextTotalMinutes: number
): Promise<void> {
  const docPath = `${TASKS_COLLECTION}/${taskId}`;
  const clamped = Math.max(0, Math.min(Math.round(nextTotalMinutes), 100000));
  try {
    await updateDoc(doc(db, TASKS_COLLECTION, taskId), {
      focusMinutes: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Updates editable fields on an existing task document in Firestore.
 */
export async function updateTaskInFirestore(
  taskId: string,
  updates: TaskDraft
): Promise<void> {
  const sanitized = sanitizeDraft(updates);
  if (!sanitized.title) {
    throw new Error('Task title is required.');
  }

  const docPath = `${TASKS_COLLECTION}/${taskId}`;
  const payload: Record<string, unknown> = {
    title: sanitized.title,
    description: sanitized.description,
    priority: sanitized.priority,
    dueDate: sanitized.dueDate,
    category: sanitized.category ?? deleteField(),
    notes: sanitized.notes ?? deleteField(),
    recurrence:
      sanitized.recurrence && sanitized.recurrence !== 'none'
        ? sanitized.recurrence
        : deleteField(),
    updatedAt: serverTimestamp(),
  };

  if (typeof sanitized.pinned === 'boolean') {
    payload.pinned = sanitized.pinned;
  }
  if (typeof sanitized.archived === 'boolean') {
    payload.archived = sanitized.archived;
  }

  try {
    await updateDoc(doc(db, TASKS_COLLECTION, taskId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Persists manual task ordering updates in a single batch write.
 */
export async function reorderTasksInFirestore(
  updates: { id: string; order: number }[]
): Promise<void> {
  if (updates.length === 0) return;

  try {
    const chunkSize = 450;
    for (let i = 0; i < updates.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = updates.slice(i, i + chunkSize);
      for (const item of chunk) {
        batch.update(doc(db, TASKS_COLLECTION, item.id), {
          order: Math.max(0, Math.min(Math.round(item.order), 9999999999999)),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, TASKS_COLLECTION);
  }
}

/**
 * Batch updates completion state for selected tasks.
 */
export async function batchUpdateTasksCompletionInFirestore(
  taskIds: string[],
  completed: boolean
): Promise<void> {
  if (taskIds.length === 0) return;
  try {
    const chunkSize = 450;
    for (let i = 0; i < taskIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const id of taskIds.slice(i, i + chunkSize)) {
        batch.update(doc(db, TASKS_COLLECTION, id), {
          completed,
          completedAt: completed ? serverTimestamp() : deleteField(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, TASKS_COLLECTION);
  }
}

/**
 * Batch assigns (or clears) category for selected tasks.
 */
export async function batchAssignCategoryInFirestore(
  taskIds: string[],
  category: string | null
): Promise<void> {
  if (taskIds.length === 0) return;
  const clean = category?.trim().slice(0, CATEGORY_MAX_LENGTH) || null;
  try {
    const chunkSize = 450;
    for (let i = 0; i < taskIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const id of taskIds.slice(i, i + chunkSize)) {
        batch.update(doc(db, TASKS_COLLECTION, id), {
          category: clean ?? deleteField(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, TASKS_COLLECTION);
  }
}

/**
 * Batch archives or unarchives selected tasks.
 */
export async function batchArchiveTasksInFirestore(
  taskIds: string[],
  archived: boolean
): Promise<void> {
  if (taskIds.length === 0) return;
  try {
    const chunkSize = 450;
    for (let i = 0; i < taskIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const id of taskIds.slice(i, i + chunkSize)) {
        batch.update(doc(db, TASKS_COLLECTION, id), {
          archived,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, TASKS_COLLECTION);
  }
}

/**
 * Deletes a single task document from Firestore.
 */
export async function deleteTaskInFirestore(taskId: string): Promise<void> {
  const docPath = `${TASKS_COLLECTION}/${taskId}`;
  try {
    await deleteDoc(doc(db, TASKS_COLLECTION, taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

/**
 * Atomically deletes multiple task documents in batches.
 */
export async function batchDeleteTasksInFirestore(
  taskIds: string[]
): Promise<void> {
  if (taskIds.length === 0) return;

  try {
    const chunkSize = 450;
    for (let i = 0; i < taskIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = taskIds.slice(i, i + chunkSize);
      for (const id of chunk) {
        batch.delete(doc(db, TASKS_COLLECTION, id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, TASKS_COLLECTION);
  }
}

/**
 * Atomically deletes all completed task documents in batches.
 */
export async function clearCompletedTasksInFirestore(
  taskIds: string[]
): Promise<void> {
  return batchDeleteTasksInFirestore(taskIds);
}

/**
 * Imports parsed JSON/CSV tasks into Firestore in batches.
 */
export async function importTasksToFirestore(
  userId: string,
  importedTasks: ParsedImportTask[]
): Promise<number> {
  if (importedTasks.length === 0) return 0;

  let createdCount = 0;
  try {
    const chunkSize = 450;
    const baseOrder = Date.now();

    for (let i = 0; i < importedTasks.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = importedTasks.slice(i, i + chunkSize);

      chunk.forEach((item, idx) => {
        const sanitized = sanitizeDraft(item);
        if (!sanitized.title) return;

        const taskId = createTaskId();
        const payload: Record<string, unknown> = {
          userId,
          title: sanitized.title,
          description: sanitized.description,
          priority: sanitized.priority,
          dueDate: sanitized.dueDate,
          completed: Boolean(item.completed),
          order: baseOrder + i + idx,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (item.completed) payload.completedAt = serverTimestamp();
        if (sanitized.category) payload.category = sanitized.category;
        if (sanitized.notes) payload.notes = sanitized.notes;
        if (sanitized.recurrence && sanitized.recurrence !== 'none') {
          payload.recurrence = sanitized.recurrence;
        }
        if (sanitized.pinned) payload.pinned = true;
        if (sanitized.archived) payload.archived = true;
        if (
          typeof sanitized.focusMinutes === 'number' &&
          sanitized.focusMinutes > 0
        ) {
          payload.focusMinutes = sanitized.focusMinutes;
        }

        batch.set(doc(db, TASKS_COLLECTION, taskId), payload);
        createdCount += 1;
      });

      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, TASKS_COLLECTION);
  }

  return createdCount;
}

/**
 * Migrates any legacy localStorage tasks into Firestore once upon sign-in.
 */
export async function migrateLegacyTasksToFirestore(
  userId: string,
  legacyTasks: Task[]
): Promise<void> {
  if (legacyTasks.length === 0) return;

  try {
    const chunkSize = 450;
    for (let i = 0; i < legacyTasks.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = legacyTasks.slice(i, i + chunkSize);

      for (const task of chunk) {
        const sanitized = sanitizeDraft({
          title: task.title || 'Untitled task',
          description: task.description || '',
          priority: task.priority,
          category: task.category,
          notes: task.notes,
          dueDate: task.dueDate || '',
        });
        if (!sanitized.title) continue;

        const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(task.id)
          ? task.id
          : createTaskId();

        const payload: Record<string, unknown> = {
          userId,
          title: sanitized.title,
          description: sanitized.description,
          priority: sanitized.priority,
          dueDate: sanitized.dueDate,
          completed: Boolean(task.completed),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (task.completed) payload.completedAt = serverTimestamp();
        if (sanitized.category) payload.category = sanitized.category;
        if (sanitized.notes) payload.notes = sanitized.notes;

        batch.set(doc(db, TASKS_COLLECTION, safeId), payload);
      }

      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, TASKS_COLLECTION);
  }
}

/* ============================================================================
   CUSTOM CATEGORIES FIRESTORE OPERATIONS
   ============================================================================ */

export function subscribeToUserCategories(
  userId: string,
  onCategories: (categories: CustomCategory[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const categoriesQuery = query(
    collection(db, CATEGORIES_COLLECTION),
    where('userId', '==', userId)
  );

  return onSnapshot(
    categoriesQuery,
    (snapshot) => {
      const next: CustomCategory[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data({ serverTimestamps: 'estimate' });
          const createdAt =
            data.createdAt instanceof Timestamp
              ? data.createdAt.toMillis()
              : Date.now();
          const name =
            typeof data.name === 'string'
              ? data.name.trim().slice(0, CATEGORY_MAX_LENGTH)
              : '';
          const color =
            typeof data.color === 'string' && HEX_COLOR_PATTERN.test(data.color)
              ? data.color
              : '#6366F1';
          return {
            id: docSnap.id,
            name,
            color,
            createdAt,
          };
        })
        .filter((cat) => cat.name.length > 0)
        .sort((a, b) => a.createdAt - b.createdAt);

      onCategories(next);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CATEGORIES_COLLECTION);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  );
}

export async function createCategoryInFirestore(
  userId: string,
  name: string,
  color: string
): Promise<void> {
  const cleanName = name.trim().slice(0, CATEGORY_MAX_LENGTH);
  if (!cleanName) {
    throw new Error('Category name is required.');
  }
  const safeColor = HEX_COLOR_PATTERN.test(color) ? color : '#6366F1';
  const categoryId = createTaskId();
  const docPath = `${CATEGORIES_COLLECTION}/${categoryId}`;

  try {
    await setDoc(doc(db, CATEGORIES_COLLECTION, categoryId), {
      userId,
      name: cleanName,
      color: safeColor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCategoryInFirestore(
  categoryId: string,
  name: string,
  color: string
): Promise<void> {
  const cleanName = name.trim().slice(0, CATEGORY_MAX_LENGTH);
  if (!cleanName) {
    throw new Error('Category name is required.');
  }
  const safeColor = HEX_COLOR_PATTERN.test(color) ? color : '#6366F1';
  const docPath = `${CATEGORIES_COLLECTION}/${categoryId}`;

  try {
    await updateDoc(doc(db, CATEGORIES_COLLECTION, categoryId), {
      name: cleanName,
      color: safeColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCategoryInFirestore(
  categoryId: string
): Promise<void> {
  const docPath = `${CATEGORIES_COLLECTION}/${categoryId}`;
  try {
    await deleteDoc(doc(db, CATEGORIES_COLLECTION, categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
