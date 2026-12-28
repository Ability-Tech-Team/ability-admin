import { z } from "zod";
import { apiGet, apiPost, type ApiQuery } from "@/src/lib/apiClient";
import { readProjectId } from "@/src/lib/projectQuery";

/**
 * Rental requests, as the Community Admin API serves them: `/admin/rentals/...`
 * (ability-crm-api/libs/domain/src/rentals: rentals.controller.ts, rentals.service.ts).
 *
 * - Rental requests are the API's walk-in requests: sent from the community app, by a broker or
 *   by a tenant, they wait to be accepted (which books the unit) or rejected. The app's requests
 *   carry each person's ID photos and face photo, and their cars (apps/community-api/src/rentals).
 * - Staff can also rent a unit out directly (`POST /rentals/tenants`). That makes a booking, not a
 *   request, so it doesn't appear in the requests list.
 *
 * Each call resolves with the adapted answer or throws: `ApiError` (src/lib/apiClient.ts)
 * when the API refuses or can't be reached, `RentalsAnswerError` when an answer doesn't
 * have the expected shape.
 */

export class RentalsAnswerError extends Error {
  constructor(route: string) {
    super(`The ${route} answer doesn't have the expected shape`);
    this.name = "RentalsAnswerError";
  }
}

function parse<S extends z.ZodType>(schema: S, result: unknown, route: string): z.infer<S> {
  const parsed = schema.safeParse(result);
  if (!parsed.success) throw new RentalsAnswerError(route);
  return parsed.data;
}

// ---- The backend's ids (libs/core/src/common/enums/shared.enum.ts) ----

/** `walkInTenantStatusEnums`: a request's `rental_status_id` (its `status_id`). */
export const WALK_IN_STATUS = {
  PENDING: 1,
  ACCEPTED: 2,
  REJECTED: 3,
  UNIT_RESERVED: 4,
} as const;

export const WALK_IN_STATUS_IDS = Object.values(WALK_IN_STATUS);

/**
 * The Face ID review queue, and Rental Requests' "Needs review": the accepted requests
 * (`rental_status=2`, the user's instruction of 2026-12-28). Staff check each person's photos,
 * enroll them at the gates by hand and mark them verified (`POST .../photo-verification`).
 */
export const FACE_ID_REVIEW_STATUS = WALK_IN_STATUS.ACCEPTED;

/** `walkInTenantSourceEnums`: who sent a request. */
export const WALK_IN_SOURCE = {
  BROKER: 1,
  TENANT: 2,
  COMMUNITY_APP: 3,
} as const;

export const WALK_IN_SOURCE_IDS = Object.values(WALK_IN_SOURCE);

/**
 * `identificationTypeEnums` (the `id_types` lookup). The backend notes these ids follow the
 * walk-in convention and may differ in a deployment's lookup table.
 */
export const ID_TYPE = {
  PASSPORT: 1,
  NATIONAL_ID: 2,
} as const;

export type IdTypeId = (typeof ID_TYPE)[keyof typeof ID_TYPE];

/**
 * How the community app labels a person's files (`description`, apps/community-api/src/rentals):
 * a passport has its photo page as `ID front` and no back.
 */
export const REQUEST_FILE_LABEL = {
  ID_FRONT: "ID front",
  ID_BACK: "ID back",
  FACE_PHOTO: "Face photo",
} as const;

/** Accept and reject both take pending and unit-reserved requests. */
export function walkInActions(statusId: number | null) {
  const open = statusId === WALK_IN_STATUS.PENDING || statusId === WALK_IN_STATUS.UNIT_RESERVED;
  return { accept: open, reject: open };
}

/** The most a rejection reason can hold (`RejectWalkInRequestDto`, `reject_reason` VARCHAR(255)). */
export const REJECT_REASON_MAX_LENGTH = 255;

// ---- Shared pieces ----

/** The API writes dates as `YYYY-MM-DD`, `""` or null when there is none. */
const dateText = z
  .string()
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

const optionalText = z
  .string()
  .nullable()
  .optional()
  .transform((value) => value ?? null);

const named = z.object({ id: z.number().int(), name: z.string().nullable().optional() }).nullable().optional();

export type Named = { id: number; name: string | null };

function toNamed(value: z.infer<typeof named>): Named | null {
  return value ? { id: value.id, name: value.name ?? null } : null;
}

/** A car as a request stores it (`cars` JSON: the app's `RentalCarDto`, the CRM's `CarDto`). */
export type RentalVehicle = {
  make: string | null;
  model: string | null;
  plateText: string | null;
  plateNumber: string | null;
};

const textOrNumber = z
  .union([z.string(), z.number()])
  .nullable()
  .optional()
  .transform((value) => (value === null || value === undefined || value === "" ? null : String(value)));

const carSchema = z.object({
  make: textOrNumber,
  model: textOrNumber,
  plate_text: textOrNumber,
  plate_number: textOrNumber,
});

const carsSchema = z
  .array(carSchema)
  .nullable()
  .optional()
  .transform((cars) => cars ?? []);

function toVehicle(car: z.infer<typeof carSchema>): RentalVehicle {
  return { make: car.make, model: car.model, plateText: car.plate_text, plateNumber: car.plate_number };
}

export type RentalPerson = {
  /** The person's own request row: the request's id for the tenant, the relative's row otherwise. */
  id: number;
  name: string;
  /** In the request's language. */
  idType: Named | null;
  idNumber: string;
  mobileNumber: string | null;
  email: string | null;
  /** null for the tenant. */
  relation: string | null;
  vehicles: RentalVehicle[];
  /** Whether staff marked the person's photos verified; null when the API doesn't say. */
  photoVerified: boolean | null;
  /** When, as the API's Cairo date-time (`YYYY-MM-DDTHH:mm…`); null when not verified. */
  photoVerifiedAt: string | null;
};

export type RentalAttachment = {
  id: string;
  /** The request row it belongs to (a person's), when the API says. */
  requestId: number | null;
  fileName: string;
  /** A short-lived signed link (the API's MediaUrlInterceptor). */
  url: string;
  /** What the file is, e.g. `ID front` or `Driver's license - Car: ABC 123`. */
  description: string | null;
  /** Whose document it is. */
  ownerName: string | null;
};

const attachmentSchema = z.object({
  id: z.string(),
  request_id: z.number().int().nullable().optional(),
  file_name: z.string(),
  file_path: z.string(),
  description: optionalText,
  customer_name: optionalText,
});

function toAttachment(media: z.infer<typeof attachmentSchema>): RentalAttachment {
  return {
    id: media.id,
    requestId: media.request_id ?? null,
    fileName: media.file_name,
    url: media.file_path,
    description: media.description || null,
    ownerName: media.customer_name,
  };
}

const pageTotals = {
  total_count: z.number().int().nonnegative(),
  total_pages: z.number().int().nonnegative(),
};

export type Page<T> = { items: T[]; totalCount: number; totalPages: number };

/** The fields a request search can match, one at a time (`SearchWalkInRentalRequestsDto`). */
export type SearchField = "customer_name" | "unit_number" | "id_number" | "id";

export const SEARCH_FIELDS: readonly SearchField[] = ["customer_name", "unit_number", "id_number", "id"];

// ---- GET /rentals/units ----

export type RentableUnitOwner = {
  id: number;
  name: string;
  code: string | null;
  mobileNumber: string | null;
  email: string | null;
  idNumber: string;
};

/** A unit that can be rented now: active, not locked, eligible for rent, with an active owner and no live rental. */
export type RentableUnit = {
  id: number;
  unitNumber: string;
  projectId: number;
  /** In the request's language. */
  projectName: string | null;
  /** In the request's language. */
  unitTypeName: string | null;
  floor: number | null;
  address: string | null;
  isActive: boolean;
  isFurnished: boolean;
  /** The company that rents the unit out; a rental needs one. */
  rentalCompanyId: number | null;
  owner: RentableUnitOwner | null;
  /** Live legal or finance blocks on the unit. */
  activeBlocks: number;
};

export type RentableUnitsPage = { units: RentableUnit[]; totalCount: number; totalPages: number };

const rentableUnitSchema = z.object({
  id: z.number().int(),
  unit_number: z.string(),
  project_id: z.number().int(),
  project_name: z.string().nullable().optional(),
  is_active: z.number().int(),
  rental_company_id: z.number().int().nullable().optional(),
  owner: z
    .object({
      id: z.number().int(),
      customer_name: z.string(),
      customer_code: z.string().nullable().optional(),
      mobile_number: z.string().nullable().optional(),
      email: z.string().nullable().optional(),
      id_number: z.string(),
    })
    .nullable(),
  active_unit_blocks: z.array(z.unknown()).nullable().optional(),
  unit_specifications: z.object({
    floor: z.number().int().nullable().optional(),
    address: z.string().nullable().optional(),
    is_furnished: z.number().int().nullable().optional(),
    unit_type_name: z.string().nullable().optional(),
  }),
});

const rentableUnitsPageSchema = z.union([
  // No unit matches: the service answers an empty array instead of a page.
  z.array(z.never()).length(0),
  z.object({
    total_count: z.number().int().nonnegative(),
    total_pages: z.number().int().nonnegative(),
    units: z.array(rentableUnitSchema),
  }),
]);

export function toRentableUnitsPage(result: unknown): RentableUnitsPage {
  const data = parse(rentableUnitsPageSchema, result, "rentals/units");
  if (Array.isArray(data)) return { units: [], totalCount: 0, totalPages: 0 };
  return {
    totalCount: data.total_count,
    totalPages: data.total_pages,
    units: data.units.map((unit) => ({
      id: unit.id,
      unitNumber: unit.unit_number,
      projectId: unit.project_id,
      projectName: unit.project_name ?? null,
      unitTypeName: unit.unit_specifications.unit_type_name ?? null,
      floor: unit.unit_specifications.floor ?? null,
      address: unit.unit_specifications.address ?? null,
      isActive: unit.is_active === 1,
      isFurnished: unit.unit_specifications.is_furnished === 1,
      rentalCompanyId: unit.rental_company_id ?? null,
      owner: unit.owner
        ? {
            id: unit.owner.id,
            name: unit.owner.customer_name,
            code: unit.owner.customer_code ?? null,
            mobileNumber: unit.owner.mobile_number ?? null,
            email: unit.owner.email ?? null,
            idNumber: unit.owner.id_number,
          }
        : null,
      activeBlocks: unit.active_unit_blocks?.length ?? 0,
    })),
  };
}

/** The project's rentable units, in the API's order (`GetUnitsDto` declares `page` and `limit`). */
export async function fetchRentableUnits(
  apiBaseUrl: string,
  projectId: number | null,
  page: number,
  limit: number,
  locale: string,
): Promise<RentableUnitsPage> {
  const result = await apiGet(apiBaseUrl, "/rentals/units", { project_id: readProjectId(projectId), page, limit }, { locale });
  return toRentableUnitsPage(result);
}

// ---- POST /rentals/tenants (a unit rented out by staff) ----

export type NewRentalPerson = {
  name: string;
  idType: IdTypeId;
  idNumber: string;
  /** Empty: none. */
  mobileNumber: string;
  /** The person's ID or passport photos. */
  files: readonly File[];
};

export type NewRentalRelative = NewRentalPerson & {
  /** Empty: none. */
  relation: string;
};

export type NewRentalVehicle = {
  make: string;
  model: string;
  /** Sent without spaces, as `customer_cars.plate_text` holds 5 characters. */
  plateText: string;
  plateNumber: number;
  files: readonly File[];
};

export type NewRentalInput = {
  projectId: number;
  unitId: number;
  unitNumber: string;
  /** The unit's rental company; the API requires one. */
  rentalCompanyId: number;
  startDate: string;
  endDate: string;
  tenant: NewRentalPerson;
  relatives: readonly NewRentalRelative[];
  /** The tenant's cars. */
  vehicles: readonly NewRentalVehicle[];
};

/**
 * The multipart body `CreateRentalTenantDto` accepts (AnyFilesInterceptor). `relatives` and `cars`
 * go as JSON, which the DTO parses; `total_tenant_count` is the tenant plus the relatives, as the
 * API checks. Files are named the way `createRentalTenant` reads them: `tenant_files`,
 * `relative_<i>_files` and `tenant_car_<i>_files`.
 */
export function buildNewRentalForm(input: NewRentalInput): FormData {
  const form = new FormData();
  form.append("project_id", String(input.projectId));
  form.append("unit_id", String(input.unitId));
  form.append("unit_number", input.unitNumber);
  form.append("rental_company_id", String(input.rentalCompanyId));
  form.append("customer_name", input.tenant.name.trim());
  form.append("id_type", String(input.tenant.idType));
  form.append("id_number", input.tenant.idNumber.trim());
  const mobile = input.tenant.mobileNumber.trim();
  if (mobile) form.append("mobile_number", mobile);
  form.append("start_date", input.startDate);
  form.append("end_date", input.endDate);
  form.append("total_tenant_count", String(1 + input.relatives.length));

  if (input.relatives.length > 0) {
    form.append(
      "relatives",
      JSON.stringify(
        input.relatives.map((relative) => {
          const relativeMobile = relative.mobileNumber.trim();
          const relation = relative.relation.trim();
          return {
            customer_name: relative.name.trim(),
            id_type: relative.idType,
            id_number: relative.idNumber.trim(),
            ...(relativeMobile && { mobile_number: relativeMobile }),
            ...(relation && { relative_relation: relation }),
          };
        }),
      ),
    );
  }
  if (input.vehicles.length > 0) {
    form.append(
      "cars",
      JSON.stringify(
        input.vehicles.map((vehicle) => ({
          make: vehicle.make.trim(),
          model: vehicle.model.trim(),
          plate_text: vehicle.plateText.replace(/\s/g, ""),
          plate_number: vehicle.plateNumber,
        })),
      ),
    );
  }

  for (const file of input.tenant.files) form.append("tenant_files", file);
  input.relatives.forEach((relative, index) => {
    for (const file of relative.files) form.append(`relative_${index}_files`, file);
  });
  input.vehicles.forEach((vehicle, index) => {
    for (const file of vehicle.files) form.append(`tenant_car_${index}_files`, file);
  });
  return form;
}

export async function createRental(apiBaseUrl: string, input: NewRentalInput, locale: string) {
  await apiPost(apiBaseUrl, "/rentals/tenants", buildNewRentalForm(input), { locale });
}

// ---- GET /rentals/walk-in-requests ----

export type WalkInFilter = {
  searchField: SearchField;
  /** Tenant name and unit number match a part, the request number exactly. */
  search: string;
  projectId: number | null;
  statusId: number | null;
  sourceId: number | null;
};

export type WalkInListItem = {
  id: number;
  unitNumber: string | null;
  projectId: number;
  projectName: string | null;
  tenantName: string;
  idNumber: string;
  mobileNumber: string | null;
  startDate: string | null;
  endDate: string | null;
  statusId: number;
  statusName: string | null;
  sourceId: number;
  sourceName: string | null;
  rejectReason: string | null;
  /** Whether every person on the request has verified photos; null when the API doesn't say. */
  allPhotosVerified: boolean | null;
};

/** The API's photo-verification flags (since `df91071`), read as unknown on an older API. */
const optionalFlag = z
  .boolean()
  .nullable()
  .optional()
  .transform((value) => value ?? null);

const walkInListSchema = z.object({
  ...pageTotals,
  reservations: z.array(
    z.object({
      id: z.number().int(),
      unit_number: optionalText,
      project_id: z.number().int(),
      project_name: optionalText,
      start_date: dateText,
      end_date: dateText,
      tenant_name: z.string(),
      mobile_number: optionalText,
      rental_status_id: z.number().int(),
      rental_status_name: optionalText,
      id_number: z.string(),
      reject_reason: optionalText,
      source_id: z.number().int(),
      source_name: optionalText,
      all_photos_verified: optionalFlag,
    }),
  ),
});

export function toWalkInPage(result: unknown): Page<WalkInListItem> {
  const data = parse(walkInListSchema, result, "rentals/walk-in-requests");
  return {
    totalCount: data.total_count,
    totalPages: data.total_pages,
    items: data.reservations.map((request) => ({
      id: request.id,
      unitNumber: request.unit_number,
      projectId: request.project_id,
      projectName: request.project_name,
      tenantName: request.tenant_name,
      idNumber: request.id_number,
      mobileNumber: request.mobile_number,
      startDate: request.start_date,
      endDate: request.end_date,
      statusId: request.rental_status_id,
      statusName: request.rental_status_name,
      sourceId: request.source_id,
      sourceName: request.source_name,
      rejectReason: request.reject_reason,
      allPhotosVerified: request.all_photos_verified,
    })),
  };
}

/** The largest request number the API's integer `id` takes. */
const MAX_REQUEST_ID = 2_147_483_647;

/** A request number as typed, or null when it isn't one (the DTO's `id` is an integer). */
export function requestNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,10}$/.test(trimmed)) return null;
  const id = Number(trimmed);
  return id >= 1 && id <= MAX_REQUEST_ID ? id : null;
}

/**
 * The list's query, or null when the search can match nothing: a request number search with
 * something else typed, which the API would refuse (400).
 */
export function walkInQuery(filter: WalkInFilter): ApiQuery | null {
  const search = filter.search.trim();
  let searchQuery: ApiQuery = {};
  if (search && filter.searchField === "id") {
    const id = requestNumber(search);
    if (id === null) return null;
    searchQuery = { id };
  } else if (search && SEARCH_FIELDS.includes(filter.searchField)) {
    searchQuery = { [filter.searchField]: search };
  }
  return {
    ...searchQuery,
    project_id: readProjectId(filter.projectId),
    rental_status: filter.statusId ?? undefined,
    source: filter.sourceId ?? undefined,
  };
}

export async function fetchWalkInRequests(
  apiBaseUrl: string,
  filter: WalkInFilter,
  page: number,
  limit: number,
  locale: string,
): Promise<Page<WalkInListItem>> {
  const query = walkInQuery(filter);
  if (!query) return { items: [], totalCount: 0, totalPages: 0 };
  const result = await apiGet(apiBaseUrl, "/rentals/walk-in-requests", { ...query, page, limit }, { locale });
  return toWalkInPage(result);
}

// ---- GET /rentals/walk-in-requests/:id ----

export type WalkInDetail = {
  id: number;
  unitNumber: string | null;
  projectId: number;
  projectName: string | null;
  startDate: string | null;
  endDate: string | null;
  statusId: number;
  statusName: string | null;
  rejectReason: string | null;
  accessCardNumber: string | null;
  notes: string | null;
  totalTenantCount: number | null;
  rentalCompanyName: string | null;
  sourceName: string | null;
  delegate: { name: string | null; nationalId: string | null; phoneNumber: string | null } | null;
  tenant: RentalPerson;
  relatives: RentalPerson[];
  attachments: RentalAttachment[];
};

const personFields = {
  id: z.number().int(),
  customer_name: z.string(),
  id_type: named,
  id_number: z.string(),
  mobile_number: optionalText,
  email: optionalText,
  cars: carsSchema,
  is_photo_verified: optionalFlag,
  photo_verified_at: optionalText,
};

const walkInDetailSchema = z.object({
  reservation: z.object({
    id: z.number().int(),
    unit_number: optionalText,
    project_id: z.number().int(),
    project_name: optionalText,
    start_date: dateText,
    end_date: dateText,
    rental_status_id: z.number().int(),
    rental_status_name: optionalText,
    reject_reason: optionalText,
    access_card_number: optionalText,
    notes: optionalText,
    total_tenant_count: z.number().int().nullable().optional(),
    rental_company_name: optionalText,
    source_name: optionalText,
    delegate: z
      .object({ name: optionalText, national_id: optionalText, phone_number: optionalText })
      .nullable()
      .optional(),
  }),
  tenant: z.object(personFields),
  relatives: z.array(z.object({ ...personFields, relative_relation: optionalText })),
  media: z.array(attachmentSchema),
});

type PersonRow = z.infer<typeof walkInDetailSchema>["tenant"] & { relative_relation?: string | null };

function toPerson(row: PersonRow): RentalPerson {
  return {
    id: row.id,
    name: row.customer_name,
    idType: toNamed(row.id_type),
    idNumber: row.id_number,
    mobileNumber: row.mobile_number,
    email: row.email,
    relation: row.relative_relation ?? null,
    vehicles: row.cars.map(toVehicle),
    photoVerified: row.is_photo_verified,
    photoVerifiedAt: row.is_photo_verified ? row.photo_verified_at : null,
  };
}

export function toWalkInDetail(result: unknown): WalkInDetail {
  const data = parse(walkInDetailSchema, result, "rentals/walk-in-requests/:id");
  const { reservation } = data;
  return {
    id: reservation.id,
    unitNumber: reservation.unit_number,
    projectId: reservation.project_id,
    projectName: reservation.project_name,
    startDate: reservation.start_date,
    endDate: reservation.end_date,
    statusId: reservation.rental_status_id,
    statusName: reservation.rental_status_name,
    rejectReason: reservation.reject_reason,
    accessCardNumber: reservation.access_card_number,
    notes: reservation.notes,
    totalTenantCount: reservation.total_tenant_count ?? null,
    rentalCompanyName: reservation.rental_company_name,
    sourceName: reservation.source_name,
    delegate: reservation.delegate
      ? {
          name: reservation.delegate.name,
          nationalId: reservation.delegate.national_id,
          phoneNumber: reservation.delegate.phone_number,
        }
      : null,
    tenant: toPerson(data.tenant),
    relatives: data.relatives.map(toPerson),
    attachments: data.media.map(toAttachment),
  };
}

/**
 * One request with its people and files. `projectId` is the request's own, or `ALL_PROJECTS_ID`
 * (1), which reads it from any project.
 */
export async function fetchWalkInRequest(
  apiBaseUrl: string,
  id: number,
  projectId: number,
  locale: string,
): Promise<WalkInDetail> {
  const result = await apiGet(apiBaseUrl, `/rentals/walk-in-requests/${id}`, { project_id: projectId }, { locale });
  return toWalkInDetail(result);
}

// ---- POST /rentals/walk-in-requests/:id/accept | reject ----

/** Accepting books the unit for the request's people. `projectId` is the request's own. */
export async function acceptWalkInRequest(apiBaseUrl: string, id: number, projectId: number, locale: string) {
  await apiPost(apiBaseUrl, `/rentals/walk-in-requests/${id}/accept`, { project_id: projectId }, { locale });
}

/** `RejectWalkInRequestDto`: a non-empty `reason`, and the request's own project. */
export async function rejectWalkInRequest(
  apiBaseUrl: string,
  id: number,
  projectId: number,
  reason: string,
  locale: string,
) {
  await apiPost(
    apiBaseUrl,
    `/rentals/walk-in-requests/${id}/reject`,
    { project_id: projectId, reason: reason.trim() },
    { locale },
  );
}

// ---- POST /rentals/walk-in-requests/:id/photo-verification ----

/**
 * Marks one person's photos verified, or takes the mark back (`WalkInPhotoVerificationDto`).
 * `personId` is the person's own request row (`RentalPerson.id`: the request's for the tenant, the
 * relative's otherwise), and `projectId` the request's. The API takes only accepted requests
 * (400 `WALKIN_REQUEST_NOT_ACCEPTED`).
 */
export async function setPhotoVerification(
  apiBaseUrl: string,
  personId: number,
  projectId: number,
  verified: boolean,
  locale: string,
) {
  await apiPost(
    apiBaseUrl,
    `/rentals/walk-in-requests/${personId}/photo-verification`,
    { is_verified: verified, project_id: projectId },
    { locale },
  );
}
