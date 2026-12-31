import { afterEach, describe, expect, it, vi } from "vitest";
import {
  RentalSettingsAnswerError,
  STANDARD_RENTAL_FIELDS,
  defaultRentalSettings,
  fetchRentalSettings,
  identityFilesMode,
  rentalSettingsBody,
  rentalSettingsProblem,
  saveRentalSettings,
  toRentalSettings,
  type RentalSettings,
} from "./rentalSettings";
import {
  flagValue,
  moveField,
  sameSettings,
  setFaceId,
  setFieldFlag,
} from "@/src/app/[locale]/(app)/master-data/rental-management/configuration/utils";

afterEach(() => {
  vi.unstubAllGlobals();
});

// Shaped like ability-crm-api/libs/domain/src/rentals/rentals.service.ts (getRentalSettings):
// the `project_rental_settings` row, or null before the project's first save.
const savedRow = {
  id: 5,
  project_id: 2,
  face_id_enabled: true,
  fields: [
    { key: "phone", en_label: "Mobile", ar_label: "رقم الموبايل", type: "number", is_required: false, is_enabled: true, can_disable: false },
    { key: "name", en_label: "Full name", ar_label: "الاسم الكامل", type: "text", is_required: true, is_enabled: true, can_disable: false },
    { key: "gender", en_label: "Gender", ar_label: "النوع", type: "single_choice", is_required: false, is_enabled: false, can_disable: true },
  ],
};

const keys = (settings: RentalSettings) => settings.fields.map((field) => field.key);
const field = (settings: RentalSettings, key: string) => settings.fields.find((candidate) => candidate.key === key)!;

describe("toRentalSettings", () => {
  it("shows what the app asks without saved settings: every standard field, required but the cars, no Face ID", () => {
    const settings = toRentalSettings(null);
    expect(settings).toEqual(defaultRentalSettings());
    expect(settings.saved).toBe(false);
    expect(settings.faceIdEnabled).toBe(false);
    expect(keys(settings)).toEqual(STANDARD_RENTAL_FIELDS.map((standard) => standard.key));
    expect(settings.fields.every((standard) => standard.isEnabled)).toBe(true);
    expect(settings.fields.filter((standard) => !standard.isRequired).map((standard) => standard.key)).toEqual(["cars"]);
  });

  it("keeps the saved order, then adds the standard fields the row lacks", () => {
    const settings = toRentalSettings(savedRow);
    expect(settings.saved).toBe(true);
    expect(settings.faceIdEnabled).toBe(true);
    expect(keys(settings).slice(0, 3)).toEqual(["phone", "name", "gender"]);
    expect(keys(settings)).toHaveLength(STANDARD_RENTAL_FIELDS.length);
    // The app doesn't ask for a field the saved form lacks, so it comes back off...
    expect(field(settings, "nationality").isEnabled).toBe(false);
    expect(field(settings, "cars")).toMatchObject({ type: "mixed", isEnabled: false });
    // ...except the locked ones and the ID photos, which the app still asks for.
    expect(field(settings, "start_date").isEnabled).toBe(true);
    expect(field(settings, "attachments").isEnabled).toBe(true);
  });

  it("reads the saved fields by their order, else as the array lists them", () => {
    const ordered = toRentalSettings({
      ...savedRow,
      fields: [
        { ...savedRow.fields[0], order: 3 },
        { ...savedRow.fields[1], order: 1 },
        { ...savedRow.fields[2], order: 2 },
      ],
    });
    expect(keys(ordered).slice(0, 3)).toEqual(["name", "gender", "phone"]);
    // A list where some field lacks its order keeps the array's order.
    const partly = toRentalSettings({ ...savedRow, fields: [{ ...savedRow.fields[0], order: 3 }, ...savedRow.fields.slice(1)] });
    expect(keys(partly).slice(0, 3)).toEqual(["phone", "name", "gender"]);
  });

  it("sends a moved field's new position as its order", () => {
    const moved = moveField(defaultRentalSettings(), 4, 0);
    const body = rentalSettingsBody(2, moved);
    expect(body.fields.slice(0, 2).map(({ key, order }) => [key, order])).toEqual([
      ["phone", 1],
      ["name", 2],
    ]);
  });

  // The backend's standard `cars` field (ability-crm-api 19dbf10) has the type `mixed`.
  it("reads a saved cars field of the mixed type and sends it back as it came", () => {
    const cars = { key: "cars", en_label: "Cars", ar_label: "السيارات", type: "mixed", is_required: false, is_enabled: true, can_disable: true };
    const settings = toRentalSettings({
      ...savedRow,
      fields: savedRow.fields.map((saved, index) => ({ ...saved, order: index + 2 })).concat({ ...cars, order: 1 }),
    });
    expect(keys(settings)[0]).toBe("cars");
    expect(field(settings, "cars")).toEqual({ key: "cars", enLabel: "Cars", arLabel: "السيارات", type: "mixed", isRequired: false, isEnabled: true });
    expect(rentalSettingsBody(2, settings).fields[0]).toEqual({ ...cars, order: 1 });
  });

  it("rejects an answer that isn't a settings row", () => {
    expect(() => toRentalSettings({ fields: [] })).toThrow(RentalSettingsAnswerError);
    expect(() =>
      toRentalSettings({ face_id_enabled: false, fields: [{ ...savedRow.fields[0], type: "repeatable_group" }] }),
    ).toThrow(RentalSettingsAnswerError);
  });
});

describe("rentalSettingsBody", () => {
  it("sends the whole form as UpdateRentalSettingsDto takes it, the locked fields kept on", () => {
    const settings = toRentalSettings(savedRow);
    const body = rentalSettingsBody(2, {
      ...settings,
      fields: settings.fields.map((candidate) =>
        candidate.key === "name" ? { ...candidate, isEnabled: false, isRequired: false, enLabel: " Full name " } : candidate,
      ),
    });
    expect(body.project_id).toBe(2);
    expect(body.face_id_enabled).toBe(true);
    expect(body.fields[0]).toEqual({
      key: "phone",
      en_label: "Mobile",
      ar_label: "رقم الموبايل",
      type: "number",
      is_required: false,
      is_enabled: true,
      can_disable: false,
      order: 1,
    });
    expect(body.fields[1]).toMatchObject({ key: "name", en_label: "Full name", is_enabled: true, is_required: true, can_disable: false, order: 2 });
    expect(body.fields[2]).toMatchObject({ key: "gender", is_enabled: false, can_disable: true, order: 3 });
    // Every field's position, from 1, in the admin's order.
    expect(body.fields.map((sent) => sent.order)).toEqual(body.fields.map((_, index) => index + 1));
  });

  it("reads and saves through GET and PUT /rentals/settings with the project", async () => {
    const fetchImpl = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () => new Response(JSON.stringify({ result: null, success: true, statusCode: 200 }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchImpl);
    await fetchRentalSettings("https://api.test/admin", 2, "en");
    await saveRentalSettings("https://api.test/admin", 2, defaultRentalSettings(), "en");
    const [[getUrl, getInit], [putUrl, putInit]] = fetchImpl.mock.calls;
    expect(getUrl).toBe("https://api.test/admin/rentals/settings?project_id=2");
    expect(getInit?.method ?? "GET").toBe("GET");
    expect(putUrl).toBe("https://api.test/admin/rentals/settings");
    expect(putInit?.method).toBe("PUT");
    expect(JSON.parse(String(putInit?.body))).toMatchObject({ project_id: 2, face_id_enabled: false });
  });
});

describe("Face ID and the ID photos", () => {
  it("refuses Face ID without the ID photos asked for and required, as the API does", () => {
    const settings = defaultRentalSettings();
    const withoutPhotos = {
      ...settings,
      faceIdEnabled: true,
      fields: settings.fields.map((candidate) => (candidate.key === "attachments" ? { ...candidate, isRequired: false } : candidate)),
    };
    expect(rentalSettingsProblem(withoutPhotos)).toBe("attachmentsForFaceId");
    expect(rentalSettingsProblem(settings)).toBeNull();
  });

  it("says how a form asks for the ID photos", () => {
    const settings = defaultRentalSettings();
    const photos = (patch: { isEnabled?: boolean; isRequired?: boolean }, faceIdEnabled = false) => ({
      ...settings,
      faceIdEnabled,
      fields: settings.fields.map((candidate) => (candidate.key === "attachments" ? { ...candidate, ...patch } : candidate)),
    });
    expect(identityFilesMode(photos({}))).toBe("required");
    expect(identityFilesMode(photos({ isRequired: false }))).toBe("optional");
    expect(identityFilesMode(photos({ isRequired: false }, true))).toBe("required");
    expect(identityFilesMode(photos({ isEnabled: false }))).toBe("hidden");
  });
});

describe("editing the configuration", () => {
  it("moves a field and leaves an out-of-range move alone", () => {
    const settings = defaultRentalSettings();
    const moved = moveField(settings, 4, 0);
    expect(keys(moved).slice(0, 2)).toEqual(["phone", "name"]);
    expect(moveField(settings, 0, 99)).toBe(settings);
  });

  it("never turns off a locked switch", () => {
    const settings = defaultRentalSettings();
    expect(setFieldFlag(settings, "name", "isEnabled", false)).toBe(settings);
    expect(setFieldFlag(settings, "start_date", "isRequired", false)).toBe(settings);
    // The mobile number is always asked for, but its "required" is the project's choice.
    expect(setFieldFlag(settings, "phone", "isEnabled", false)).toBe(settings);
    expect(field(setFieldFlag(settings, "phone", "isRequired", false), "phone").isRequired).toBe(false);
    expect(field(setFieldFlag(settings, "gender", "isEnabled", false), "gender").isEnabled).toBe(false);
  });

  it("keeps the ID photos on and required while Face ID is on", () => {
    const settings = defaultRentalSettings();
    const off = setFieldFlag(settings, "attachments", "isEnabled", false);
    const on = setFaceId(off, true);
    expect(field(on, "attachments")).toMatchObject({ isEnabled: true, isRequired: true });
    expect(setFieldFlag(on, "attachments", "isRequired", false)).toBe(on);
    expect(rentalSettingsProblem(on)).toBeNull();
    expect(flagValue(on, field(on, "attachments"), "isEnabled")).toBe(true);
  });

  it("compares what would be sent, not whether the project ever saved", () => {
    const defaults = defaultRentalSettings();
    expect(sameSettings(defaults, { ...defaults, saved: true })).toBe(true);
    expect(sameSettings(setFieldFlag(defaults, "gender", "isEnabled", false), defaults)).toBe(false);
    expect(sameSettings(moveField(defaults, 0, 1), defaults)).toBe(false);
    expect(sameSettings(setFaceId(defaults, true), defaults)).toBe(false);
  });
});
