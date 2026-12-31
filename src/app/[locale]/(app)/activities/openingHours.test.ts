import { describe, expect, it } from "vitest";
import { checkDay, copyToAllDays, dayName, emptyWeek, hasTimes, isOpenAt, toEgyptTime } from "./openingHours";
import type { DayHours } from "./types";

const at = (hour: number, minute = 0) => hour * 60 + minute;
const day = (opens: string, closes: string, closed = false): DayHours => ({ opens, closes, closed });
const [SUNDAY, MONDAY, SATURDAY] = [0, 1, 6];

/** A week that is blank except for `days`. */
const week = (days: Record<number, DayHours>) => emptyWeek().map((blank, index) => days[index] ?? blank);

describe("checkDay", () => {
  it("accepts a full day, one that closes after midnight, a blank one and a closed one", () => {
    for (const hours of [day("10:00", "22:00"), day("18:00", "02:00"), day("", ""), day("10:00", "", true)]) {
      expect(checkDay(hours)).toBeNull();
    }
  });

  it("asks for both times", () => {
    expect(checkDay(day("10:00", ""))).toBe("bothTimes");
    expect(checkDay(day("", "22:00"))).toBe("bothTimes");
  });

  it("refuses equal times, which could mean all day or never", () => {
    expect(checkDay(day("10:00", "10:00"))).toBe("sameTimes");
  });
});

describe("hasTimes", () => {
  it("is false for blank, unfinished and closed days", () => {
    expect(hasTimes(day("10:00", "22:00"))).toBe(true);
    for (const hours of [day("", ""), day("10:00", ""), day("10:00", "22:00", true)]) {
      expect(hasTimes(hours)).toBe(false);
    }
  });
});

describe("isOpenAt", () => {
  it("is open from the opening minute until the closing one", () => {
    const hours = week({ [SUNDAY]: day("10:00", "22:00") });
    expect(isOpenAt(hours, { day: SUNDAY, minutes: at(9, 59) })).toBe(false);
    expect(isOpenAt(hours, { day: SUNDAY, minutes: at(10) })).toBe(true);
    expect(isOpenAt(hours, { day: SUNDAY, minutes: at(21, 59) })).toBe(true);
    expect(isOpenAt(hours, { day: SUNDAY, minutes: at(22) })).toBe(false);
    expect(isOpenAt(hours, { day: MONDAY, minutes: at(12) })).toBe(false);
  });

  it("stays open past midnight, from Saturday into Sunday too", () => {
    const hours = week({ [SATURDAY]: day("18:00", "02:00") });
    expect(isOpenAt(hours, { day: SATURDAY, minutes: at(23, 30) })).toBe(true);
    expect(isOpenAt(hours, { day: SUNDAY, minutes: at(1, 59) })).toBe(true);
    expect(isOpenAt(hours, { day: SUNDAY, minutes: at(2) })).toBe(false);
    expect(isOpenAt(hours, { day: SATURDAY, minutes: at(1) })).toBe(false);
  });

  it("keeps the night before open on a closed day", () => {
    const hours = week({ [SUNDAY]: day("18:00", "02:00"), [MONDAY]: day("10:00", "22:00", true) });
    expect(isOpenAt(hours, { day: MONDAY, minutes: at(1) })).toBe(true);
    expect(isOpenAt(hours, { day: MONDAY, minutes: at(12) })).toBe(false);
  });

  it("closes at midnight with 00:00", () => {
    const hours = week({ [SUNDAY]: day("10:00", "00:00") });
    expect(isOpenAt(hours, { day: SUNDAY, minutes: at(23, 59) })).toBe(true);
    expect(isOpenAt(hours, { day: MONDAY, minutes: 0 })).toBe(false);
  });

  it("is closed without times", () => {
    expect(isOpenAt(emptyWeek(), { day: SUNDAY, minutes: at(12) })).toBe(false);
  });
});

describe("toEgyptTime", () => {
  it("uses Cairo's day and clock, in winter and summer time", () => {
    // Tuesday 22:30 UTC is already Wednesday in Cairo.
    expect(toEgyptTime(new Date("2026-12-29T22:30:00Z"))).toEqual({ day: 3, minutes: at(0, 30) });
    expect(toEgyptTime(new Date("2026-07-05T09:00:00Z"))).toEqual({ day: SUNDAY, minutes: at(12) });
  });
});

describe("copyToAllDays", () => {
  it("copies the times and the closed switch, without sharing one object", () => {
    const copied = copyToAllDays(week({ [MONDAY]: day("10:00", "22:00", true) }), MONDAY);
    expect(copied).toHaveLength(7);
    expect(copied.every((hours) => hours.opens === "10:00" && hours.closes === "22:00" && hours.closed)).toBe(true);
    expect(copied[0]).not.toBe(copied[1]);
  });
});

describe("dayName", () => {
  it("starts the week on Sunday, in the page's language", () => {
    expect(dayName(SUNDAY, "en")).toBe("Sunday");
    expect(dayName(SATURDAY, "en")).toBe("Saturday");
    expect(dayName(SUNDAY, "ar")).toBe("الأحد");
  });
});
