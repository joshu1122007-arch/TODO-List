import {
  CATEGORY_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  DUE_DATE_PATTERN,
  NOTES_MAX_LENGTH,
  Priority,
  RecurrenceRule,
  TaskDraft,
  TITLE_MAX_LENGTH,
} from '../types/task';

export interface ParsedImportTask extends TaskDraft {
  completed: boolean;
  sourceLine?: number;
}

export interface ImportParseResult {
  tasks: ParsedImportTask[];
  skippedCount: number;
  format: 'json' | 'csv';
}

const VALID_PRIORITIES = new Set<string>(Object.values(Priority));
const VALID_RECURRENCES = new Set<string>([
  'none',
  'daily',
  'weekdays',
  'weekly',
  'monthly',
]);

function normalizePriority(raw: unknown): Priority {
  if (typeof raw === 'string') {
    const match = Object.values(Priority).find(
      (p) => p.toLowerCase() === raw.trim().toLowerCase()
    );
    if (match) return match;
  }
  return Priority.Medium;
}

function normalizeRecurrence(raw: unknown): RecurrenceRule | undefined {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (clean !== 'none' && VALID_RECURRENCES.has(clean)) {
      return clean as RecurrenceRule;
    }
  }
  return undefined;
}

function normalizeDueDate(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (DUE_DATE_PATTERN.test(trimmed)) return trimmed;
  // Attempt ISO timestamp truncation if YYYY-MM-DDTHH...
  const isoPrefix = trimmed.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoPrefix)) return isoPrefix;
  return '';
}

function normalizeCategory(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, CATEGORY_MAX_LENGTH);
  return trimmed || undefined;
}

function stripFormulaEscape(value: string): string {
  // Reverse CSV export formula neutralization if present (e.g., `'=SUM(...)`)
  if (value.startsWith("'") && /^[=+\-@\t\r]/.test(value.slice(1))) {
    return value.slice(1);
  }
  return value;
}

/**
 * RFC 4180 compliant CSV parser handling quoted newlines and escaped quotes.
 */
function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

function sanitizeImportedObject(raw: Record<string, unknown>): ParsedImportTask | null {
  const rawTitle =
    typeof raw.title === 'string'
      ? raw.title
      : typeof raw.name === 'string'
        ? raw.name
        : '';
  const title = rawTitle.trim().slice(0, TITLE_MAX_LENGTH);
  if (!title) return null;

  const description =
    typeof raw.description === 'string'
      ? raw.description.trim().slice(0, DESCRIPTION_MAX_LENGTH)
      : '';

  const notes =
    typeof raw.notes === 'string' && raw.notes.trim().length > 0
      ? raw.notes.slice(0, NOTES_MAX_LENGTH)
      : undefined;

  const priority = VALID_PRIORITIES.has(String(raw.priority))
    ? (raw.priority as Priority)
    : normalizePriority(raw.priority);

  const category = normalizeCategory(raw.category);
  const dueDate = normalizeDueDate(raw.dueDate);
  const recurrence = normalizeRecurrence(raw.recurrence);
  const pinned = Boolean(raw.pinned);
  const archived = Boolean(raw.archived);
  const completed = Boolean(raw.completed);
  const focusMinutes =
    typeof raw.focusMinutes === 'number' &&
    Number.isFinite(raw.focusMinutes) &&
    raw.focusMinutes >= 0
      ? Math.min(Math.round(raw.focusMinutes), 100000)
      : undefined;

  return {
    title,
    description,
    notes,
    priority,
    category,
    dueDate,
    recurrence,
    pinned: pinned || undefined,
    archived: archived || undefined,
    focusMinutes,
    completed,
  };
}

/**
 * Parses an uploaded JSON or CSV backup file into validated ParsedImportTask items.
 */
export function parseImportedTasksFile(
  fileName: string,
  content: string
): ImportParseResult {
  const lower = fileName.toLowerCase();
  const trimmed = content.trim();

  if (lower.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Invalid JSON file. Please check the file formatting.');
    }

    const rawList = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { tasks?: unknown }).tasks)
        ? (parsed as { tasks: unknown[] }).tasks
        : null;

    if (!rawList) {
      throw new Error('JSON must be an array of tasks or a Taskflow export object.');
    }

    const tasks: ParsedImportTask[] = [];
    let skippedCount = 0;

    for (const entry of rawList) {
      if (typeof entry !== 'object' || entry === null) {
        skippedCount += 1;
        continue;
      }
      const normalized = sanitizeImportedObject(entry as Record<string, unknown>);
      if (normalized) {
        tasks.push(normalized);
      } else {
        skippedCount += 1;
      }
    }

    return { tasks, skippedCount, format: 'json' };
  }

  // CSV parsing
  const rows = parseCsvRows(content);
  if (rows.length < 2) {
    throw new Error('CSV file must include a header row and at least one task row.');
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const colIndex = (candidates: string[]) =>
    headers.findIndex((h) => candidates.includes(h));

  const idxTitle = colIndex(['title', 'task', 'name']);
  if (idxTitle === -1) {
    throw new Error('CSV must include a "Title" column.');
  }

  const idxDesc = colIndex(['description', 'summary']);
  const idxNotes = colIndex(['notes', 'checklist']);
  const idxPriority = colIndex(['priority']);
  const idxCategory = colIndex(['category', 'tag']);
  const idxDueDate = colIndex(['due date', 'duedate', 'due']);
  const idxStatus = colIndex(['status', 'completed']);
  const idxRecurrence = colIndex(['recurrence', 'repeat']);
  const idxPinned = colIndex(['pinned']);
  const idxArchived = colIndex(['archived']);
  const idxFocus = colIndex(['focus minutes', 'focusminutes']);

  const tasks: ParsedImportTask[] = [];
  let skippedCount = 0;

  for (let r = 1; r < rows.length; r += 1) {
    const cells = rows[r];
    const get = (idx: number) =>
      idx >= 0 && idx < cells.length ? stripFormulaEscape(cells[idx]) : '';

    const statusRaw = get(idxStatus).trim().toLowerCase();
    const isCompleted =
      statusRaw === 'completed' || statusRaw === 'true' || statusRaw === 'done';

    const focusRaw = Number(get(idxFocus));

    const item = sanitizeImportedObject({
      title: get(idxTitle),
      description: get(idxDesc),
      notes: get(idxNotes),
      priority: get(idxPriority),
      category: get(idxCategory),
      dueDate: get(idxDueDate),
      recurrence: get(idxRecurrence),
      pinned: get(idxPinned).trim().toLowerCase() === 'true',
      archived: get(idxArchived).trim().toLowerCase() === 'true',
      focusMinutes: Number.isFinite(focusRaw) ? focusRaw : undefined,
      completed: isCompleted,
    });

    if (item) {
      item.sourceLine = r + 1;
      tasks.push(item);
    } else {
      skippedCount += 1;
    }
  }

  return { tasks, skippedCount, format: 'csv' };
}
