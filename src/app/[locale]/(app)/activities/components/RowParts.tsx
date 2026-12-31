"use client";

import { useTranslations } from "next-intl";

/** A category's image or a place's logo. Decorative: the name is in the same row. */
export function RowImage({ url }: { url: string | null }) {
  return (
    <span
      aria-hidden="true"
      className="block h-8 w-8 rounded-lg bg-gray-100 bg-cover bg-center"
      style={url ? { backgroundImage: `url(${JSON.stringify(url)})` } : undefined}
    />
  );
}

const BADGE_COLORS = {
  green: "border-green-200 bg-green-50 text-green-600",
  gray: "border-gray-200 bg-gray-50 text-gray-500",
  blue: "border-blue-200 bg-blue-50 text-blue-600",
} as const;

export function Badge({ color, children }: { color: keyof typeof BADGE_COLORS; children: React.ReactNode }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium ${BADGE_COLORS[color]}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ active }: { active: boolean }) {
  const t = useTranslations("Activities.statuses");
  return <Badge color={active ? "green" : "gray"}>{active ? t("active") : t("hidden")}</Badge>;
}

const actionClass =
  "rounded-md px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-100 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent";

type RowActionsProps = {
  active: boolean;
  onEdit: () => void;
  /** Left out while the API can't change it. */
  onToggle?: () => void;
  onDelete?: () => void;
  /** Why it can't be deleted now (a category with places); the button is disabled with it as its title. */
  deleteBlocked?: string;
  /** While a change is being saved or the rows are loading. */
  busy?: boolean;
};

/** Edit, Hide or Show, and Delete. */
export function RowActions({ active, onEdit, onToggle, onDelete, deleteBlocked, busy = false }: RowActionsProps) {
  const t = useTranslations("Activities");
  const unavailable = t("notAvailableYet");
  return (
    <>
      <button
        type="button"
        onClick={onEdit}
        className={actionClass}
      >
        {t("edit")}
      </button>
      <button
        type="button"
        onClick={onToggle}
        disabled={!onToggle || busy}
        title={onToggle ? undefined : unavailable}
        className={actionClass}
      >
        {active ? t("hide") : t("show")}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={!onDelete || deleteBlocked !== undefined || busy}
        title={onDelete ? deleteBlocked : unavailable}
        className={actionClass}
      >
        {t("delete")}
      </button>
    </>
  );
}
