"use client";

import { useTranslations } from "next-intl";
import Pagination from "@/src/components/Pagination";
import type { ActivityCategory } from "../types";
import type { ActivityCategoriesPage } from "@/src/services/activityCategories";
import ActivitiesTable, { rowClass } from "./ActivitiesTable";
import { RowActions, RowImage, StatusBadge } from "./RowParts";

type Props = {
  /** Null until the first answer. While `loading`, the earlier answer. */
  data: ActivityCategoriesPage | null;
  loading: boolean;
  /** Whether a search or filter is on, for the empty table's wording. */
  filtered: boolean;
  page: number;
  onPageChange: (page: number) => void;
  onEdit: (categoryId: number) => void;
  onToggle: (category: ActivityCategory) => void;
  onDelete: (category: ActivityCategory) => void;
  /** While one is being hidden or shown. */
  toggling: boolean;
};

const COLUMNS = ["image", "nameEn", "nameAr", "places", "status", "actions"] as const;

export default function CategoriesTable({ data, loading, filtered, page, onPageChange, onEdit, onToggle, onDelete, toggling }: Props) {
  const t = useTranslations("Activities");
  const categories = data?.categories ?? [];
  const emptyText =
    categories.length > 0
      ? null
      : loading
        ? t("loading")
        : !data
          ? "—"
          : filtered
            ? t("noMatches")
            : t("empty");

  return (
    <div>
      <ActivitiesTable columns={COLUMNS.map((key) => ({ key, label: t(`columns.${key}`) }))} emptyText={emptyText} loading={loading}>
        {categories.map((category) => (
          <tr key={category.id} className={rowClass}>
            <td className="px-4 py-2">
              <RowImage url={category.imageUrl} />
            </td>
            <td className="px-4 py-2 text-[12px] font-semibold text-gray-900">{category.nameEn}</td>
            <td className="px-4 py-2 text-[12px] text-gray-700">
              <bdi lang="ar">{category.nameAr}</bdi>
            </td>
            <td className="px-4 py-2 text-[12px] text-gray-700">{category.placesCount.toLocaleString()}</td>
            <td className="px-4 py-2">
              <StatusBadge active={category.active} />
            </td>
            <td className="whitespace-nowrap px-2 py-2">
              <RowActions
                active={category.active}
                onEdit={() => onEdit(category.id)}
                onToggle={() => onToggle(category)}
                onDelete={() => onDelete(category)}
                deleteBlocked={category.placesCount > 0 ? t("deleteHasPlaces") : undefined}
                busy={toggling || loading}
              />
            </td>
          </tr>
        ))}
      </ActivitiesTable>
      {data && (
        <div className="px-5">
          <Pagination page={page} totalPages={data.totalPages} onPageChange={onPageChange} disabled={loading} />
        </div>
      )}
    </div>
  );
}
