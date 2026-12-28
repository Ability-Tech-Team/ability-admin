"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/src/i18n/navigation";

export const RENTAL_REQUESTS_HREF = "/master-data/rental-management";
export const RENTAL_CONFIGURATION_HREF = "/master-data/rental-management/configuration";
export const FACE_ID_REVIEW_HREF = "/master-data/rental-management/face-id-review";

const tabs = [
  { key: "requests", href: RENTAL_REQUESTS_HREF },
  { key: "configuration", href: RENTAL_CONFIGURATION_HREF },
  { key: "faceIdReview", href: FACE_ID_REVIEW_HREF },
] as const;

/** Rental Management's three pages, as the design's tabs; each is its own address. */
export default function RentalTabs() {
  const t = useTranslations("RentalsScreen.pages");
  const pathname = usePathname();

  return (
    <nav aria-label={t("label")} className="flex items-center gap-1 px-5">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-[11.5px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              active ? "bg-blue-50 text-blue-700" : "text-gray-500 hover:bg-gray-50 hover:text-gray-700"
            }`}
          >
            {t(tab.key)}
          </Link>
        );
      })}
    </nav>
  );
}
