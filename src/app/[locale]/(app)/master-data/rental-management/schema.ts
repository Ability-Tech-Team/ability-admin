import { ID_TYPE, REJECT_REASON_MAX_LENGTH, type IdTypeId, type RentableUnit } from "@/src/services/rentals";
import type { IdentityFilesMode } from "@/src/services/rentalSettings";
import type { IdentitySlot, NewRentalValues, NewVehicleValues } from "./types";

/**
 * The form rules, mirroring the API's DTOs (CreateRentalTenantDto with its RelativeDto and CarDto,
 * RejectWalkInRequestDto) so a mistake shows before the request instead of as a 400.
 */

/** The ID photos a person gives for their ID type. */
export function identitySlots(idType: IdTypeId): IdentitySlot[] {
  return idType === ID_TYPE.PASSPORT ? ["passport"] : ["front", "back"];
}

/** The most characters a plate's letters hold (`customer_cars.plate_text`), spaces left out. */
export const PLATE_TEXT_MAX_LENGTH = 5;

/** A vehicle with anything filled in; an untouched one is left out of the rental. */
export function vehicleStarted(vehicle: NewVehicleValues): boolean {
  return (
    vehicle.files.length > 0 ||
    [vehicle.make, vehicle.model, vehicle.plateText, vehicle.plateNumber].some((value) => value.trim() !== "")
  );
}

/** A plate number as typed, or null when it isn't a positive whole number the API takes. */
export function plateNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,9}$/.test(trimmed)) return null;
  const number = Number(trimmed);
  return number >= 1 ? number : null;
}

export type NewRentalProblem =
  | { kind: "required" }
  | { kind: "endBeforeStart" }
  | { kind: "noRentalCompany" }
  | { kind: "tenantRequired"; tenant: number }
  | { kind: "idNumberLength"; tenant: number }
  | { kind: "duplicateIdNumber"; tenant: number }
  | { kind: "identityFile"; tenant: number; slot: IdentitySlot }
  | { kind: "vehicleIncomplete"; vehicle: number }
  | { kind: "plateText"; vehicle: number }
  | { kind: "plateNumber"; vehicle: number };

/**
 * The first problem with a new rental, or null when it can be sent. Tenants and vehicles are
 * numbered from 1, as the form shows them. `identityFiles` is how the project's form asks for the
 * ID photos (its rental configuration).
 */
export function newRentalProblem(
  values: NewRentalValues,
  unit: RentableUnit | null,
  identityFiles: IdentityFilesMode,
): NewRentalProblem | null {
  if (values.projectId === null || !unit || !values.startDate || !values.endDate) return { kind: "required" };

  const seen = new Set<string>();
  for (const [index, tenant] of values.tenants.entries()) {
    const number = index + 1;
    const idNumber = tenant.idNumber.trim();
    if (!tenant.name.trim() || !idNumber) return { kind: "tenantRequired", tenant: number };
    if (idNumber.length < 8 || idNumber.length > 14) return { kind: "idNumberLength", tenant: number };
    // The API refuses the same ID number twice in one rental (DUPLICATE_ID_NUMBER).
    if (seen.has(idNumber)) return { kind: "duplicateIdNumber", tenant: number };
    seen.add(idNumber);
    if (identityFiles === "required") {
      const missing = identitySlots(tenant.idType).find((slot) => !tenant.identityFiles[slot]);
      if (missing) return { kind: "identityFile", tenant: number, slot: missing };
    }
  }
  // Mobile numbers are left to the API, which normalizes them (+20 ...) before checking them.

  for (const [index, vehicle] of values.vehicles.entries()) {
    if (!vehicleStarted(vehicle)) continue;
    const number = index + 1;
    const plateText = vehicle.plateText.replace(/\s/g, "");
    if (!vehicle.make.trim() || !vehicle.model.trim() || !plateText || !vehicle.plateNumber.trim()) {
      return { kind: "vehicleIncomplete", vehicle: number };
    }
    if (plateText.length > PLATE_TEXT_MAX_LENGTH) return { kind: "plateText", vehicle: number };
    if (plateNumber(vehicle.plateNumber) === null) return { kind: "plateNumber", vehicle: number };
  }

  if (values.endDate <= values.startDate) return { kind: "endBeforeStart" };
  if (unit.rentalCompanyId === null) return { kind: "noRentalCompany" };
  return null;
}

export type RejectReasonProblem = "reason" | "reasonTooLong";

/** The first problem with a rejection reason, or null. */
export function rejectReasonProblem(reason: string): RejectReasonProblem | null {
  const trimmed = reason.trim();
  if (!trimmed) return "reason";
  return trimmed.length > REJECT_REASON_MAX_LENGTH ? "reasonTooLong" : null;
}
