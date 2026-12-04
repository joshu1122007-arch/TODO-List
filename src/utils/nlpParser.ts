import { Priority, RecurrenceRule } from '../types/task';
import { formatDateToISO, getOffsetDateString, getTodayDateString } from './taskHelpers';

export interface ParsedQuickAdd {
  cleanedTitle: string;
  dueDate?: string;
  category?: string;
  priority?: Priority;
  recurrence?: RecurrenceRule;
  tokens: { label: string; kind: 'date' | 'category' | 'priority' | 'recurrence' }[];
}

const WEEKDAY_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

function nextWeekdayDate(targetDay: number): string {
  const now = new Date();
  const currentDay = now.getDay();
  let delta = (targetDay - currentDay + 7) % 7;
  if (delta === 0) delta = 7;
  now.setDate(now.getDate() + delta);
  return formatDateToISO(now);
}

/**
 * Parses natural-language shortcuts from a quick task title, such as:
 * "Pay rent tomorrow #Finance !high @monthly"
 */
export function parseQuickTaskInput(
  rawInput: string,
  availableCategories: string[]
): ParsedQuickAdd {
  let working = rawInput;
  let dueDate: string | undefined;
  let category: string | undefined;
  let priority: Priority | undefined;
  let recurrence: RecurrenceRule | undefined;
  const tokens: ParsedQuickAdd['tokens'] = [];

  // 1. Priority tokens: !high, !med, !medium, !low
  working = working.replace(
    /(?:^|\s)!(high|medium|med|low)\b/gi,
    (match, level: string) => {
      const norm = level.toLowerCase();
      if (norm === 'high') priority = Priority.High;
      else if (norm === 'low') priority = Priority.Low;
      else priority = Priority.Medium;
      tokens.push({ label: `Priority: ${priority}`, kind: 'priority' });
      return match.startsWith(' ') ? ' ' : '';
    }
  );

  // 2. Recurrence tokens: @daily, @weekdays, @weekly, @monthly
  working = working.replace(
    /(?:^|\s)@(daily|weekdays|weekly|monthly)\b/gi,
    (match, cadence: string) => {
      recurrence = cadence.toLowerCase() as RecurrenceRule;
      tokens.push({ label: `Repeats ${recurrence}`, kind: 'recurrence' });
      return match.startsWith(' ') ? ' ' : '';
    }
  );

  // 3. Category hashtag: #Work, #Personal, or custom category names without spaces
  working = working.replace(
    /(?:^|\s)#([a-zA-Z0-9_-]{1,40})\b/g,
    (match, tag: string) => {
      const matched = availableCategories.find(
        (cat) => cat.toLowerCase().replace(/\s+/g, '') === tag.toLowerCase() ||
          cat.toLowerCase() === tag.toLowerCase()
      );
      category = matched ?? tag.charAt(0).toUpperCase() + tag.slice(1);
      tokens.push({ label: `#${category}`, kind: 'category' });
      return match.startsWith(' ') ? ' ' : '';
    }
  );

  // 4. Date keywords: "next week", "today", "tomorrow", YYYY-MM-DD, or weekday names
  working = working.replace(
    /(?:^|\s)(next\s+week|today|tomorrow|\d{4}-\d{2}-\d{2}|(?:on\s+)?(?:mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?))(?=\s|$)/gi,
    (match, phrase: string) => {
      if (dueDate) return match; // Keep first detected date
      const clean = phrase.toLowerCase().replace(/^on\s+/, '').trim();
      if (clean === 'today') {
        dueDate = getTodayDateString();
      } else if (clean === 'tomorrow') {
        dueDate = getOffsetDateString(1);
      } else if (clean === 'next week') {
        dueDate = getOffsetDateString(7);
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
        dueDate = clean;
      } else if (clean in WEEKDAY_MAP) {
        dueDate = nextWeekdayDate(WEEKDAY_MAP[clean]);
      }

      if (dueDate) {
        tokens.push({ label: `Due ${dueDate}`, kind: 'date' });
        return match.startsWith(' ') ? ' ' : '';
      }
      return match;
    }
  );

  const cleanedTitle = working.replace(/\s{2,}/g, ' ').trim();

  return {
    cleanedTitle: cleanedTitle || rawInput.trim(),
    dueDate,
    category,
    priority,
    recurrence,
    tokens,
  };
}
