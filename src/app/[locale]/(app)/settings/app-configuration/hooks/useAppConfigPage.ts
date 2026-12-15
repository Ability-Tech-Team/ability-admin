"use client";

import { useCallback, useMemo, useState } from "react";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import {
  appSettingsBody,
  checkAppConfig,
  fetchAppIdentity,
  fetchAppSettings,
  identityChanged,
  saveAppIdentity,
  saveAppSettings,
  type AppConfigField,
  type AppConfigProblems,
  type AppIdentity,
  type AppSettings,
} from "@/src/services/appConfiguration";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/**
 * The app's identity (branding) and settings: loaded, edited locally, and saved back, each only
 * when it changed. Saving waits until both have loaded, so a failed load can't overwrite them
 * with blanks; after a save both reload, so the page shows what the API holds.
 */
export function useAppConfigPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const identity = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: "app-identity",
    load: ({ apiBaseUrl: base, locale }) => fetchAppIdentity(base, locale),
  });
  const settings = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: "app-settings",
    load: ({ apiBaseUrl: base, locale }) => fetchAppSettings(base, locale),
  });

  // What the user changed; until then the fields show what the API holds.
  const [identityDraft, setIdentityDraft] = useState<Partial<AppIdentity>>({});
  const [settingsDraft, setSettingsDraft] = useState<Partial<AppSettings>>({});
  const [problems, setProblems] = useState<AppConfigProblems>({});

  const loaded = identity.data !== null && settings.data !== null;
  const currentIdentity = useMemo<AppIdentity | null>(
    () => identity.data && { ...identity.data, ...identityDraft },
    [identity.data, identityDraft],
  );
  const currentSettings = useMemo<AppSettings | null>(
    () => settings.data && { ...settings.data, ...settingsDraft },
    [settings.data, settingsDraft],
  );

  const clearProblem = (field: string) =>
    setProblems((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field as AppConfigField];
      return next;
    });

  const changeIdentity = useCallback((field: keyof AppIdentity, value: string) => {
    setIdentityDraft((previous) => ({ ...previous, [field]: value }));
    clearProblem(field);
  }, []);

  const changeSettings = useCallback(<K extends keyof AppSettings>(field: K, value: AppSettings[K]) => {
    setSettingsDraft((previous) => ({ ...previous, [field]: value }));
    clearProblem(field);
  }, []);

  const save = useApiMutation({ apiBaseUrl, portalBaseUrl });
  const { run } = save;
  const { reload: reloadIdentity } = identity;
  const { reload: reloadSettings } = settings;

  const identityBefore = identity.data;
  const settingsBefore = settings.data;
  const sendIdentity = Boolean(identityBefore && currentIdentity && identityChanged(identityBefore, currentIdentity));
  const settingsChanges = useMemo(
    () => (settingsBefore && currentSettings ? appSettingsBody(settingsBefore, currentSettings) : {}),
    [settingsBefore, currentSettings],
  );
  const sendSettings = Object.keys(settingsChanges).length > 0;

  /** Resolves true once everything that changed is saved. */
  const submit = useCallback(async () => {
    if (!currentIdentity || !currentSettings || (!sendIdentity && !sendSettings)) return false;
    const found = checkAppConfig(currentIdentity, currentSettings, identityBefore ?? undefined);
    setProblems(found);
    if (Object.keys(found).length > 0) return false;
    const done = await run(async ({ apiBaseUrl: base, locale }) => {
      if (sendSettings) await saveAppSettings(base, settingsChanges, locale);
      if (sendIdentity) await saveAppIdentity(base, currentIdentity, locale);
      return true;
    });
    // Either part may have been saved before the other failed: show what the API holds now. The
    // edits stay as typed (once saved they match the reloaded values, so nothing is left to save),
    // which keeps the fields from flashing back to the old values while the reload runs.
    reloadIdentity();
    reloadSettings();
    return done === true;
  }, [currentIdentity, currentSettings, identityBefore, sendIdentity, sendSettings, settingsChanges, run, reloadIdentity, reloadSettings]);

  return {
    identity: currentIdentity,
    settings: currentSettings,
    changeIdentity,
    changeSettings,
    problems,
    loading: identity.loading || settings.loading,
    loaded,
    identityFailure: identity.failure,
    settingsFailure: settings.failure,
    reloadIdentity,
    reloadSettings,
    /** True when something was changed. */
    dirty: sendIdentity || sendSettings,
    submit,
    savePending: save.pending,
    saveFailure: save.failure,
  };
}
