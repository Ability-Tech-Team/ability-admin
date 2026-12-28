import type { IdTypeId } from "@/src/services/rentals";

/** The request an action acts on, with what the reject dialog names. */
export type RentalActionTarget = {
  id: number;
  /** The request's own project, which its actions name. */
  projectId: number;
  tenantName: string;
  unitNumber: string | null;
};

/** The ID photos a person gives: both sides of a national ID, or a passport's photo page. */
export type IdentitySlot = "front" | "back" | "passport";

/** A tenant in the Add Rent on Unit form; the first is the primary tenant, the rest relatives. */
export type NewTenantValues = {
  /** Keeps React's list stable while tenants are added and removed. */
  key: string;
  name: string;
  idType: IdTypeId;
  idNumber: string;
  mobileNumber: string;
  /** The relative's relationship to the primary tenant; unused for the primary tenant. */
  relation: string;
  identityFiles: Partial<Record<IdentitySlot, File>>;
};

/** A car in the Add Rent on Unit form, the primary tenant's. */
export type NewVehicleValues = {
  key: string;
  make: string;
  model: string;
  plateText: string;
  plateNumber: string;
  files: File[];
};

export type NewRentalValues = {
  projectId: number | null;
  unitId: number | null;
  startDate: string;
  endDate: string;
  tenants: NewTenantValues[];
  vehicles: NewVehicleValues[];
};

/** Rental Requests' sub-tabs: every request, or those waiting for Face ID review. */
export type RequestsView = "all" | "needsReview";
