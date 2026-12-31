"use client";

import { useTranslations } from "next-intl";
import type { ActivitiesTab } from "../types";

type Props = {
  tab: ActivitiesTab;
  onChange: (tab: ActivitiesTab) => void;
  /** Only the counts the API has given. */
  counts: Partial<Record<ActivitiesTab, number>>;
};

const TABS = ["categories", "places", "displayOrder"] as const;

export default function ActivitiesTabs({ tab: current, onChange, counts }: Props) {
  const t = useTranslations("Activities");

  return (
    <div className="flex items-center gap-0.5 overflow-x-auto px-5 py-0.5">
      {TABS.map((tab) => {
        const active = tab === current;
        const count = counts[tab];
        return (
          <button
            key={tab}
            type="button"
            onClick={() => onChange(tab)}
            aria-current={active ? "true" : undefined}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11.5px] font-medium transition-all ${
              active
                ? "bg-white text-gray-900 shadow-[0_4px_8px_-2px_rgba(0,0,0,0.1)] ring-1 ring-gray-200"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {t(`tabs.${tab}`)}
            {count !== undefined && (
              <span
                className={`rounded-full px-1.5 py-1 text-[10.5px] font-medium leading-none ${
                  active ? "bg-blue-50 text-blue-600" : "bg-[#e2e8f0] text-gray-500"
                }`}
              >
                {count.toLocaleString()}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
