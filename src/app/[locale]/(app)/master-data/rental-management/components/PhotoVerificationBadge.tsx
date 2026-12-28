"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatVerifiedAt, photoBadgeClass } from "../utils";

type Props = {
  /** Whether the photos are verified; null when the API doesn't say. */
  verified: boolean | null;
  /** When they were verified, as the API wrote it. */
  verifiedAt?: string | null;
};

/** A person's or a request's photo verification: Verified (with when, if known) or Not verified. */
export default function PhotoVerificationBadge({ verified, verifiedAt }: Props) {
  const t = useTranslations("RentalsScreen.photoStatus");
  const locale = useLocale();

  if (verified === null) return <span className="text-[11px] text-gray-300">—</span>;

  const label = !verified
    ? t("notVerified")
    : verifiedAt
      ? t("verifiedAt", { date: formatVerifiedAt(verifiedAt, locale) })
      : t("verified");

  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-medium ${photoBadgeClass(verified)}`}
    >
      {label}
    </span>
  );
}
