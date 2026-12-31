"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useProjectScope } from "@/src/components/ProjectScope";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { useProjectOptions } from "@/src/hooks/useProjectOptions";
import { readProjectId } from "@/src/lib/projectQuery";
import { fetchActivityCategories } from "@/src/services/activityCategories";
import { fetchActivityPlaces } from "@/src/services/activityPlaces";
import type { ActivitiesTab, ProjectChoice } from "../types";
import { projectChoices } from "../utils";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/**
 * What the Activities tabs share: the open tab, the top bar's project (every project's
 * categories and places for the Super Admin until one is chosen, always with the "All projects"
 * ones), how many categories and places it has (the lists' totals, one row asked for), and the
 * projects a new category or place can be added to.
 */
export function useActivitiesPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const t = useTranslations("Activities");
  const [tab, setTab] = useState<ActivitiesTab>("categories");
  const scopeProject = useProjectScope().project;
  const scopeProjectId = scopeProject?.id ?? null;
  const projectId = readProjectId(scopeProjectId);
  const projects = useProjectOptions({ apiBaseUrl, portalBaseUrl, activeOnly: true });

  const categories = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `activity-categories-count|${projectId}`,
    load: async ({ apiBaseUrl: base, locale }) =>
      (await fetchActivityCategories(base, { projectId, search: "", exact: false, page: 1, limit: 1 }, locale)).totalCount,
  });

  const places = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `activity-places-count|${projectId}`,
    load: async ({ apiBaseUrl: base, locale }) =>
      (await fetchActivityPlaces(base, { projectId, page: 1, limit: 1 }, locale)).totalCount,
  });

  const { reload: reloadCategories } = categories;
  const { reload: reloadPlaces } = places;
  const reloadCounts = useCallback(() => {
    reloadCategories();
    reloadPlaces();
  }, [reloadCategories, reloadPlaces]);

  const allProjectsLabel = t("allProjects");
  const choices = useMemo<ProjectChoice[]>(() => {
    const list = projectChoices(projects.data, projects.ownProject, allProjectsLabel);
    // The top bar's project, while the list loads or if it couldn't.
    return scopeProject && !list.some(({ id }) => id === scopeProject.id) ? [...list, scopeProject] : list;
  }, [projects.data, projects.ownProject, allProjectsLabel, scopeProject]);

  return {
    tab,
    setTab,
    /** The top bar's project; null shows every project. */
    scopeProjectId,
    /** The lists' and counts' `project_id`. */
    projectId,
    /** Where a new category or place can go. */
    projectChoices: choices,
    projectsLoading: projects.loading,
    projectsFailure: projects.failure,
    reloadProjects: projects.reload,
    /** Undefined until known; each list itself says why it can't be loaded. */
    counts: {
      categories: categories.failure ? undefined : (categories.data ?? undefined),
      places: places.failure ? undefined : (places.data ?? undefined),
    },
    reloadCounts,
  };
}
