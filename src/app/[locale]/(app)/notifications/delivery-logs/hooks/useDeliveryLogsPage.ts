"use client";

import { useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { fetchSentNotifications } from "@/src/services/notifications";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/**
 * The delivery logs: every send in the top bar's project or projects (GET /admin/notifications),
 * newest first and paged by the API, with its recipients, reads and push results.
 */
export function useDeliveryLogsPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const projectId = useScopeProjectId();
  const [page, setPage] = useState(1);

  const list = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `delivery-logs|${projectId ?? ""}|${page}`,
    load: ({ apiBaseUrl: base, locale }) =>
      fetchSentNotifications(base, { search: "", projectId }, page, locale),
  });

  return { page, setPage, list };
}
