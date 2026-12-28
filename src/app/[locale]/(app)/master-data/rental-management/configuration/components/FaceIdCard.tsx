"use client";

import { useTranslations } from "next-intl";

type Props = {
  enabled: boolean;
  disabled: boolean;
  onChange: (enabled: boolean) => void;
};

/** Whether the community app takes a face photo with each rental request, to match it with the ID. */
export default function FaceIdCard({ enabled, disabled, onChange }: Props) {
  const t = useTranslations("RentalConfiguration.faceId");

  return (
    <section className="rounded-xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-semibold text-gray-900">{t("title")}</h3>
          <p className="mt-1 text-[12px] text-gray-600">{t("description")}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={t("title")}
          disabled={disabled}
          onClick={() => onChange(!enabled)}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg px-2 py-1 text-[12px] font-medium text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span
            aria-hidden="true"
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${enabled ? "bg-blue-600" : "bg-gray-300"}`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                enabled ? "ltr:translate-x-[18px] rtl:-translate-x-[18px]" : "ltr:translate-x-[2px] rtl:-translate-x-[2px]"
              }`}
            />
          </span>
          <span aria-hidden="true">{t(enabled ? "on" : "off")}</span>
        </button>
      </div>
      {enabled && (
        <p className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-3 text-[12px] text-gray-600">{t("note")}</p>
      )}
    </section>
  );
}
