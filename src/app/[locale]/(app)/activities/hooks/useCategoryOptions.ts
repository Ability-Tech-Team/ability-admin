"use client";

import { useApiQuery } from "@/src/hooks/useApiQuery";
import { fetchAllActivityCategories } from "@/src/services/activityCategories";
import type { ActivityCategory } from "../types";
import { categoriesFor } from "../utils";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The place's project; null until one is chosen. */
  projectId: number | null;
};

/**
 * The categories a place of `projectId` can be in (its project's and the "All projects" ones, as
 * the API requires), for the place form. Another project's answer is never shown for this one.
 */
export function useCategoryOptions({ apiBaseUrl, portalBaseUrl, projectId }: Options) {
  const query = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `activity-category-options|${projectId ?? ""}`,
    enabled: projectId !== null,
    load: async ({ apiBaseUrl: base, locale }) => {
      const id = projectId as number;
      return { projectId: id, categories: categoriesFor(await fetchAllActivityCategories(base, { projectId: id }, locale), id) };
    },
  });
  const data: ActivityCategory[] | null = query.data?.projectId === projectId ? query.data.categories : null;
  return {
    data,
    loading: projectId !== null && data === null && query.failure === null,
    failure: query.failure,
    reload: query.reload,
  };
}

export type CategoryOptions = ReturnType<typeof useCategoryOptions>;
