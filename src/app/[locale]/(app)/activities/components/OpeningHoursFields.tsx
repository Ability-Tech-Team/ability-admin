"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import SelectWrapper from "@/src/components/SelectWrapper";
import { checkDay, copyToAllDays, dayName, hasTimes } from "../openingHours";
import type { DayHours } from "../types";
import LabelledSwitch from "./LabelledSwitch";

type Props = {
  hours: DayHours[];
  onChange: (hours: DayHours[]) => void;
  /** Checks every day, once the user has tried to save. */
  checkAll: boolean;
};

const inputClass =
  "h-9 w-full rounded-lg border bg-white px-3 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400";

/** Each day's times. A day is checked once the user has left it. */
export default function OpeningHoursFields({ hours, onChange, checkAll }: Props) {
  const t = useTranslations("Activities.placeForm.hours");
  const locale = useLocale();
  const id = useId();
  const [copyFrom, setCopyFrom] = useState(0);
  const [touched, setTouched] = useState<ReadonlySet<number>>(new Set());
  const source = hours[copyFrom];

  function updateDay(day: number, change: Partial<DayHours>) {
    onChange(hours.map((item, index) => (index === day ? { ...item, ...change } : item)));
  }

  return (
    <>
      <p className="text-[11px] text-gray-500">{t("hint")}</p>
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor={`${id}-copy`} className="mb-1 block text-[11px] font-medium text-gray-700">
            {t("copyFrom")}
          </label>
          <SelectWrapper>
            <select
              id={`${id}-copy`}
              value={copyFrom}
              onChange={(e) => setCopyFrom(Number(e.target.value))}
              className={`${inputClass} min-w-[130px] appearance-none border-gray-200 pe-10`}
            >
              {hours.map((_, day) => (
                <option key={day} value={day}>
                  {dayName(day, locale)}
                </option>
              ))}
            </select>
          </SelectWrapper>
        </div>
        {/* A day without times would clear the others. */}
        <button
          type="button"
          onClick={() => onChange(copyToAllDays(hours, copyFrom))}
          disabled={!source.closed && !hasTimes(source)}
          className="h-9 rounded-lg border border-blue-500 px-3 text-[12px] font-medium text-blue-600 hover:bg-blue-50 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
        >
          {t("copyToAll")}
        </button>
      </div>

      {hours.map((item, day) => {
        const error = checkAll || touched.has(day) ? checkDay(item) : null;
        const errorId = `${id}-${day}-error`;
        return (
          <fieldset
            key={day}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setTouched((previous) => new Set(previous).add(day));
            }}
            className="min-w-0 rounded-lg border border-gray-200 px-3 pb-3"
          >
            <legend className="px-1 text-[11px] font-medium text-gray-700">{dayName(day, locale)}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["opens", "closes"] as const).map((field) => (
                <label key={field} className="block">
                  <span className="mb-1 block text-[11px] font-medium text-gray-700">{t(field)}</span>
                  <input
                    type="time"
                    value={item[field]}
                    onChange={(e) => updateDay(day, { [field]: e.target.value })}
                    disabled={item.closed}
                    aria-invalid={error !== null}
                    aria-describedby={error ? errorId : undefined}
                    className={`${inputClass} ${error ? "border-red-300" : "border-gray-200"}`}
                  />
                </label>
              ))}
            </div>
            {error && (
              <p id={errorId} className="mt-1 text-[10px] text-red-600">
                {t(error)}
              </p>
            )}
            <div className="mt-2">
              <LabelledSwitch checked={item.closed} onChange={(closed) => updateDay(day, { closed })} label={t("closed")} />
            </div>
          </fieldset>
        );
      })}
    </>
  );
}
