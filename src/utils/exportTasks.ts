import { Task } from '../types/task';
import { getTodayDateString } from './taskHelpers';

/**
 * Prevents spreadsheet formula injection when CSV files are opened in
 * Excel or Google Sheets by prefixing leading formula trigger characters.
 */
function neutralizeCsvFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Escapes a single cell value according to RFC 4180 CSV rules.
 */
function escapeCsvCell(rawValue: string): string {
  const safeValue = neutralizeCsvFormula(rawValue);
  if (/[",\r\n]/.test(safeValue)) {
    return `"${safeValue.replace(/"/g, '""')}"`;
  }
  return safeValue;
}

/**
 * Triggers a client-side file download for generated text content.
 */
function triggerFileDownload(
  content: string,
  mimeType: string,
  filename: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Exports tasks as a formatted JSON backup file.
 */
export function exportTasksAsJSON(tasks: Task[]): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    totalTasks: tasks.length,
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      priority: task.priority,
      category: task.category ?? null,
      notes: task.notes ?? null,
      dueDate: task.dueDate || null,
      recurrence: task.recurrence ?? 'none',
      pinned: Boolean(task.pinned),
      archived: Boolean(task.archived),
      focusMinutes: task.focusMinutes ?? 0,
      completed: task.completed,
      completedAt: task.completedAt ? new Date(task.completedAt).toISOString() : null,
      createdAt: new Date(task.createdAt).toISOString(),
    })),
  };

  const json = JSON.stringify(payload, null, 2);
  const filename = `taskflow-tasks-${getTodayDateString()}.json`;
  triggerFileDownload(json, 'application/json;charset=utf-8', filename);
}

/**
 * Exports tasks as an RFC 4180 CSV file with UTF-8 BOM for spreadsheet compatibility.
 */
export function exportTasksAsCSV(tasks: Task[]): void {
  const headers = [
    'ID',
    'Title',
    'Description',
    'Notes',
    'Priority',
    'Category',
    'Due Date',
    'Recurrence',
    'Pinned',
    'Archived',
    'Focus Minutes',
    'Status',
    'Completed At',
    'Created At',
  ];

  const rows = tasks.map((task) => [
    escapeCsvCell(task.id),
    escapeCsvCell(task.title),
    escapeCsvCell(task.description),
    escapeCsvCell(task.notes ?? ''),
    escapeCsvCell(task.priority),
    escapeCsvCell(task.category ?? ''),
    escapeCsvCell(task.dueDate),
    escapeCsvCell(task.recurrence ?? 'none'),
    escapeCsvCell(task.pinned ? 'true' : 'false'),
    escapeCsvCell(task.archived ? 'true' : 'false'),
    escapeCsvCell(String(task.focusMinutes ?? 0)),
    escapeCsvCell(task.completed ? 'Completed' : 'Active'),
    escapeCsvCell(task.completedAt ? new Date(task.completedAt).toISOString() : ''),
    escapeCsvCell(new Date(task.createdAt).toISOString()),
  ]);

  const csvLines = [headers.join(','), ...rows.map((row) => row.join(','))];
  const csvContent = `\uFEFF${csvLines.join('\r\n')}`;
  const filename = `taskflow-tasks-${getTodayDateString()}.csv`;

  triggerFileDownload(csvContent, 'text/csv;charset=utf-8', filename);
}
