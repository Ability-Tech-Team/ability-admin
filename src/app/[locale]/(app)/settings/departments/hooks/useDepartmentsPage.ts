"use client";

import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { fetchDepartments } from "@/src/services/departments";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/** The departments of the project chosen in the top bar (read-only). */
export function useDepartmentsPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const projectId = useScopeProjectId();
  return useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `departments|${projectId ?? "all"}`,
    load: ({ apiBaseUrl: base, locale }) => fetchDepartments(base, projectId, locale),
  });
}
