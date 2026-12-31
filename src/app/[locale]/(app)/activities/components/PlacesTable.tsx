"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ActivityPlace } from "../types";
import { nameIn } from "../utils";
import ActivitiesTable, { rowClass } from "./ActivitiesTable";
import { Badge, RowActions, RowImage, StatusBadge } from "./RowParts";

type Props = {
  /** The places that match the filters; null until the first answer. */
  places: ActivityPlace[] | null;
  loading: boolean;
  /** Whether the filters left any out, for the empty table's wording. */
  filtered: boolean;
  onEdit: (placeId: number) => void;
  onToggle: (place: ActivityPlace) => void;
  onDelete: (place: ActivityPlace) => void;
  /** A place is being hidden or shown. */
  toggling: boolean;
};

const COLUMNS = ["logo", "name", "category", "placement", "callNumber", "openingStatus", "status", "actions"] as const;

export default function PlacesTable({ places, loading, filtered, onEdit, onToggle, onDelete, toggling }: Props) {
  const t = useTranslations("Activities");
  const locale = useLocale();
  const emptyText = places?.length
    ? null
    : loading
      ? t("loading")
      : !places
        ? "—"
        : filtered
          ? t("places.noMatches")
          : t("places.empty");

  return (
    <ActivitiesTable columns={COLUMNS.map((key) => ({ key, label: t(`columns.${key}`) }))} emptyText={emptyText} loading={loading}>
      {places?.map((place) => {
        const { category } = place;
        return (
          <tr key={place.id} className={rowClass}>
            <td className="px-4 py-2">
              <RowImage url={place.logoUrl} />
            </td>
            <td className="px-4 py-2 text-[12px] font-semibold text-gray-900">
              <bdi>{nameIn(place, locale)}</bdi>
            </td>
            <td className="px-4 py-2 text-[12px] text-gray-700">
              <bdi>{nameIn(category, locale)}</bdi>
            </td>
            <td className="px-4 py-2">
              {place.placement ? (
                <Badge color="blue">{t(`placements.${place.placement}`)}</Badge>
              ) : (
                <span className="text-[12px] text-gray-700">—</span>
              )}
            </td>
            <td className="px-4 py-2 text-[12px] text-gray-700">
              {place.callNumber ? <bdi dir="ltr">{place.callNumber}</bdi> : "—"}
            </td>
            {/* The list doesn't give the opening hours, and a request per place would be too many. */}
            <td className="px-4 py-2 text-[12px] text-gray-700" title={t("notAvailableYet")}>
              —
            </td>
            <td className="px-4 py-2">
              <StatusBadge active={place.active} />
            </td>
            <td className="whitespace-nowrap px-2 py-2">
              <RowActions
                active={place.active}
                onEdit={() => onEdit(place.id)}
                onToggle={() => onToggle(place)}
                onDelete={() => onDelete(place)}
                busy={toggling || loading}
              />
            </td>
          </tr>
        );
      })}
    </ActivitiesTable>
  );
}
