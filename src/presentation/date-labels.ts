import type { Album, TimelineBucket } from "../domain/album";

// Household-facing date labels. The Immich client maps responses to domain
// values (ISO dates and numbers); screens format them here.

export const shortMonthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec"
];
export const shortWeekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// "Thu 1 Oct 2026" for a bucket starting 2026-10-01; the raw value if it is
// not a recognisable date.
export function formatTimelineBucketLabel(bucket: Pick<TimelineBucket, "timeBucket">): string {
  const value = bucket.timeBucket;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);

  if (!match) {
    return value;
  }

  const year = match[1];
  const month = Number(match[2]);
  const day = Number(match[3]);
  const monthName = shortMonthNames[month - 1];

  if (!year || !monthName || !Number.isFinite(day)) {
    return value;
  }

  return `${formatShortWeekday(value)} ${day} ${monthName} ${year}`;
}

// The four-digit year a bucket starts in, or "" when unknown.
export function formatTimelineBucketYear(bucket: Pick<TimelineBucket, "timeBucket">): string {
  const match = /^(\d{4})/.exec(bucket.timeBucket);

  return match?.[1] || "";
}

export function formatShortWeekday(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return shortWeekdayNames[date.getUTCDay()] || "";
}

// When an album's photos were taken: "Mar 2024", "Mar–Jun 2024" or
// "2022–2024", or "" for an empty album. Reads Immich's local calendar dates
// as text, so the TV's time zone never shifts a month.
export function formatAlbumDateRange(album: Pick<Album, "endDate" | "startDate">): string {
  const start = readYearMonth(album.startDate);
  const end = readYearMonth(album.endDate);

  if (!start || !end) {
    return start ? formatYearMonth(start) : end ? formatYearMonth(end) : "";
  }

  // Immich sends the earliest and latest dates; put them in order regardless.
  const [first, last] = start.key <= end.key ? [start, end] : [end, start];

  if (first.year !== last.year) {
    return `${first.year}–${last.year}`;
  }

  if (first.month === last.month) {
    return formatYearMonth(first);
  }

  return `${shortMonthNames[first.month - 1]}–${shortMonthNames[last.month - 1]} ${first.year}`;
}

type YearMonth = { key: string; month: number; year: string };

function readYearMonth(value: string | null): YearMonth | null {
  const match = value ? /^(\d{4})-(\d{2})/.exec(value) : null;
  const month = match ? Number(match[2]) : 0;

  return match && month >= 1 && month <= 12
    ? { key: `${match[1]}-${match[2]}`, month, year: match[1]! }
    : null;
}

function formatYearMonth(value: YearMonth): string {
  return `${shortMonthNames[value.month - 1]} ${value.year}`;
}
