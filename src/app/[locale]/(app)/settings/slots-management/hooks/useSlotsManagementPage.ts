"use client";

import { useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { useDropdowns } from "@/src/hooks/useDropdowns";
import { fetchServiceSlots } from "@/src/services/slotsManagement";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/**
 * The top bar's project's departments, the chosen department's services with their slots, and
 * the chosen service (read-only).
 */
export function useSlotsManagementPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const projectId = useScopeProjectId();
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [serviceId, setServiceId] = useState<number | null>(null);

  const lookups = useDropdowns({ apiBaseUrl, portalBaseUrl, projectId });
  const services = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `service-slots|${projectId ?? ""}|${departmentId ?? ""}`,
    enabled: departmentId !== null,
    load: ({ apiBaseUrl: base, locale }) => fetchServiceSlots(base, { projectId, departmentId: departmentId ?? 0 }, locale),
  });

  const departments = lookups.data?.departments ?? null;
  const department = departments?.find((option) => option.id === departmentId) ?? null;
  const service = services.data?.find((option) => option.id === serviceId) ?? null;

  return {
    lookups,
    departments,
    department,
    chooseDepartment(id: number | null) {
      setDepartmentId(id);
      setServiceId(null);
    },
    services,
    service,
    chooseService: setServiceId,
  };
}
