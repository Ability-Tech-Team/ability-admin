"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ATTACHMENTS_FIELD_KEY, type RentalFieldType, type RentalSettings } from "@/src/services/rentalSettings";
import { flagValue } from "../utils";

type PreviewLanguage = "en" | "ar";

/**
 * The phone's own words, in the language previewed rather than the page's: the community app shows
 * the form in its user's language, whichever the admin reads.
 */
const PHONE_TEXT: Record<
  PreviewLanguage,
  {
    title: string;
    section: string;
    continue: string;
    faceId: string;
    passport: string;
    front: string;
    back: string;
    types: Record<RentalFieldType, string>;
  }
> = {
  en: {
    title: "Rental request",
    section: "Tenant details",
    continue: "Continue",
    faceId: "Face ID verification is required",
    passport: "For a passport, attach the photo page instead.",
    front: "National ID — front",
    back: "National ID — back",
    types: {
      text: "Text",
      number: "Number",
      date: "Date",
      dropdown: "Choose",
      single_choice: "Choose one",
      attachment: "Choose file",
      mixed: "+ Add",
    },
  },
  ar: {
    title: "طلب إيجار",
    section: "بيانات المستأجر",
    continue: "متابعة",
    faceId: "التحقق ببصمة الوجه مطلوب",
    passport: "بدلًا من ذلك: صفحة صورة جواز السفر",
    front: "البطاقة الشخصية — الوجه الأمامي",
    back: "البطاقة الشخصية — الوجه الخلفي",
    types: {
      text: "نص",
      number: "رقم",
      date: "تاريخ",
      dropdown: "اختر",
      single_choice: "اختر واحدًا",
      attachment: "إرفاق ملف",
      mixed: "+ إضافة",
    },
  },
};

type Props = {
  settings: RentalSettings;
  projectName: string | null;
};

/** How the community app shows the form, as configured, in English or Arabic. */
export default function FormPreview({ settings, projectName }: Props) {
  const t = useTranslations("RentalConfiguration.preview");
  const [language, setLanguage] = useState<PreviewLanguage>("en");
  const text = PHONE_TEXT[language];
  const fields = settings.fields.filter((field) => flagValue(settings, field, "isEnabled"));

  return (
    <aside aria-label={t("title")} className="w-64 max-w-full shrink-0">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <p className="text-[12px] font-semibold text-gray-800">{t("title")}</p>
          <p className="text-[10px] text-gray-400">{t("subtitle")}</p>
        </div>
        <div role="group" aria-label={t("language")} className="flex rounded-lg bg-gray-100 p-0.5">
          {(["en", "ar"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={language === option}
              onClick={() => setLanguage(option)}
              className={`rounded-md px-2 py-1 text-[10px] font-semibold ${
                language === option ? "bg-white text-blue-600 shadow-sm" : "text-gray-400"
              }`}
            >
              {option.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div className="h-[36rem] rounded-3xl bg-slate-950 p-2 shadow-xl" aria-hidden="true">
        <div
          dir={language === "ar" ? "rtl" : "ltr"}
          lang={language}
          className="flex h-full flex-col overflow-hidden rounded-[1.25rem] bg-slate-50"
        >
          <div className="bg-slate-900 px-4 pt-3 pb-4 text-white">
            <div className="mb-4 flex justify-between text-[8px]" dir="ltr">
              <span>9:41</span>
              <span>●●●</span>
            </div>
            <div className="text-center text-[13px]">{text.title}</div>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            <div>
              <div className="text-[11px] font-semibold text-slate-900">{text.section}</div>
              {projectName && <div className="mt-0.5 text-[8px] text-slate-400">{projectName}</div>}
            </div>
            {fields.map((field) => {
              const label = language === "ar" ? field.arLabel : field.enLabel;
              const required = flagValue(settings, field, "isRequired");
              if (field.key === ATTACHMENTS_FIELD_KEY) {
                return (
                  <div key={field.key} className="space-y-1 rounded-lg border border-slate-200 bg-slate-100 p-2 text-[9px] text-slate-700">
                    <p className="font-medium">{label}</p>
                    {[text.front, text.back].map((slot) => (
                      <p key={slot} className="rounded-md border border-slate-200 bg-white px-2 py-1">
                        {slot}
                        {required && " *"}
                      </p>
                    ))}
                    <p>{text.passport}</p>
                  </div>
                );
              }
              return (
                <div key={field.key}>
                  <div className="mb-1 text-[8px] font-medium text-slate-600">
                    {label}
                    {required && <span className="text-red-500"> *</span>}
                  </div>
                  <div className="flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2 text-[8px] text-slate-300">
                    {text.types[field.type]}
                  </div>
                </div>
              );
            })}
            {settings.faceIdEnabled && (
              <div className="rounded-lg border border-amber-100 bg-amber-50 p-2 text-[8px] text-amber-700">{text.faceId}</div>
            )}
          </div>
          <div className="p-3">
            <div className="flex h-9 items-center justify-center rounded-lg bg-blue-600 text-[9px] font-semibold text-white">
              {text.continue}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
