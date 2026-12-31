"use client";

import { useTranslations } from "next-intl";
import { useEgyptTime } from "../hooks/useEgyptTime";
import { formatTime, hasTimes, isOpenAt } from "../openingHours";
import type { PlaceFormValues, PlaceOffer } from "../types";
import { isCallNumber, isMapLink, isShownIn } from "../utils";
import MobilePreview, { type PreviewLanguage } from "./MobilePreview";

/** The mobile app's words, in the preview's own language (see `MobilePreview`). */
const APP_TEXT = {
  en: {
    placeholder: "Place preview",
    openNow: "Open now",
    closed: "Closed",
    offers: "Offers",
    openingHours: "Opening hours",
    call: (name: string) => `Call ${name}`,
    viewOnMap: "View on map",
  },
  ar: {
    placeholder: "معاينة المكان",
    openNow: "مفتوح الآن",
    closed: "مغلق",
    offers: "العروض",
    openingHours: "ساعات العمل",
    call: (name: string) => `اتصل بـ ${name}`,
    viewOnMap: "عرض على الخريطة",
  },
} as const;

type Props = {
  form: PlaceFormValues;
  /** The picked or saved logo; null shows the name's first letters. */
  logoUrl: string | null;
  offers: PlaceOffer[];
};

/**
 * How the place looks in the mobile app now, with today's hours, as the form is filled in. Its
 * buttons do nothing.
 */
export default function PlacePreview({ form, logoUrl, offers }: Props) {
  const t = useTranslations("Activities.placeForm");
  const now = useEgyptTime();
  const open = now !== null && isOpenAt(form.hours, now);
  const today = now && form.hours[now.day];
  const nameOf = (language: PreviewLanguage) =>
    (language === "ar" ? form.nameAr : form.nameEn).trim() || APP_TEXT[language].placeholder;

  return (
    <MobilePreview title={nameOf}>
      {(language, tab) => {
        const text = APP_TEXT[language];
        const name = nameOf(language);
        return (
          <>
            {/* For the admin, so in the page's language. */}
            {!isShownIn(form, tab) && (
              <p dir="auto" className="rounded bg-amber-100 px-2 py-1.5 text-[10.5px] text-amber-900">
                {t("notVisible")}
              </p>
            )}
            <div className="flex items-center gap-2 text-[11px] text-gray-800">
              {logoUrl ? (
                <span
                  aria-hidden="true"
                  className="h-8 w-8 rounded-lg bg-white bg-cover bg-center"
                  style={{ backgroundImage: `url(${JSON.stringify(logoUrl)})` }}
                />
              ) : (
                <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center">
                  {[...name].slice(0, 2).join("")}
                </span>
              )}
              {open ? text.openNow : text.closed}
            </div>
            {form.description.trim() && (
              <p dir="auto" className="line-clamp-4 whitespace-pre-line wrap-break-word text-[11px] text-gray-700">
                {form.description.trim()}
              </p>
            )}
            {offers.length > 0 && (
              <div className="rounded-lg bg-white px-2 py-1.5 text-[11px] text-gray-800">
                <p className="mb-1 font-semibold">{text.offers}</p>
                <ul className="flex gap-1.5 overflow-x-auto pb-1">
                  {offers.map((offer) => {
                    // A newly picked image replaces the saved one, even while it can't be used.
                    const imageUrl = offer.image ? offer.previewUrl : offer.savedUrl;
                    return (
                      <li key={offer.key} className="w-20 shrink-0 overflow-hidden rounded-md bg-slate-100 text-center">
                        {imageUrl && (
                          <span
                            aria-hidden="true"
                            className="block h-12 bg-cover bg-center"
                            style={{ backgroundImage: `url(${JSON.stringify(imageUrl)})` }}
                          />
                        )}
                        <span className={`block truncate px-1 text-[10px] ${imageUrl ? "py-1" : "py-4"}`}>
                          {(language === "ar" ? offer.titleAr : offer.titleEn).trim() || "—"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <div className="rounded-lg bg-white px-2 py-1.5 text-[11px] text-gray-800">
              <p className="font-semibold">{text.openingHours}</p>
              <p>
                {today && hasTimes(today)
                  ? `${formatTime(today.opens, language)} – ${formatTime(today.closes, language)}`
                  : text.closed}
              </p>
            </div>
            <span
              className={`truncate rounded-md bg-blue-600 px-2.5 py-1.5 text-[11px] font-medium text-white ${
                isCallNumber(form.callNumber) ? "" : "opacity-50"
              }`}
            >
              {text.call(name)}
            </span>
            <span
              className={`truncate rounded-md border border-blue-500 px-2.5 py-1.5 text-[11px] font-medium text-blue-600 ${
                isMapLink(form.mapUrl) ? "" : "opacity-50"
              }`}
            >
              {text.viewOnMap}
            </span>
          </>
        );
      }}
    </MobilePreview>
  );
}
