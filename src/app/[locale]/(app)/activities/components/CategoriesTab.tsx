"use client";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import Toolbar from "@/src/components/Toolbar";
import DeleteContentDialog from "../../events-content/components/DeleteContentDialog";
import { useCategoriesTab } from "../hooks/useCategoriesTab";
import type { ActivityCategory, ProjectChoice } from "../types";
import { defaultProject, nameIn } from "../utils";
import CategoriesTable from "./CategoriesTable";
import CategoryFormPanel, { CATEGORY_PANEL_WIDTH } from "./CategoryFormPanel";
import EditLoadingPanel from "./EditLoadingPanel";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The list's `project_id` (`readProjectId`). */
  projectId: number;
  /** The top bar's project; null shows every project. */
  scopeProjectId: number | null;
  /** Where a new category can go. */
  projectChoices: readonly ProjectChoice[];
  projectsLoading: boolean;
  onSaved: () => void;
};

export default function CategoriesTab({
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
  const tab = useCategoriesTab({ apiBaseUrl, portalBaseUrl, projectId, onSaved });
  const { list, modal, editing } = tab;

  async function toggle(category: ActivityCategory) {
    if (await tab.toggleActive(category)) toast.success(category.active ? t("hiddenNow") : t("shownNow"));
  }

  function askDelete(category: ActivityCategory) {
    tab.deletion.ask({ id: category.id, projectId: category.projectId, name: nameIn(category, locale) });
  }

  return (
    <>
      <Toolbar
        labels={{
          searchPlaceholder: t("searchPlaceholder"),
          exactSearch: t("exactSearch"),
          status: t("status"),
          addLabel: t("addCategory"),
        }}
        statusOptions={[
          { value: "active", label: t("statuses.active") },
          { value: "hidden", label: t("statuses.hidden") },
        ]}
        onSearch={tab.setSearch}
        onExactSearchChange={tab.setExact}
        onStatusChange={tab.setStatuses}
        onAdd={tab.openCreate}
      />
      {list.failure && (
        <div className="px-5">
          <ApiFailureNotice failure={list.failure} onRetry={list.reload} />
        </div>
      )}
      {tab.toggleFailure && (
        <div className="px-5">
          <ApiFailureNotice failure={tab.toggleFailure} />
        </div>
      )}
      <CategoriesTable
        data={list.data}
        loading={list.loading}
        filtered={tab.filtered}
        page={tab.page}
        onPageChange={tab.setPage}
        onEdit={tab.openEdit}
        onToggle={toggle}
        onDelete={askDelete}
        toggling={tab.togglePending}
      />
      <DeleteContentDialog kind="activityCategory" deletion={tab.deletion} />
      {modal?.mode === "edit" && !editing && (
        <EditLoadingPanel
          title={t("form.editTitle")}
          width={CATEGORY_PANEL_WIDTH}
          failure={tab.editingFailure}
          onRetry={tab.retryEditing}
          onClose={tab.closeModal}
        />
      )}
      {modal && (modal.mode === "create" || editing) && (
        <CategoryFormPanel
          key={editing?.id ?? "new"}
          category={editing}
          projectChoices={projectChoices}
          projectDefault={defaultProject(projectChoices, scopeProjectId)}
          projectsLoading={projectsLoading}
          pending={tab.savePending}
          failure={tab.saveFailure}
          onSave={tab.submit}
          onClose={tab.closeModal}
        />
      )}
    </>
  );
}
