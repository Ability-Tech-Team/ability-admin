"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import CloseButton from "@/src/components/CloseButton";
import FormField from "@/src/components/FormField";
import ModalWrapper from "@/src/components/ModalWrapper";
import type { ProjectOption } from "@/src/services/projects";
import { useAddRental } from "../hooks/useAddRental";
import type { NewRentalProblem } from "../schema";
import { fieldInput } from "./formStyles";
import TenantEditor from "./TenantEditor";
import VehicleEditor from "./VehicleEditor";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  projects: ProjectOption[] | null;
  projectsUnavailable: boolean;
  /** The list's project, where the form starts. */
  initialProjectId: number | null;
  onClose: () => void;
};

/**
 * Add Rent on Unit: books a unit for a tenant, their relatives and their cars. It is a booking,
 * not a request, so it doesn't join the Rental Requests list.
 */
export default function AddRentalModal({
  apiBaseUrl,
  portalBaseUrl,
  projects,
  projectsUnavailable,
  initialProjectId,
  onClose,
}: Props) {
  const t = useTranslations("RentalsScreen.add");
  const tRentals = useTranslations("RentalsScreen");
  const form = useAddRental({
    apiBaseUrl,
    portalBaseUrl,
    initialProjectId,
    onSaved: () => toast.success(t("saved")),
  });
  const { values, set } = form;
  const [vehiclesOpen, setVehiclesOpen] = useState(true);
  const notReady = form.projectId !== null && form.identityMode === null;

  const problemText = (problem: NewRentalProblem) => {
    switch (problem.kind) {
      case "identityFile":
        return t("problems.identityFile", { tenant: problem.tenant, slot: t(`slots.${problem.slot}`) });
      case "tenantRequired":
      case "idNumberLength":
      case "duplicateIdNumber":
        return t(`problems.${problem.kind}`, { tenant: problem.tenant });
      case "vehicleIncomplete":
      case "plateText":
      case "plateNumber":
        return t(`problems.${problem.kind}`, { vehicle: problem.vehicle });
      default:
        return t(`problems.${problem.kind}`);
    }
  };

  return (
    <ModalWrapper onClose={onClose} width="max-w-[760px]" labelledBy="add-rental-title">
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await form.submit()) onClose();
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4">
          <h2 id="add-rental-title" className="text-[15px] font-bold text-gray-900">
            {t("title")}
          </h2>
          <CloseButton onClick={onClose} label={tRentals("review.close")} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6">
          <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
            {/* Project */}
            <FormField label={t("project")} required>
              <select
                value={form.projectId ?? ""}
                disabled={projectsUnavailable || form.projectLocked}
                onChange={(event) => set("projectId", event.target.value ? Number(event.target.value) : null)}
                className={`${fieldInput} bg-white`}
              >
                <option value="">{t("chooseProject")}</option>
                {(projects ?? []).map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
              {projectsUnavailable && <p className="mt-1 text-[11px] text-amber-700">{tRentals("projectsUnavailable")}</p>}
            </FormField>

            {/* Unit: the project's units that can be rented now */}
            <div>
              <FormField label={t("unit")} required>
                <select
                  value={values.unitId ?? ""}
                  disabled={form.projectId === null || form.unitsLoading}
                  onChange={(event) => set("unitId", event.target.value ? Number(event.target.value) : null)}
                  className={`${fieldInput} bg-white`}
                >
                  <option value="">{form.unitsLoading ? t("unitsLoading") : t("chooseUnit")}</option>
                  {form.units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {[unit.unitNumber, unit.unitTypeName].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
                {form.unitsLoaded && form.units.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700">{t("noUnits")}</p>
                )}
              </FormField>
              {form.unitsFailure && <ApiFailureNotice className="mt-1" failure={form.unitsFailure} />}
            </div>

            {/* Fee: CreateRentalTenantDto takes no amount yet. */}
            <FormField label={t("fee")}>
              <input
                type="number"
                disabled
                title={tRentals("notAvailableYet")}
                placeholder={tRentals("notAvailableYet")}
                className={fieldInput}
              />
            </FormField>
            <div className="hidden sm:block" />

            <FormField label={t("startDate")} required>
              <input
                type="date"
                value={values.startDate}
                onChange={(event) => set("startDate", event.target.value)}
                className={fieldInput}
              />
            </FormField>
            <FormField label={t("endDate")} required>
              <input
                type="date"
                value={values.endDate}
                min={values.startDate || undefined}
                onChange={(event) => set("endDate", event.target.value)}
                className={fieldInput}
              />
            </FormField>
          </div>

          {form.settingsFailure && (
            <ApiFailureNotice failure={form.settingsFailure} onRetry={form.reloadSettings} />
          )}
          {form.projectId !== null && form.settingsLoading && (
            <p className="text-[11px] text-gray-500">{t("settingsLoading")}</p>
          )}

          {/* Tenants */}
          <section aria-label={t("tenants")} className="flex min-w-0 flex-col gap-3">
            {values.tenants.map((tenant, index) => (
              <TenantEditor
                key={tenant.key}
                tenant={tenant}
                index={index}
                identityMode={form.identityMode}
                onChange={(patch) => form.setTenant(tenant.key, patch)}
                onRemove={index > 0 ? () => form.removeTenant(tenant.key) : undefined}
              />
            ))}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={form.addTenant}
                className="rounded-lg border border-blue-600 px-3 py-1.5 text-[11px] font-medium text-blue-600 transition-colors hover:bg-blue-50"
              >
                {t("addTenant")}
              </button>
            </div>
          </section>

          {/* Vehicles */}
          <section className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-3">
            <h3>
              <button
                type="button"
                aria-expanded={vehiclesOpen}
                aria-controls="add-rental-vehicles"
                onClick={() => setVehiclesOpen((open) => !open)}
                className="flex items-center gap-2 rounded-md px-1 py-1 text-start text-[12px] font-semibold text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <svg
                  aria-hidden="true"
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  className={vehiclesOpen ? "" : "-rotate-90 rtl:rotate-90"}
                >
                  <path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                {t("vehicles")}
              </button>
            </h3>
            <div id="add-rental-vehicles" hidden={!vehiclesOpen} className="mt-2 flex flex-col gap-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={form.addVehicle}
                  className="rounded-lg border border-blue-600 bg-white px-3 py-1.5 text-[11px] font-medium text-blue-600 transition-colors hover:bg-blue-50"
                >
                  {t("addVehicle")}
                </button>
              </div>
              {values.vehicles.length === 0 && <p className="px-1 text-[11px] text-gray-500">{t("noVehicles")}</p>}
              {values.vehicles.map((vehicle, index) => (
                <VehicleEditor
                  key={vehicle.key}
                  vehicle={vehicle}
                  index={index}
                  onChange={(patch) => form.setVehicle(vehicle.key, patch)}
                  onRemove={() => form.removeVehicle(vehicle.key)}
                />
              ))}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-2 px-6 pt-4" aria-live="polite">
          {form.problem && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-[12px] text-red-700">
              {problemText(form.problem)}
            </p>
          )}
          {form.saveFailure && <ApiFailureNotice failure={form.saveFailure} />}
          <p className="text-[11px] text-gray-500">{t("bookingNote")}</p>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-3 px-6 pt-4 pb-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-[12px] font-medium text-gray-600 transition-colors hover:bg-gray-50"
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={form.saving || notReady}
            className="rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {form.saving ? t("sending") : t("submit")}
          </button>
        </div>
      </form>
    </ModalWrapper>
  );
}
