import type { Lang } from '@/i18n/config';

/**
 * Opening hours as data, plus the one formatter that turns them into the
 * footer's "Mon – Fri 8:00 – 18:00" rows.
 *
 * Kept out of the server module on purpose: the shape is a plain value, so it
 * can be formatted anywhere and unit-tested without a network call.
 */

/** Minutes from midnight. `close: null` means Google reported no closing time. */
export type HourRange = { open: number; close: number | null };

/** `day` follows JS/Google convention: 0 = Sunday. */
export type DayHours = { day: number; ranges: HourRange[] };

export type HoursRow = {
  label: string;
  /** The whole day on one line, "9:00 – 14:00, 17:00 – 20:00" or "Closed": what rows are grouped by. */
  value: string;
  /**
   * The day in order, to show one under another: open, a break, open again
   * (9:00 – 14:00, closed 14:00 – 17:00, 17:00 – 20:00). Closed all day is one
   * `closed` segment.
   */
  segments?: HoursSegment[];
  /**
   * Days in the row that open later than the times shown, and otherwise keep
   * the same hours ("Saturday from 10:00"), so a later start doesn't take a row
   * of its own.
   */
  notes?: string[];
};

type Labels = {
  closed: string;
  allDay: string;
  /**
   * "{day} from {time}". Given, a day that differs only in when it opens joins
   * the row of the days around it, with this note; left out, it keeps its own row.
   */
  opensLater?: string;
};

export type HoursSegment = { kind: 'open' | 'break' | 'closed'; time: string };

/** "8:00", "18:30" — no leading zero on the hour, matching the printed sign. */
function formatMinutes(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  return `${hour}:${String(minute).padStart(2, '0')}`;
}

const byOpening = (ranges: HourRange[]) => [...ranges].sort((a, b) => a.open - b.open);

function formatSpans(ranges: HourRange[], labels: Labels): string[] {
  if (ranges.length === 0) return [labels.closed];
  return byOpening(ranges).map((range) =>
    range.close === null ? labels.allDay : `${formatMinutes(range.open)} – ${formatMinutes(range.close)}`,
  );
}

function formatRanges(ranges: HourRange[], labels: Labels): string {
  return formatSpans(ranges, labels).join(', ');
}

/** Each span it's open, with a break between two that don't meet. */
function formatSegments(ranges: HourRange[], labels: Labels): HoursSegment[] {
  if (ranges.length === 0) return [{ kind: 'closed', time: labels.closed }];
  const sorted = byOpening(ranges);
  const spans = formatSpans(sorted, labels);
  return sorted.flatMap((range, i): HoursSegment[] => {
    const next = sorted[i + 1];
    const gap = next && range.close !== null && next.open > range.close
      ? [{ kind: 'break' as const, time: `${formatMinutes(range.close)} – ${formatMinutes(next.open)}` }]
      : [];
    return [{ kind: 'open', time: spans[i] }, ...gap];
  });
}

/**
 * Weekday name in the active locale. A run of days is abbreviated so the row
 * stays short ("Mon – Fri"); a day standing alone is spelled out ("Saturday"),
 * which is how the printed hours read.
 */
function dayName(day: number, lang: Lang, style: 'short' | 'long'): string {
  // 2024-01-07 was a Sunday, so +day lands on the weekday we want.
  const reference = new Date(Date.UTC(2024, 0, 7 + day));
  const name = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'es-ES', {
    weekday: style,
    timeZone: 'UTC',
  }).format(reference);
  // Spanish weekdays are lower-case and the short form carries a full stop.
  return name.charAt(0).toUpperCase() + name.slice(1).replace(/\.$/, '');
}

/** The same spans, except perhaps when the first one opens. */
function differsOnlyInOpening(a: HourRange[], b: HourRange[]): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  const [x, y] = [byOpening(a), byOpening(b)];
  return x.every((range, i) => range.close === y[i].close && (i === 0 || range.open === y[i].open));
}

/**
 * Collapses seven days into the fewest rows: consecutive days sharing the same
 * hours become one "Mon – Fri" row, and the week starts on Monday rather than
 * Google's Sunday. With `labels.opensLater`, a day that only opens at another
 * time joins the row too, and says so in the row's notes ("Mon – Sat",
 * "Saturday from 10:00").
 */
export function groupOpeningHours(days: DayHours[], lang: Lang, labels: Labels): HoursRow[] {
  const mondayFirst = [1, 2, 3, 4, 5, 6, 0]
    .map((day) => days.find((entry) => entry.day === day))
    .filter((entry): entry is DayHours => entry !== undefined);
  if (mondayFirst.length === 0) return [];

  const rows: HoursRow[] = [];
  let runStart = mondayFirst[0];
  let runEnd = mondayFirst[0];
  let runValue = formatRanges(runStart.ranges, labels);
  let notes: string[] = [];

  const push = () => {
    const label =
      runStart.day === runEnd.day
        ? dayName(runStart.day, lang, 'long')
        : `${dayName(runStart.day, lang, 'short')} – ${dayName(runEnd.day, lang, 'short')}`;
    rows.push({
      label,
      value: runValue,
      segments: formatSegments(runStart.ranges, labels),
      ...(notes.length ? { notes } : {}),
    });
  };

  for (const entry of mondayFirst.slice(1)) {
    const value = formatRanges(entry.ranges, labels);
    if (value === runValue) {
      runEnd = entry;
      continue;
    }
    if (labels.opensLater && differsOnlyInOpening(runStart.ranges, entry.ranges)) {
      runEnd = entry;
      notes.push(
        labels.opensLater
          .replace('{day}', dayName(entry.day, lang, 'long'))
          .replace('{time}', formatMinutes(byOpening(entry.ranges)[0].open)),
      );
      continue;
    }
    push();
    runStart = entry;
    runEnd = entry;
    runValue = value;
    notes = [];
  }
  push();

  return rows;
}
