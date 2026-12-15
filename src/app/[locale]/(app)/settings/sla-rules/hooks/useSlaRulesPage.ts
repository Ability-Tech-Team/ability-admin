"use client";

import { useCallback, useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import {
  checkSystemConfigValue,
  fetchSystemConfigs,
  updateSystemConfigs,
  type SystemConfig,
  type SystemConfigProblem,
} from "@/src/services/systemConfigs";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/**
 * The top bar's project's system settings, as typed: the values edited so far, their problems,
 * and the save (only what changed). Every project at once has no settings of its own, so nothing
 * loads until one is chosen; anyone but the Super Admin always has theirs.
 */
export function useSlaRulesPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const projectId = useScopeProjectId();
  const settings = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `system-configs|${projectId ?? ""}`,
    enabled: projectId !== null,
    load: ({ apiBaseUrl: base, locale }) => fetchSystemConfigs(base, projectId ?? 0, locale),
  });
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [problems, setProblems] = useState<Record<number, SystemConfigProblem>>({});
  const save = useApiMutation({ apiBaseUrl, portalBaseUrl });

  const valueOf = useCallback((config: SystemConfig) => edits[config.id] ?? config.value, [edits]);

  const change = useCallback((config: SystemConfig, value: string) => {
    setEdits((previous) => ({ ...previous, [config.id]: value }));
    setProblems((previous) => {
      const next = { ...previous };
      delete next[config.id];
      return next;
    });
  }, []);

  const configs = settings.data ?? [];
  const changes = configs
    .filter((config) => edits[config.id] !== undefined && edits[config.id].trim() !== config.value.trim())
    .map((config) => ({ config, value: edits[config.id] }));

  const { run } = save;
  const { reload } = settings;

  /** Resolves true once saved; false when a value is wrong or the API refused. */
  const submit = useCallback(async () => {
    if (projectId === null || changes.length === 0) return false;
    const found: Record<number, SystemConfigProblem> = {};
    for (const { config, value } of changes) {
      const problem = checkSystemConfigValue(config, value);
      if (problem) found[config.id] = problem;
    }
    setProblems(found);
    if (Object.keys(found).length > 0) return false;
    const done = await run(async ({ apiBaseUrl: base, locale }) => {
      await updateSystemConfigs(base, projectId, changes.map(({ config, value }) => ({ id: config.id, value })), locale);
      return true;
    });
    if (!done) return false;
    setEdits({});
    reload();
    return true;
  }, [projectId, changes, run, reload]);

  return {
    projectId,
    settings,
    valueOf,
    change,
    problems,
    /** True when something was edited. */
    dirty: changes.length > 0,
    submit,
    save,
  };
}
