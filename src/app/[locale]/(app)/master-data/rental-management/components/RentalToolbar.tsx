"use client";

import { useRef, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { ImportIcon, SearchIcon } from "@/src/components/icons/ToolbarIcons";
import {
  SEARCH_FIELDS,
  WALK_IN_SOURCE_IDS,
  WALK_IN_STATUS_IDS,
  type SearchField,
} from "@/src/services/rentals";
import type { ProjectOption } from "@/src/services/projects";
import type { RequestsView } from "../types";
import SelectFilter from "./SelectFilter";

/** The list the sub-tabs control (`RentalRequestsPageClient`). */
export const REQUESTS_PANEL_ID = "rental-requests-list";

export const requestsTabId = (view: RequestsView) => `rental-requests-tab-${view}`;

type Props = {
  view: RequestsView;
  onViewChange: (view: RequestsView) => void;
  searchField: SearchField;
  onSearchFieldChange: (field: SearchField) => void;
  search: string;
  onSearch: (value: string) => void;
  projectId: number | null;
  onProjectChange: (value: number | null) => void;
  /** False when the top bar has chosen the project. */
  projectFilterEnabled: boolean;
  projects: ProjectOption[] | null;
  projectsUnavailable: boolean;
  statusId: number | null;
  /** False while "Needs review" is shown: it lists one status. */
  statusFilterEnabled: boolean;
  onStatusChange: (value: number | null) => void;
  sourceId: number | null;
  onSourceChange: (value: number | null) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onAdd: () => void;
};

const actionButton =
  "flex h-7 items-center gap-1 rounded-md border border-gray-200 bg-white px-2.5 text-[10.5px] font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white";

export default function RentalToolbar(props: Props) {
  const t = useTranslations("RentalsScreen");
  const notAvailable = t("notAvailableYet");
  const searchingById = props.searchField === "id";

  return (
    <div className="flex flex-col gap-3 px-5">
      <ViewTabs view={props.view} onChange={props.onViewChange} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Search + filters */}
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex h-9 items-center gap-1 text-[11px] text-gray-500">
            <span>{t("searchBy")}</span>
            <select
              value={props.searchField}
              onChange={(event) => {
                const field = SEARCH_FIELDS.find((candidate) => candidate === event.target.value);
                if (field) props.onSearchFieldChange(field);
              }}
              className="h-7 rounded-md border border-gray-200 bg-white px-1 text-[10.5px] text-gray-600 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
            >
              {SEARCH_FIELDS.map((field) => (
                <option key={field} value={field}>
                  {t(`searchFields.${field}`)}
                </option>
              ))}
            </select>
          </label>

          <div className="relative">
            <SearchIcon className="absolute start-2 top-1/2 h-3 w-3 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={props.search}
              inputMode={searchingById ? "numeric" : undefined}
              onChange={(event) => props.onSearch(event.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t(`searchFields.${props.searchField}`)}
              className="h-9 w-[240px] max-w-full rounded-lg border border-gray-200 bg-white ps-7 pe-2 text-[10.5px] text-gray-700 outline-none transition-colors placeholder:text-gray-400 focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
            />
          </div>

          <SelectFilter
            label={t("filters.status")}
            allLabel={t("filters.allStatuses")}
            value={props.statusId}
            options={WALK_IN_STATUS_IDS.map((id) => ({ value: id, label: t(`statuses.${id}`) }))}
            onChange={props.onStatusChange}
            disabled={!props.statusFilterEnabled}
            title={props.statusFilterEnabled ? undefined : t("filters.statusLocked")}
          />
          <SelectFilter
            label={t("filters.source")}
            allLabel={t("filters.allSources")}
            value={props.sourceId}
            options={WALK_IN_SOURCE_IDS.map((id) => ({ value: id, label: t(`sources.${id}`) }))}
            onChange={props.onSourceChange}
          />
          {props.projectFilterEnabled && (
            <SelectFilter
              label={t("filters.project")}
              allLabel={t("filters.allProjects")}
              value={props.projectId}
              options={(props.projects ?? []).map((project) => ({ value: project.id, label: project.name }))}
              onChange={props.onProjectChange}
              disabled={props.projectsUnavailable}
              title={props.projectsUnavailable ? t("projectsUnavailable") : undefined}
            />
          )}
        </div>

        {/* Actions: printing, importing and exporting requests have no API route yet. */}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled title={notAvailable} className={`${actionButton} border-blue-500 text-blue-600`}>
            {t("printRc")}
          </button>
          <button type="button" disabled title={notAvailable} className={actionButton}>
            <ImportIcon className="h-3 w-3 text-gray-500" />
            {t("import")}
          </button>
          <button type="button" disabled title={notAvailable} className={actionButton}>
            {t("export")}
          </button>
          <button type="button" onClick={props.onRefresh} disabled={props.refreshing} className={actionButton}>
            {t("refresh")}
          </button>
          <button
            type="button"
            onClick={props.onAdd}
            className="flex h-7 items-center gap-1 rounded-md bg-blue-600 px-3 text-[10.5px] font-medium text-white transition-colors hover:bg-blue-700"
          >
            {t("addRental")}
          </button>
        </div>
      </div>
    </div>
  );
}

const VIEWS: readonly RequestsView[] = ["all", "needsReview"];

/**
 * All requests | Needs review, as an ARIA tablist: the selected tab is the one Tab reaches, and
 * the arrow keys (mirrored right to left), Home and End move between them.
 */
function ViewTabs({ view, onChange }: { view: RequestsView; onChange: (view: RequestsView) => void }) {
  const t = useTranslations("RentalsScreen");
  const tabs = useRef<Partial<Record<RequestsView, HTMLButtonElement | null>>>({});

  const choose = (next: RequestsView) => {
    onChange(next);
    tabs.current[next]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = VIEWS.indexOf(view);
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
    let next: RequestsView | undefined;
    if (step !== undefined) next = VIEWS[(index + step + VIEWS.length) % VIEWS.length];
    else if (event.key === "Home") next = VIEWS[0];
    else if (event.key === "End") next = VIEWS[VIEWS.length - 1];
    if (!next) return;
    event.preventDefault();
    choose(next);
  };

  return (
    <div
      role="tablist"
      aria-label={t("requestTabsLabel")}
      onKeyDown={onKeyDown}
      className="flex items-center gap-1 border-b border-gray-200"
    >
      {VIEWS.map((tab) => {
        const selected = tab === view;
        return (
          <button
            key={tab}
            ref={(element) => {
              tabs.current[tab] = element;
            }}
            id={requestsTabId(tab)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={REQUESTS_PANEL_ID}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab)}
            className={`-mb-px border-b-2 px-3 pb-2 text-[11.5px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              selected
                ? "border-blue-600 font-semibold text-blue-700"
                : "border-transparent font-medium text-gray-500 hover:text-gray-700"
            }`}
          >
            {t(`tabs.${tab}`)}
          </button>
        );
      })}
    </div>
  );
}
