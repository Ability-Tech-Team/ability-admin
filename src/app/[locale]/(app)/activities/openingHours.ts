import type { DayHours } from "./types";

/**
 * A place's opening hours: seven days from Sunday, in Egypt time. A closing time earlier than the
 * opening time is on the next day. A day without times counts as closed.
 */

const DAYS = 7;
const MINUTES_IN_DAY = 24 * 60;

export function emptyWeek(): DayHours[] {
  return Array.from({ length: DAYS }, () => ({ opens: "", closes: "", closed: false }));
}

/** `HH:mm` in minutes, or null when it isn't a time. */
function toMinutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export type DayHoursError = "bothTimes" | "sameTimes";

export function checkDay({ opens, closes, closed }: DayHours): DayHoursError | null {
  if (closed || (!opens && !closes)) return null;
  const from = toMinutes(opens);
  const to = toMinutes(closes);
  if (from === null || to === null) return "bothTimes";
  return from === to ? "sameTimes" : null;
}

/** The day's times in minutes, `to` past midnight when it closes the next day; null when closed. */
function openRange(day: DayHours | undefined): { from: number; to: number } | null {
  if (!day || day.closed || checkDay(day)) return null;
  const from = toMinutes(day.opens);
  const to = toMinutes(day.closes);
  if (from === null || to === null) return null;
  return { from, to: to < from ? to + MINUTES_IN_DAY : to };
}

/** Whether the day has times to show, or to copy to other days. */
export function hasTimes(day: DayHours): boolean {
  return openRange(day) !== null;
}

/** A moment in Egypt: the day (0 is Sunday) and the minutes since its midnight. */
export type EgyptTime = { day: number; minutes: number };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const egyptClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Cairo",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function toEgyptTime(date: Date): EgyptTime {
  const parts = Object.fromEntries(egyptClock.formatToParts(date).map(({ type, value }) => [type, value]));
  return { day: WEEKDAYS.indexOf(parts.weekday), minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** Open from its opening minute until its closing one, also after midnight from the day before. */
export function isOpenAt(hours: readonly DayHours[], { day, minutes }: EgyptTime): boolean {
  const today = openRange(hours[day]);
  if (today && minutes >= today.from && minutes < today.to) return true;
  const yesterday = openRange(hours[(day + DAYS - 1) % DAYS]);
  return yesterday !== null && minutes + MINUTES_IN_DAY < yesterday.to;
}

/** Every day gets the hours of day `from`. */
export function copyToAllDays(hours: readonly DayHours[], from: number): DayHours[] {
  return hours.map(() => ({ ...hours[from] }));
}

export function dayName(day: number, locale: string): string {
  // 2023-01-01 was a Sunday.
  return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(Date.UTC(2023, 0, 1 + day));
}

export function formatTime(time: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(
    Date.UTC(2023, 0, 1, 0, toMinutes(time) ?? 0),
  );
}
