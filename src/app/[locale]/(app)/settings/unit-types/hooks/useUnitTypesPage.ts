"use client";

import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { fetchUnitTypes } from "@/src/services/unitTypes";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/** The unit types (read-only; the same list for every project). */
export function useUnitTypesPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const projectId = useScopeProjectId();
  return useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `unit-types|${projectId ?? "all"}`,
    load: ({ apiBaseUrl: base, locale }) => fetchUnitTypes(base, projectId, locale),
  });
}
