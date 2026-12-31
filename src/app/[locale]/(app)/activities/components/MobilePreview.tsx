"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Placement } from "../types";

export type PreviewLanguage = "en" | "ar";

/** The app's own words follow the preview's language, not the page's, so they aren't in the page's catalog. */
const TAB_TEXT = {
  en: { internal: "Internal", external: "External" },
  ar: { internal: "داخلي", external: "خارجي" },
} as const;

const LANGUAGES = [
  { value: "en", label: "EN" },
  { value: "ar", label: "العربية" },
] as const;

export const choiceClass = (active: boolean) =>
  `rounded-md px-2 py-1 text-[11px] transition-colors ${
    active ? "bg-white font-medium text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
  }`;

type Props = {
  title: (language: PreviewLanguage) => string;
  children: (language: PreviewLanguage, tab: Placement) => React.ReactNode;
};

/** A phone showing the mobile app, in either language, on its Internal or External tab. */
export default function MobilePreview({ title, children }: Props) {
  const t = useTranslations("Activities");
  const [language, setLanguage] = useState<PreviewLanguage>("en");
  const [tab, setTab] = useState<Placement>("external");

  return (
    <aside aria-label={t("preview")} className="w-full shrink-0 self-start md:sticky md:top-3 md:w-[200px]">
      <p className="mb-1 text-[11px] font-medium text-gray-700">{t("preview")}</p>
      <div className="mb-1.5 flex gap-1 rounded-lg bg-slate-100 p-0.5">
        {LANGUAGES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            lang={value}
            aria-pressed={language === value}
            onClick={() => setLanguage(value)}
            className={choiceClass(language === value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        lang={language}
        dir={language === "ar" ? "rtl" : "ltr"}
        className="overflow-hidden rounded-2xl border-[3px] border-slate-900 bg-slate-100 shadow-md"
      >
        <p className="truncate bg-slate-900 px-3 py-2.5 text-center text-[12px] font-semibold text-white">
          {title(language)}
        </p>
        <div className="flex flex-col gap-2.5 p-2.5">
          <div className="flex gap-1">
            {(["internal", "external"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
                className={choiceClass(tab === value)}
              >
                {TAB_TEXT[language][value]}
              </button>
            ))}
          </div>
          {children(language, tab)}
        </div>
      </div>
    </aside>
  );
}
