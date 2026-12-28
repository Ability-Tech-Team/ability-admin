import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FACE_ID_REVIEW_STATUS,
  ID_TYPE,
  RentalsAnswerError,
  WALK_IN_STATUS,
  acceptWalkInRequest,
  buildNewRentalForm,
  fetchWalkInRequest,
  fetchWalkInRequests,
  rejectWalkInRequest,
  requestNumber,
  setPhotoVerification,
  toRentableUnitsPage,
  toWalkInDetail,
  toWalkInPage,
  walkInActions,
  walkInQuery,
  type RentableUnit,
} from "./rentals";
import {
  newRentalProblem,
  plateNumber,
  rejectReasonProblem,
} from "@/src/app/[locale]/(app)/master-data/rental-management/schema";
import type { NewRentalValues } from "@/src/app/[locale]/(app)/master-data/rental-management/types";
import {
  blankTenant,
  blankVehicle,
  formatVerifiedAt,
  isPreviewableImage,
  personDocuments,
  statusBadgeClass,
  toNewRentalInput,
  unassignedAttachments,
} from "@/src/app/[locale]/(app)/master-data/rental-management/utils";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(result: unknown = { message: "OK" }) {
  const fetchImpl = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify({ result, success: true, statusCode: 200 }), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchImpl);
  return fetchImpl;
}

// Answers shaped like ability-crm-api/libs/domain/src/rentals/rentals.service.ts
// (searchWalkInRentalRequests, getWalkInRentalRequestDetails, getUnits).

describe("the rental requests list", () => {
  it("adapts a page of requests", () => {
    const page = toWalkInPage({
      total_count: 1,
      total_pages: 1,
      current_page: 1,
      reservations: [
        {
          id: 3,
          unit_number: "B-12",
          unit_id: 50,
          start_date: "2026-12-01",
          end_date: "2027-05-31",
          tenant_name: "Mohammed",
          mobile_number: "01098765432",
          rental_status_id: 1,
          rental_status_name: "Pending",
          id_number: "29804151234567",
          reject_reason: null,
          project_id: 2,
          project_name: "Marina Heights",
          source_id: 3,
          source_name: "Community app",
          rental_company_id: 3,
          rental_company_name: "Ability Rentals",
          delegate_id: null,
          created_at: "2026-11-20",
          updated_at: null,
          delegate_name: null,
          delegate_phone_number: null,
          delegate_national_id: null,
          total_tenant_count: 1,
          access_card_number: null,
          all_photos_verified: false,
        },
      ],
    });
    expect(page).toEqual({
      totalCount: 1,
      totalPages: 1,
      items: [
        {
          id: 3,
          unitNumber: "B-12",
          projectId: 2,
          projectName: "Marina Heights",
          tenantName: "Mohammed",
          idNumber: "29804151234567",
          mobileNumber: "01098765432",
          startDate: "2026-12-01",
          endDate: "2027-05-31",
          statusId: 1,
          statusName: "Pending",
          sourceId: 3,
          sourceName: "Community app",
          rejectReason: null,
          allPhotosVerified: false,
        },
      ],
    });
  });

  it("reads a list without the photo flag, from an API before df91071, as unknown", () => {
    const page = toWalkInPage({
      total_count: 1,
      total_pages: 1,
      reservations: [
        {
          id: 3,
          project_id: 2,
          tenant_name: "Mohammed",
          rental_status_id: 2,
          id_number: "29804151234567",
          source_id: 3,
        },
      ],
    });
    expect(page.items[0].allPhotosVerified).toBeNull();
  });

  it("sends the search in the chosen field with the filters, and every project (1) without one", () => {
    expect(
      walkInQuery({ searchField: "unit_number", search: " B-1 ", projectId: 2, statusId: null, sourceId: null }),
    ).toEqual({ unit_number: "B-1", project_id: 2, rental_status: undefined, source: undefined });
    expect(
      walkInQuery({ searchField: "customer_name", search: "  ", projectId: null, statusId: 1, sourceId: 3 }),
    ).toEqual({ project_id: 1, rental_status: 1, source: 3 });
  });

  it("searches a request number as the integer the DTO takes", () => {
    expect(walkInQuery({ searchField: "id", search: " 42 ", projectId: 2, statusId: null, sourceId: null })).toEqual({
      id: 42,
      project_id: 2,
      rental_status: undefined,
      source: undefined,
    });
    expect(requestNumber("0")).toBeNull();
    expect(requestNumber("2147483648")).toBeNull();
    expect(requestNumber("12a")).toBeNull();
  });

  it("finds nothing for a request number that isn't one, without asking the API (it would list everything)", async () => {
    const fetchImpl = stubFetch();
    expect(walkInQuery({ searchField: "id", search: "abc", projectId: null, statusId: null, sourceId: null })).toBeNull();
    await expect(
      fetchWalkInRequests(
        "https://api.test/admin",
        { searchField: "id", search: "abc", projectId: null, statusId: null, sourceId: null },
        1,
        20,
        "en",
      ),
    ).resolves.toEqual({ items: [], totalCount: 0, totalPages: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("lists the Face ID review queue as the accepted requests (rental_status=2)", async () => {
    expect(FACE_ID_REVIEW_STATUS).toBe(2);
    const fetchImpl = stubFetch({ total_count: 0, total_pages: 0, current_page: 1, reservations: [] });
    await fetchWalkInRequests(
      "https://api.test/admin",
      { searchField: "customer_name", search: "", projectId: 2, statusId: FACE_ID_REVIEW_STATUS, sourceId: null },
      1,
      20,
      "en",
    );
    const url = new URL(fetchImpl.mock.calls[0][0]);
    expect(url.pathname).toBe("/admin/rentals/walk-in-requests");
    expect(Object.fromEntries(url.searchParams)).toEqual({ project_id: "2", rental_status: "2", page: "1", limit: "20" });
  });

  it("offers approving and rejecting only on open requests", () => {
    expect(walkInActions(WALK_IN_STATUS.PENDING)).toEqual({ accept: true, reject: true });
    expect(walkInActions(WALK_IN_STATUS.UNIT_RESERVED)).toEqual({ accept: true, reject: true });
    expect(walkInActions(WALK_IN_STATUS.ACCEPTED)).toEqual({ accept: false, reject: false });
    expect(walkInActions(WALK_IN_STATUS.REJECTED)).toEqual({ accept: false, reject: false });
  });

  it("colours statuses, an unknown one grey", () => {
    expect(statusBadgeClass(WALK_IN_STATUS.ACCEPTED)).toContain("green");
    expect(statusBadgeClass(99)).toContain("gray");
    expect(statusBadgeClass(null)).toContain("gray");
  });
});

const detailAnswer = {
  reservation: {
    id: 3,
    unit_number: "B-12",
    project_id: 2,
    project_name: "Marina Heights",
    start_date: "2026-12-01",
    end_date: "2027-05-31",
    rental_status_id: 1,
    rental_status_name: "Pending",
    reject_reason: null,
    access_card_number: null,
    notes: null,
    total_tenant_count: 2,
    rental_company_id: 3,
    rental_company_name: "Ability Rentals",
    source: { id: 3, name: "Community app" },
    source_id: 3,
    source_name: "Community app",
    delegate_id: null,
    delegate: null,
    relative_to: null,
    relative_relation: null,
    created_at: "2026-11-20T08:00:00.000Z",
  },
  tenant: {
    id: 3,
    customer_name: "Mohammed",
    id_type: { id: 2, name: "National ID" },
    id_number: "29804151234567",
    mobile_number: "01098765432",
    email: null,
    cars: [{ make: "Toyota", model: "Corolla", plate_text: "ABC", plate_number: 123 }],
    is_male: 1,
    notes: null,
    is_photo_verified: true,
    photo_verified_at: "2026-12-28T14:05:00.000Z",
  },
  relatives: [
    {
      id: 4,
      customer_name: "Sara",
      id_type: { id: 1, name: "Passport" },
      id_number: "P7845201",
      mobile_number: null,
      email: null,
      relative_relation: "wife",
      relative_to: 3,
      cars: null,
      is_photo_verified: false,
      photo_verified_at: null,
      assignment: {},
      source: null,
    },
  ],
  media: [
    { id: "10", request_id: 3, file_name: "front-new.jpg", file_path: "https://bucket.example/f2", description: "ID front", id_number: "x", customer_name: "Mohammed", created_at: "2026-11-21" },
    { id: "9", request_id: 3, file_name: "front-old.jpg", file_path: "https://bucket.example/f1", description: "ID front", id_number: "x", customer_name: "Mohammed", created_at: "2026-11-20" },
    { id: "11", request_id: 3, file_name: "face.jpg", file_path: "https://bucket.example/face", description: "Face photo", id_number: "x", customer_name: "Mohammed", created_at: "2026-11-20" },
    { id: "12", request_id: 3, file_name: "license.pdf", file_path: "https://bucket.example/l", description: "Driver's license - Car: ABC 123", id_number: "x", customer_name: "Mohammed", created_at: "2026-11-20" },
    { id: "13", request_id: 4, file_name: "passport.jpg", file_path: "https://bucket.example/p", description: "ID front", id_number: "y", customer_name: "Sara", created_at: "2026-11-20" },
    { id: "14", request_id: 4, file_name: "letter.pdf", file_path: "https://bucket.example/letter", description: "", id_number: "y", customer_name: "Sara", created_at: "2026-11-20" },
    { id: "15", request_id: 77, file_name: "stray.pdf", file_path: "https://bucket.example/s", description: null, id_number: "z", customer_name: "Old", created_at: "2026-11-20" },
  ],
};

describe("a rental request's review", () => {
  it("adapts the request, its people, their cars and files", () => {
    const detail = toWalkInDetail(detailAnswer);
    expect(detail).toMatchObject({ id: 3, projectId: 2, statusId: 1, sourceName: "Community app", delegate: null });
    expect(detail.tenant).toEqual({
      id: 3,
      name: "Mohammed",
      idType: { id: 2, name: "National ID" },
      idNumber: "29804151234567",
      mobileNumber: "01098765432",
      email: null,
      relation: null,
      vehicles: [{ make: "Toyota", model: "Corolla", plateText: "ABC", plateNumber: "123" }],
      photoVerified: true,
      photoVerifiedAt: "2026-12-28T14:05:00.000Z",
    });
    // A relative without cars (null) has none.
    expect(detail.relatives[0]).toMatchObject({
      id: 4,
      name: "Sara",
      relation: "wife",
      vehicles: [],
      photoVerified: false,
      photoVerifiedAt: null,
    });
    expect(detail.attachments.find((file) => file.id === "14")).toMatchObject({ requestId: 4, description: null });
  });

  it("reads a request in the project it is given", async () => {
    const fetchImpl = stubFetch(detailAnswer);
    await expect(fetchWalkInRequest("https://api.test/admin", 17, 2, "en")).resolves.toMatchObject({ id: 3 });
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.test/admin/rentals/walk-in-requests/17?project_id=2");
  });

  it("marks one person's photos verified, or takes it back, in the request's project", async () => {
    const fetchImpl = stubFetch();
    await setPhotoVerification("https://api.test/admin", 4, 2, true, "en");
    await setPhotoVerification("https://api.test/admin", 3, 2, false, "en");
    expect(fetchImpl.mock.calls.map(([url, init]) => [url, init?.method, init?.body])).toEqual([
      [
        "https://api.test/admin/rentals/walk-in-requests/4/photo-verification",
        "POST",
        JSON.stringify({ is_verified: true, project_id: 2 }),
      ],
      [
        "https://api.test/admin/rentals/walk-in-requests/3/photo-verification",
        "POST",
        JSON.stringify({ is_verified: false, project_id: 2 }),
      ],
    ]);
  });

  it("shows when photos were verified as the Cairo time the API wrote, in the page's language", () => {
    expect(formatVerifiedAt("2026-12-28T14:05:00.000Z", "en")).toBe("Dec 28, 2026, 2:05 PM");
    expect(formatVerifiedAt("2026-12-28T14:05:00.000Z", "ar")).toContain("2026");
    expect(formatVerifiedAt("yesterday", "en")).toBe("yesterday");
  });

  it("shows images inline by their name or link, and anything else as a link", () => {
    const file = { id: "1", requestId: 3, description: null, ownerName: null };
    expect(isPreviewableImage({ ...file, fileName: "face.JPG", url: "https://bucket.example/a" })).toBe(true);
    expect(isPreviewableImage({ ...file, fileName: "face", url: "https://bucket.example/a/face.webp?X-Amz-Signature=x" })).toBe(true);
    expect(isPreviewableImage({ ...file, fileName: "id.heic", url: "https://bucket.example/id.heic" })).toBe(false);
    expect(isPreviewableImage({ ...file, fileName: "license.pdf", url: "not a link" })).toBe(false);
  });

  it("rejects an answer without the tenant", () => {
    expect(() => toWalkInDetail({ ...detailAnswer, tenant: undefined })).toThrow(RentalsAnswerError);
  });

  it("sorts each person's files: the newest ID photo per side, the face photo, each car's papers, the rest", () => {
    const detail = toWalkInDetail(detailAnswer);
    const tenant = personDocuments(detail.tenant, detail.attachments);
    expect(tenant.identity.map(({ slot, file }) => [slot, file?.id ?? null])).toEqual([
      ["front", "10"],
      ["back", null],
    ]);
    expect(tenant.face?.id).toBe("11");
    expect(tenant.vehicles.map((files) => files.map((file) => file.id))).toEqual([["12"]]);
    // The older front photo isn't hidden.
    expect(tenant.other.map((file) => file.id)).toEqual(["9"]);

    // A passport has one photo, its photo page (the app's `ID front`).
    const relative = personDocuments(detail.relatives[0], detail.attachments);
    expect(relative.identity.map(({ slot, file }) => [slot, file?.id ?? null])).toEqual([["passport", "13"]]);
    expect(relative.face).toBeNull();
    expect(relative.other.map((file) => file.id)).toEqual(["14"]);

    expect(unassignedAttachments([detail.tenant, ...detail.relatives], detail.attachments).map((file) => file.id)).toEqual(["15"]);
  });

  it("names the request's own project when approving and rejecting", async () => {
    const fetchImpl = stubFetch();
    await acceptWalkInRequest("https://api.test/admin", 3, 2, "en");
    await rejectWalkInRequest("https://api.test/admin", 3, 2, " Full ", "en");
    expect(fetchImpl.mock.calls.map(([url, init]) => [url, init?.body])).toEqual([
      ["https://api.test/admin/rentals/walk-in-requests/3/accept", JSON.stringify({ project_id: 2 })],
      ["https://api.test/admin/rentals/walk-in-requests/3/reject", JSON.stringify({ project_id: 2, reason: "Full" })],
    ]);
  });

  it("requires a rejection reason the column holds", () => {
    expect(rejectReasonProblem("  ")).toBe("reason");
    expect(rejectReasonProblem("x".repeat(256))).toBe("reasonTooLong");
    expect(rejectReasonProblem(" Unit taken ")).toBeNull();
  });
});

describe("toRentableUnitsPage", () => {
  const unit = {
    id: 41,
    unit_number: "A-301",
    project_id: 2,
    project_name: "Marina Heights",
    is_active: 1,
    rental_company_id: 3,
    owner: { id: 9, customer_name: "Ahmed", customer_code: "C-009", mobile_number: null, email: null, id_number: "29801011234567" },
    active_unit_blocks: [],
    unit_specifications: { floor: 3, address: "Tower A", is_furnished: 0, unit_type_name: "Apartment" },
  };

  it("adapts a page of rentable units", () => {
    const page = toRentableUnitsPage({ total_count: 1, total_pages: 1, current_page: 1, units: [unit] });
    expect(page).toMatchObject({ totalCount: 1, totalPages: 1 });
    expect(page.units[0]).toEqual({
      id: 41,
      unitNumber: "A-301",
      projectId: 2,
      projectName: "Marina Heights",
      unitTypeName: "Apartment",
      floor: 3,
      address: "Tower A",
      isActive: true,
      isFurnished: false,
      rentalCompanyId: 3,
      owner: { id: 9, name: "Ahmed", code: "C-009", mobileNumber: null, email: null, idNumber: "29801011234567" },
      activeBlocks: 0,
    });
  });

  it("reads the empty array the API answers when nothing matches", () => {
    expect(toRentableUnitsPage([])).toEqual({ units: [], totalCount: 0, totalPages: 0 });
    expect(() => toRentableUnitsPage([unit])).toThrow(RentalsAnswerError);
  });
});

// Add Rent on Unit (rental-management/schema.ts, utils.ts) and CreateRentalTenantDto.

const rentableUnit: RentableUnit = {
  id: 41,
  unitNumber: "A-301",
  projectId: 2,
  projectName: "Marina Heights",
  unitTypeName: null,
  floor: null,
  address: null,
  isActive: true,
  isFurnished: false,
  rentalCompanyId: 3,
  owner: null,
  activeBlocks: 0,
};

const file = (name: string) => new File(["x"], name, { type: "image/jpeg" });

function rental(overrides: Partial<NewRentalValues> = {}): NewRentalValues {
  return {
    projectId: 2,
    unitId: 41,
    startDate: "2027-01-01",
    endDate: "2027-06-30",
    tenants: [
      {
        ...blankTenant(),
        name: " Mohammed ",
        idNumber: "29804151234567",
        mobileNumber: "01098765432",
        identityFiles: { front: file("front.jpg"), back: file("back.jpg"), passport: file("stale.jpg") },
      },
      {
        ...blankTenant(),
        name: "Sara",
        idType: ID_TYPE.PASSPORT,
        idNumber: "P7845201",
        relation: " wife ",
        identityFiles: { passport: file("passport.jpg") },
      },
    ],
    vehicles: [
      { ...blankVehicle(), make: "Toyota", model: "Corolla", plateText: "A B C", plateNumber: "123", files: [file("license.pdf")] },
      blankVehicle(),
    ],
    ...overrides,
  };
}

describe("the new rental's rules", () => {
  it("accepts a complete rental", () => {
    expect(newRentalProblem(rental(), rentableUnit, "required")).toBeNull();
  });

  it("names the first problem, with the tenant or vehicle it is in", () => {
    const [primary, relative] = rental().tenants;
    expect(newRentalProblem(rental({ unitId: null }), null, "optional")).toEqual({ kind: "required" });
    expect(newRentalProblem(rental({ tenants: [primary, { ...relative, name: "" }] }), rentableUnit, "optional")).toEqual({
      kind: "tenantRequired",
      tenant: 2,
    });
    expect(newRentalProblem(rental({ tenants: [{ ...primary, idNumber: "123" }] }), rentableUnit, "optional")).toEqual({
      kind: "idNumberLength",
      tenant: 1,
    });
    expect(
      newRentalProblem(rental({ tenants: [primary, { ...relative, idNumber: primary.idNumber }] }), rentableUnit, "optional"),
    ).toEqual({ kind: "duplicateIdNumber", tenant: 2 });
    expect(newRentalProblem(rental({ endDate: "2027-01-01" }), rentableUnit, "optional")).toEqual({ kind: "endBeforeStart" });
    expect(newRentalProblem(rental(), { ...rentableUnit, rentalCompanyId: null }, "optional")).toEqual({
      kind: "noRentalCompany",
    });
  });

  it("asks for each person's ID photos only when the project's form requires them", () => {
    const [primary, relative] = rental().tenants;
    const missingBack = rental({ tenants: [{ ...primary, identityFiles: { front: file("f.jpg") } }, relative] });
    expect(newRentalProblem(missingBack, rentableUnit, "required")).toEqual({ kind: "identityFile", tenant: 1, slot: "back" });
    expect(newRentalProblem(missingBack, rentableUnit, "optional")).toBeNull();
    expect(newRentalProblem(missingBack, rentableUnit, "hidden")).toBeNull();
  });

  it("checks a started vehicle the way CarDto does, and leaves an untouched one out", () => {
    const [car] = rental().vehicles;
    expect(newRentalProblem(rental({ vehicles: [{ ...car, model: "" }] }), rentableUnit, "optional")).toEqual({
      kind: "vehicleIncomplete",
      vehicle: 1,
    });
    expect(newRentalProblem(rental({ vehicles: [{ ...car, plateText: "ABCDEF" }] }), rentableUnit, "optional")).toEqual({
      kind: "plateText",
      vehicle: 1,
    });
    expect(newRentalProblem(rental({ vehicles: [{ ...car, plateNumber: "12.5" }] }), rentableUnit, "optional")).toEqual({
      kind: "plateNumber",
      vehicle: 1,
    });
    expect(plateNumber(" 0 ")).toBeNull();
    expect(plateNumber("4521")).toBe(4521);
  });
});

describe("buildNewRentalForm", () => {
  it("sends the tenant, the relatives and the cars the way createRentalTenant reads them", () => {
    const input = toNewRentalInput(rental(), { id: 41, unitNumber: "A-301", rentalCompanyId: 3 }, 2);
    const form = buildNewRentalForm(input);

    expect(Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === "string"))).toEqual({
      project_id: "2",
      unit_id: "41",
      unit_number: "A-301",
      rental_company_id: "3",
      customer_name: "Mohammed",
      id_type: String(ID_TYPE.NATIONAL_ID),
      id_number: "29804151234567",
      mobile_number: "01098765432",
      start_date: "2027-01-01",
      end_date: "2027-06-30",
      total_tenant_count: "2",
      relatives: JSON.stringify([
        { customer_name: "Sara", id_type: ID_TYPE.PASSPORT, id_number: "P7845201", relative_relation: "wife" },
      ]),
      cars: JSON.stringify([{ make: "Toyota", model: "Corolla", plate_text: "ABC", plate_number: 123 }]),
    });
    const names = (key: string) => form.getAll(key).map((value) => (value instanceof File ? value.name : value));
    // A national ID's two sides; the stale passport photo isn't sent.
    expect(names("tenant_files")).toEqual(["front.jpg", "back.jpg"]);
    expect(names("relative_0_files")).toEqual(["passport.jpg"]);
    // The untouched second vehicle is left out.
    expect(names("tenant_car_0_files")).toEqual(["license.pdf"]);
    expect(form.has("tenant_car_1_files")).toBe(false);
  });

  it("sends one tenant without relatives or cars", () => {
    const [primary] = rental().tenants;
    const input = toNewRentalInput(
      rental({ tenants: [{ ...primary, mobileNumber: " " }], vehicles: [] }),
      { id: 41, unitNumber: "A-301", rentalCompanyId: 3 },
      2,
    );
    const form = buildNewRentalForm(input);
    expect(form.get("total_tenant_count")).toBe("1");
    expect(form.has("relatives")).toBe(false);
    expect(form.has("cars")).toBe(false);
    expect(form.has("mobile_number")).toBe(false);
  });
});
