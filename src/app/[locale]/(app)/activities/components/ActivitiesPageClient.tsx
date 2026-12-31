"use client";

import { useTranslations } from "next-intl";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import PageHeader from "@/src/components/PageHeader";
import { useActivitiesPage } from "../hooks/useActivitiesPage";
import ActivitiesTabs from "./ActivitiesTabs";
import CategoriesTab from "./CategoriesTab";
import DisplayOrderTab from "./DisplayOrderTab";
import PlacesTab from "./PlacesTab";

type Props = {
  /** Where the browser calls the API, or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  /** Ability Portal, for signing in again when the session has ended. */
  portalBaseUrl: string | null;
};

/** The three tabs, for the project chosen in the top bar. */
export default function ActivitiesPageClient({ apiBaseUrl, portalBaseUrl }: Props) {
  const t = useTranslations("Activities");
  const tSide = useTranslations("SideMenu");
  const page = useActivitiesPage({ apiBaseUrl, portalBaseUrl });
  const common = {
    apiBaseUrl,
    portalBaseUrl,
    projectId: page.projectId,
    scopeProjectId: page.scopeProjectId,
    projectChoices: page.projectChoices,
    projectsLoading: page.projectsLoading,
    onSaved: page.reloadCounts,
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        breadcrumbs={[
          { label: tSide("adminPanel"), href: "/" },
          { label: tSide("activities") },
          { label: t("configuration") },
        ]}
        title={t("title")}
        subtitle={t("subtitle")}
      />

      <ActivitiesTabs tab={page.tab} onChange={page.setTab} counts={page.counts} />

      {/* Only the forms' project choice needs the projects. */}
      {page.projectsFailure && page.tab !== "displayOrder" && (
        <div className="px-5">
          <ApiFailureNotice failure={page.projectsFailure} onRetry={page.reloadProjects} />
        </div>
      )}

      {page.tab === "categories" && <CategoriesTab {...common} />}
      {page.tab === "places" && <PlacesTab {...common} />}
      {page.tab === "displayOrder" && (
        <DisplayOrderTab apiBaseUrl={apiBaseUrl} portalBaseUrl={portalBaseUrl} projectId={page.scopeProjectId} />
      )}
    </div>
  );
}
