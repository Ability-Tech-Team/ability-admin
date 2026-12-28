"use client";

import { useCallback, useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { createRental, fetchRentableUnits } from "@/src/services/rentals";
import { fetchRentalSettings, identityFilesMode } from "@/src/services/rentalSettings";
import { newRentalProblem, type NewRentalProblem } from "../schema";
import type { NewRentalValues, NewTenantValues, NewVehicleValues } from "../types";
import { blankTenant, blankVehicle, toNewRentalInput } from "../utils";

/** The unit picker lists the first this many rentable units of the project. */
export const UNIT_PICKER_LIMIT = 100;

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The project the form starts in: the list's. */
  initialProjectId: number | null;
  /** After the rental is saved. */
  onSaved: () => void;
};

/**
 * Add Rent on Unit (`POST /rentals/tenants`): the project's rentable units come from
 * `GET /rentals/units`, and the chosen unit gives the rental company the API requires. The
 * project's rental configuration (`GET /rentals/settings`) says whether the tenants' ID photos are
 * asked for and required, as the community app's form does.
 */
export function useAddRental({ apiBaseUrl, portalBaseUrl, initialProjectId, onSaved }: Options) {
  const scopeProjectId = useScopeProjectId();
  const [values, setValues] = useState<NewRentalValues>(() => ({
    projectId: scopeProjectId ?? initialProjectId,
    unitId: null,
    startDate: "",
    endDate: "",
    tenants: [blankTenant()],
    vehicles: [blankVehicle()],
  }));
  const [problem, setProblem] = useState<NewRentalProblem | null>(null);
  const save = useApiMutation({ apiBaseUrl, portalBaseUrl });
  // The top bar's project can't be left from inside it.
  const projectId = scopeProjectId ?? values.projectId;

  const units = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    enabled: projectId !== null,
    key: `rentable-units-${projectId ?? ""}`,
    load: ({ apiBaseUrl: base, locale }) => fetchRentableUnits(base, projectId, 1, UNIT_PICKER_LIMIT, locale),
  });

  const settings = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    enabled: projectId !== null,
    key: `rental-settings-${projectId ?? ""}`,
    load: ({ apiBaseUrl: base, locale }) =>
      projectId !== null ? fetchRentalSettings(base, projectId, locale) : Promise.reject(new Error("No project")),
  });

  // Only units of the chosen project (the query keeps its last answer while a new one loads).
  const projectUnits = (units.data?.units ?? []).filter((unit) => unit.projectId === projectId);
  const unit = projectUnits.find((candidate) => candidate.id === values.unitId) ?? null;
  // Unknown until the project's configuration has loaded for this project.
  const identityMode = settings.data && !settings.loading ? identityFilesMode(settings.data) : null;

  const set = useCallback(<K extends "projectId" | "unitId" | "startDate" | "endDate">(field: K, value: NewRentalValues[K]) => {
    setValues((previous) => ({
      ...previous,
      [field]: value,
      // A unit belongs to one project.
      ...(field === "projectId" && { unitId: null }),
    }));
  }, []);

  const setTenant = useCallback((key: string, patch: Partial<NewTenantValues>) => {
    setValues((previous) => ({
      ...previous,
      tenants: previous.tenants.map((tenant) => (tenant.key === key ? { ...tenant, ...patch } : tenant)),
    }));
  }, []);

  const addTenant = useCallback(() => {
    setValues((previous) => ({ ...previous, tenants: [...previous.tenants, blankTenant()] }));
  }, []);

  const removeTenant = useCallback((key: string) => {
    setValues((previous) => ({
      ...previous,
      // The primary tenant stays.
      tenants: previous.tenants.filter((tenant, index) => index === 0 || tenant.key !== key),
    }));
  }, []);

  const setVehicle = useCallback((key: string, patch: Partial<NewVehicleValues>) => {
    setValues((previous) => ({
      ...previous,
      vehicles: previous.vehicles.map((vehicle) => (vehicle.key === key ? { ...vehicle, ...patch } : vehicle)),
    }));
  }, []);

  const addVehicle = useCallback(() => {
    setValues((previous) => ({ ...previous, vehicles: [...previous.vehicles, blankVehicle()] }));
  }, []);

  const removeVehicle = useCallback((key: string) => {
    setValues((previous) => ({ ...previous, vehicles: previous.vehicles.filter((vehicle) => vehicle.key !== key) }));
  }, []);

  const submit = useCallback(async () => {
    // The project's configuration is still loading (the button waits for it too).
    if (projectId !== null && identityMode === null) return false;
    const current = { ...values, projectId };
    const found = newRentalProblem(current, unit, identityMode ?? "hidden");
    setProblem(found);
    if (found || !unit || projectId === null || unit.rentalCompanyId === null) return false;
    const input = toNewRentalInput(current, { ...unit, rentalCompanyId: unit.rentalCompanyId }, projectId);
    const done = await save.run(async ({ apiBaseUrl: base, locale }) => {
      await createRental(base, input, locale);
      return true;
    });
    if (!done) return false;
    onSaved();
    return true;
  }, [identityMode, values, projectId, unit, save, onSaved]);

  return {
    values,
    projectId,
    projectLocked: scopeProjectId !== null,
    set,
    setTenant,
    addTenant,
    removeTenant,
    setVehicle,
    addVehicle,
    removeVehicle,
    problem,
    units: projectUnits,
    unitsLoading: units.loading,
    unitsFailure: units.failure,
    unitsLoaded: units.data !== null && !units.loading,
    unit,
    identityMode,
    settingsLoading: settings.loading,
    settingsFailure: settings.failure,
    reloadSettings: settings.reload,
    submit,
    saving: save.pending,
    saveFailure: save.failure,
  };
}
