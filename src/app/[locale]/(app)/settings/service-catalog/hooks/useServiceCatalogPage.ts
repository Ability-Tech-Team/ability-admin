"use client";

import { useMemo, useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { fetchServiceCatalog } from "@/src/services/serviceCatalog";
import { filterServices, serviceDepartmentOptions } from "../utils";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/**
 * The services of the project chosen in the top bar (read-only), with the search and filters
 * applied on the screen: the API filters by one department at most and can't match descriptions.
 */
export function useServiceCatalogPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const projectId = useScopeProjectId();
  const [search, setSearch] = useState("");
  const [exact, setExact] = useState(false);
  const [departmentIds, setDepartmentIds] = useState<ReadonlySet<string>>(new Set());
  const [statuses, setStatuses] = useState<ReadonlySet<string>>(new Set());

  const list = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `service-catalog|${projectId ?? "all"}`,
    load: ({ apiBaseUrl: base, locale }) => fetchServiceCatalog(base, projectId, locale),
  });

  const services = list.data;
  const shown = useMemo(
    () => (services ? filterServices(services, { search, exact, departmentIds, statuses }) : []),
    [services, search, exact, departmentIds, statuses],
  );
  const departmentOptions = useMemo(() => serviceDepartmentOptions(services ?? []), [services]);

  return {
    list,
    shown,
    departmentOptions,
    search,
    setSearch,
    exact,
    setExact,
    setDepartmentIds,
    setStatuses,
  };
}
