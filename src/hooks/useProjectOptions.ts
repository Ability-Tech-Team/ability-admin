"use client";

import { useMemo } from "react";
import { useProjectScope } from "@/src/components/ProjectScope";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { fetchProjectChoices, type ProjectOption } from "@/src/services/projects";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** Leaves out inactive projects: for saving, not for filtering older records. */
  activeOnly: boolean;
  /** False skips loading, e.g. while a form is closed. */
  enabled?: boolean;
};

/**
 * The projects to pick from in a page's filter or form. With a project chosen in the top bar it
 * is the only one (`ownProject`), as it always is for anyone but the Super Admin; otherwise every
 * project.
 */
export function useProjectOptions({ apiBaseUrl, portalBaseUrl, activeOnly, enabled = true }: Options) {
  const { project, sessionProject } = useProjectScope();
  const { data, loading, failure, reload } = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `projects|${activeOnly}|${sessionProject?.id ?? ""}`,
    enabled: enabled && project === null,
    load: ({ apiBaseUrl: base, locale }) => fetchProjectChoices(base, { activeOnly, sessionProject }, locale),
  });
  const chosen = useMemo<ProjectOption | null>(() => project && { ...project, active: true }, [project]);
  const chosenOnly = useMemo(() => chosen && [chosen], [chosen]);
  return {
    data: chosenOnly ?? data?.projects ?? null,
    /** The only project offered; null while every project is. */
    ownProject: chosen ?? data?.ownProject ?? null,
    loading,
    failure,
    reload,
  };
}

export type ProjectOptionsQuery = ReturnType<typeof useProjectOptions>;
