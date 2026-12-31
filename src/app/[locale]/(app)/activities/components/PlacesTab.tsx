"use client";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import FilterDropdown from "@/src/components/FilterDropdown";
import Toolbar from "@/src/components/Toolbar";
import DeleteContentDialog from "../../events-content/components/DeleteContentDialog";
import { usePlacesTab } from "../hooks/usePlacesTab";
import { PLACEMENTS, type ActivityPlace, type ProjectChoice } from "../types";
import { defaultProject, nameIn } from "../utils";
import EditLoadingPanel from "./EditLoadingPanel";
import PlaceFormPanel, { PLACE_PANEL_WIDTH } from "./PlaceFormPanel";
import PlacesTable from "./PlacesTable";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The list's `project_id` (`readProjectId`). */
  projectId: number;
  /** The top bar's project; null shows every project. */
  scopeProjectId: number | null;
  /** Where a new place can go. */
  projectChoices: readonly ProjectChoice[];
  projectsLoading: boolean;
  onSaved: () => void;
};

/** The places, searched and filtered, and the form. */
export default function PlacesTab({
  apiBaseUrl,
  portalBaseUrl,
  projectId,
  scopeProjectId,
  projectChoices,
  projectsLoading,
  onSaved,
}: Props) {
  const t = useTranslations("Activities");
  const locale = useLocale();
  const tab = usePlacesTab({ apiBaseUrl, portalBaseUrl, projectId, onSaved });
  const { categories } = tab;

  async function toggle(place: ActivityPlace) {
    if (await tab.toggleActive(place)) toast.success(place.active ? t("places.hiddenNow") : t("places.shownNow"));
  }

  function askDelete(place: ActivityPlace) {
    tab.deletion.ask({ id: place.id, projectId: place.projectId, name: nameIn(place, locale) });
  }

  return (
    <>
      <Toolbar
        labels={{
          searchPlaceholder: t("searchPlaceholder"),
          exactSearch: t("exactSearch"),
          status: t("status"),
          addLabel: t("places.add"),
        }}
        hideStatus
        onSearch={tab.setSearch}
        onExactSearchChange={tab.setExact}
        extraFilters={
          <>
            <FilterDropdown
              label={t("columns.category")}
              options={categories.map((category) => ({ value: String(category.id), label: nameIn(category, locale) }))}
              onChange={tab.setCategoryIds}
              disabled={categories.length === 0}
            />
            <FilterDropdown
              label={t("columns.placement")}
              options={PLACEMENTS.map((value) => ({ value, label: t(`placements.${value}`) }))}
              onChange={tab.setPlacements}
            />
            <FilterDropdown
              label={t("status")}
              options={[
                { value: "active", label: t("statuses.active") },
                { value: "hidden", label: t("statuses.hidden") },
              ]}
              onChange={tab.setStatuses}
            />
          </>
        }
        onAdd={tab.openCreate}
      />
      {tab.list.failure && (
        <div className="px-5">
          <ApiFailureNotice failure={tab.list.failure} onRetry={tab.list.reload} />
        </div>
      )}
      {tab.toggleFailure && (
        <div className="px-5">
          <ApiFailureNotice failure={tab.toggleFailure} />
        </div>
      )}
      <PlacesTable
        places={tab.places}
        loading={tab.list.loading}
        filtered={tab.filtered}
        onEdit={tab.openEdit}
        onToggle={toggle}
        onDelete={askDelete}
        toggling={tab.togglePending}
      />
      <DeleteContentDialog kind="activityPlace" deletion={tab.deletion} />
      {tab.modal?.mode === "edit" && !tab.editing && (
        <EditLoadingPanel
          title={t("placeForm.editTitle")}
          width={PLACE_PANEL_WIDTH}
          failure={tab.editingFailure}
          onRetry={tab.retryEditing}
          onClose={tab.closeModal}
        />
      )}
      {tab.modal && (tab.modal.mode === "create" || tab.editing) && (
        <PlaceFormPanel
          key={tab.editing?.id ?? "new"}
          apiBaseUrl={apiBaseUrl}
          portalBaseUrl={portalBaseUrl}
          place={tab.editing}
          projectChoices={projectChoices}
          projectDefault={defaultProject(projectChoices, scopeProjectId)}
          projectsLoading={projectsLoading}
          pending={tab.savePending}
          failure={tab.saveFailure}
          onCreate={tab.submitCreate}
          onUpdate={tab.submitUpdate}
          onClose={tab.closeModal}
        />
      )}
    </>
  );
}
