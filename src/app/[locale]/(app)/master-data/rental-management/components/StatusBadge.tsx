"use client";

import { useTranslations } from "next-intl";
import { WALK_IN_STATUS_IDS } from "@/src/services/rentals";
import { statusBadgeClass } from "../utils";

type Props = {
  statusId: number | null;
  /** The API's name for it, in the request's language. */
  statusName: string | null;
};

/** A request's status as the API names it, else by its id; "—" when there is none. */
export default function StatusBadge({ statusId, statusName }: Props) {
  const t = useTranslations("RentalsScreen");
  const known: readonly number[] = WALK_IN_STATUS_IDS;
  const label =
    statusName ?? (statusId !== null && known.includes(statusId) ? t(`statuses.${statusId}`) : null);

  if (!label) return <span className="text-[11px] text-gray-300">—</span>;

  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-medium ${statusBadgeClass(statusId)}`}
    >
      {label}
    </span>
  );
}
