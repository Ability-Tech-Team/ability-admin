"use client";

import { useCallback, useState } from "react";
import { useProjectScope } from "@/src/components/ProjectScope";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import {
  fetchRentalSettings,
  rentalSettingsProblem,
  saveRentalSettings,
  type RentalSettings,
  type RentalSettingsProblem,
} from "@/src/services/rentalSettings";
import { moveField, sameSettings, setFaceId, setFieldFlag, type FieldFlag } from "../utils";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/**
 * The top bar's project's rental configuration: the community app's request form and Face ID.
 * Every project at once has no configuration of its own, so nothing loads until one is chosen;
 * anyone but the Super Admin always has theirs. Edits stay a draft until saved or cancelled.
 */
export function useRentalConfigurationPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const { project } = useProjectScope();
  const projectId = project?.id ?? null;
  const settings = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    enabled: projectId !== null,
    key: `rental-settings|${projectId ?? ""}`,
    load: ({ apiBaseUrl: base, locale }) =>
      projectId !== null ? fetchRentalSettings(base, projectId, locale) : Promise.reject(new Error("No project")),
  });
  const [draft, setDraft] = useState<RentalSettings | null>(null);
  const [problem, setProblem] = useState<RentalSettingsProblem | null>(null);
  const save = useApiMutation({ apiBaseUrl, portalBaseUrl });

  const saved = settings.data;
  /** What the page shows: the draft, else the saved configuration. */
  const current = draft ?? saved;
  const dirty = draft !== null && saved !== null && !sameSettings(draft, saved);

  const edit = useCallback(
    (change: (settings: RentalSettings) => RentalSettings) => {
      if (!saved) return;
      setDraft((previous) => change(previous ?? saved));
      setProblem(null);
    },
    [saved],
  );

  const setFlag = useCallback(
    (key: string, flag: FieldFlag, value: boolean) => edit((settings) => setFieldFlag(settings, key, flag, value)),
    [edit],
  );
  const move = useCallback((from: number, to: number) => edit((settings) => moveField(settings, from, to)), [edit]);
  const setFaceIdEnabled = useCallback((enabled: boolean) => edit((settings) => setFaceId(settings, enabled)), [edit]);

  const cancel = useCallback(() => {
    setDraft(null);
    setProblem(null);
    save.reset();
  }, [save]);

  const { run } = save;
  const { reload } = settings;

  /** Resolves true once saved. The draft stays until the reload brings the same values back. */
  const submit = useCallback(async () => {
    if (projectId === null || !draft || !dirty) return false;
    const found = rentalSettingsProblem(draft);
    setProblem(found);
    if (found) return false;
    const done = await run(async ({ apiBaseUrl: base, locale }) => {
      await saveRentalSettings(base, projectId, draft, locale);
      return true;
    });
    if (!done) return false;
    reload();
    return true;
  }, [projectId, draft, dirty, run, reload]);

  return {
    projectId,
    projectName: project?.name ?? null,
    settings,
    current,
    dirty,
    setFlag,
    move,
    setFaceIdEnabled,
    cancel,
    submit,
    problem,
    saving: save.pending,
    saveFailure: save.failure,
  };
}
