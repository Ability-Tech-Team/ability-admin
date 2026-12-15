"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { useProjectScope } from "@/src/components/ProjectScope";
import { toSideMenuCounts, type SideMenuCounts } from "@/src/lib/sideMenuCounts";
import { fetchDashboardMetrics } from "@/src/services/dashboard";

const ALL_TIME = { startDate: "", endDate: "" };

/**
 * The side menu and the section tabs (Master Data, Operations) show the same counts on one
 * page, so they share one request for a short while instead of each calling the API. These
 * are display numbers, not an access decision.
 */
const SHARE_MS = 30_000;
let shared: { key: string; at: number; promise: Promise<SideMenuCounts> } | null = null;

function loadCounts(apiBaseUrl: string, projectId: number | null, locale: string): Promise<SideMenuCounts> {
  const key = `${apiBaseUrl}|${projectId ?? ""}|${locale}`;
  if (shared && shared.key === key && Date.now() - shared.at < SHARE_MS) return shared.promise;
  const promise = fetchDashboardMetrics(apiBaseUrl, { ...ALL_TIME, projectId }, locale).then(toSideMenuCounts);
  shared = { key, at: Date.now(), promise };
  // A failure isn't shared: the next page load asks again.
  promise.catch(() => {
    if (shared?.promise === promise) shared = null;
  });
  return promise;
}

/**
 * The menu badges' counts for the project chosen in the top bar (or every project), from the
 * dashboard's all-time metrics. Any failure, such as an ended session (401), leaves the badges
 * out: the page itself reports those.
 */
export function useSideMenuCounts(apiBaseUrl: string | null): SideMenuCounts {
  const locale = useLocale();
  const { project, ready } = useProjectScope();
  const projectId = project?.id ?? null;
  const [counts, setCounts] = useState<SideMenuCounts>({});

  useEffect(() => {
    if (!apiBaseUrl || !ready) return;
    let current = true;
    loadCounts(apiBaseUrl, projectId, locale).then(
      (next) => {
        if (current) setCounts(next);
      },
      () => {
        if (current) setCounts({});
      },
    );
    return () => {
      current = false;
    };
  }, [apiBaseUrl, projectId, ready, locale]);

  return apiBaseUrl ? counts : {};
}
