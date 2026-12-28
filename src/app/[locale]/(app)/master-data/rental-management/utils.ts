import {
  ID_TYPE,
  REQUEST_FILE_LABEL,
  WALK_IN_STATUS,
  type NewRentalInput,
  type RentalAttachment,
  type RentalPerson,
  type RentalVehicle,
} from "@/src/services/rentals";
import { identitySlots, plateNumber, vehicleStarted } from "./schema";
import type { IdentitySlot, NewRentalValues, NewTenantValues, NewVehicleValues } from "./types";

const yellow = "border border-yellow-300 bg-yellow-50 text-yellow-600";
const green = "border border-green-300 bg-green-50 text-green-600";
const red = "border border-red-300 bg-red-50 text-red-600";
const gray = "border border-gray-300 bg-gray-50 text-gray-600";
const blue = "border border-[#bedbff] bg-[#eff6ff] text-[#1447e6]";

const statusClass: Record<number, string> = {
  [WALK_IN_STATUS.PENDING]: yellow,
  [WALK_IN_STATUS.ACCEPTED]: green,
  [WALK_IN_STATUS.REJECTED]: red,
  [WALK_IN_STATUS.UNIT_RESERVED]: blue,
};

/** The badge colours of a request's status; an unknown one is grey, never "accepted". */
export function statusBadgeClass(statusId: number | null): string {
  return statusId === null ? gray : (statusClass[statusId] ?? gray);
}

/** The badge colours of a person's or request's photo verification. */
export function photoBadgeClass(verified: boolean): string {
  return verified ? green : yellow;
}

/** A person's ID type, by the API's id when its lookup name is missing. */
export function isPassport(person: RentalPerson): boolean {
  return person.idType?.id === ID_TYPE.PASSPORT;
}

/** A plate as the request's files name it (`Car: <plate_text> <plate_number>`). */
function plateLabel(vehicle: RentalVehicle): string | null {
  if (!vehicle.plateText && !vehicle.plateNumber) return null;
  return `Car: ${vehicle.plateText ?? ""} ${vehicle.plateNumber ?? ""}`;
}

export type PersonDocuments = {
  /** The ID photos the person's ID type has, each with its file or null when it is missing. */
  identity: { slot: IdentitySlot; file: RentalAttachment | null }[];
  face: RentalAttachment | null;
  /** Files of each of the person's vehicles, in the vehicles' order. */
  vehicles: RentalAttachment[][];
  /** The person's other files, so nothing they sent is hidden. */
  other: RentalAttachment[];
};

/**
 * A person's files, sorted the way the community app labels them (`ID front`, `ID back`,
 * `Face photo`, and `… Car: <plate>` for a car's papers). Files are matched by the person's own
 * request row; the API lists the newest first, so the first file of a label is the current one.
 */
export function personDocuments(person: RentalPerson, attachments: readonly RentalAttachment[]): PersonDocuments {
  const own = attachments.filter((attachment) => attachment.requestId === person.id);
  const used = new Set<string>();
  const take = (match: (attachment: RentalAttachment) => boolean) => {
    const found = own.find((attachment) => !used.has(attachment.id) && match(attachment)) ?? null;
    if (found) used.add(found.id);
    return found;
  };
  const labelled = (label: string) => (attachment: RentalAttachment) => attachment.description === label;

  // A passport's photo page is its `ID front`.
  const identity = isPassport(person)
    ? [{ slot: "passport" as const, file: take(labelled(REQUEST_FILE_LABEL.ID_FRONT)) }]
    : [
        { slot: "front" as const, file: take(labelled(REQUEST_FILE_LABEL.ID_FRONT)) },
        { slot: "back" as const, file: take(labelled(REQUEST_FILE_LABEL.ID_BACK)) },
      ];
  const face = take(labelled(REQUEST_FILE_LABEL.FACE_PHOTO));

  const vehicles = person.vehicles.map((vehicle) => {
    const plate = plateLabel(vehicle);
    if (!plate) return [];
    const files = own.filter(
      (attachment) => !used.has(attachment.id) && (attachment.description ?? "").endsWith(plate),
    );
    for (const file of files) used.add(file.id);
    return files;
  });

  return { identity, face, vehicles, other: own.filter((attachment) => !used.has(attachment.id)) };
}

/** Image types every browser shows; a HEIC photo, a PDF or anything else stays a link. */
const PREVIEWABLE_IMAGE = /\.(avif|bmp|gif|jpe?g|png|webp)$/i;

/** Whether a file can be shown inline, by its name or else by its link's path (signed links carry a query). */
export function isPreviewableImage(attachment: RentalAttachment): boolean {
  if (PREVIEWABLE_IMAGE.test(attachment.fileName)) return true;
  try {
    return PREVIEWABLE_IMAGE.test(new URL(attachment.url).pathname);
  } catch {
    return false;
  }
}

const isoDateTime = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

/**
 * When a person's photos were verified, in the page's language with Latin digits. The API stores
 * Cairo's wall-clock time (`getCurrentCairoDate`), so it is shown as written, whatever the
 * browser's zone; anything else is shown as it came.
 */
export function formatVerifiedAt(value: string, locale: string): string {
  const match = isoDateTime.exec(value);
  if (!match) return value;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, hour, minute)));
}

/** Files of the request that belong to none of its people (an older request's, for instance). */
export function unassignedAttachments(
  people: readonly RentalPerson[],
  attachments: readonly RentalAttachment[],
): RentalAttachment[] {
  const ids = new Set(people.map((person) => person.id));
  return attachments.filter((attachment) => attachment.requestId === null || !ids.has(attachment.requestId));
}

/** A key for a new list entry in the Add Rent on Unit form. */
export function newKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export const blankTenant = (): NewTenantValues => ({
  key: newKey(),
  name: "",
  idType: ID_TYPE.NATIONAL_ID,
  idNumber: "",
  mobileNumber: "",
  relation: "",
  identityFiles: {},
});

export const blankVehicle = (): NewVehicleValues => ({
  key: newKey(),
  make: "",
  model: "",
  plateText: "",
  plateNumber: "",
  files: [],
});

/** The request body's people and cars from the form; a vehicle left untouched is left out. */
export function toNewRentalInput(
  values: NewRentalValues,
  unit: { id: number; unitNumber: string; rentalCompanyId: number },
  projectId: number,
): NewRentalInput {
  const [primary, ...others] = values.tenants;
  // Only the photos the person's ID type has: a passport has no back.
  const files = (tenant: NewTenantValues) =>
    identitySlots(tenant.idType).flatMap((slot) => {
      const file = tenant.identityFiles[slot];
      return file ? [file] : [];
    });
  return {
    projectId,
    unitId: unit.id,
    unitNumber: unit.unitNumber,
    rentalCompanyId: unit.rentalCompanyId,
    startDate: values.startDate,
    endDate: values.endDate,
    tenant: { ...primary, files: files(primary) },
    relatives: others.map((tenant) => ({ ...tenant, files: files(tenant) })),
    vehicles: values.vehicles.filter(vehicleStarted).map((vehicle) => ({
      make: vehicle.make,
      model: vehicle.model,
      plateText: vehicle.plateText,
      plateNumber: plateNumber(vehicle.plateNumber) ?? 0,
      files: vehicle.files,
    })),
  };
}
