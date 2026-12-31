import { z } from "zod";
import { apiGet, apiPut } from "@/src/lib/apiClient";

/**
 * A project's rental settings: the community app's rental request form (its fields, in order,
 * each asked for or not and required or not) and whether the app takes a face photo for Face ID.
 * `GET` and `PUT /admin/rentals/settings` (ability-crm-api `apps/community-admin/src/rentals`,
 * `libs/domain/src/rentals/rentals.service.ts` getRentalSettings / updateRentalSettings).
 *
 * - The Super Admin names the project (never 1, every project); anyone else gets their sign-in
 *   project whatever is sent.
 * - A project that never saved its settings answers `null`. The app then asks for every standard
 *   field and requires it, without Face ID (`rentalForm` in apps/community-api/src/rentals), so
 *   that is what this screen shows until the first save.
 * - The app reads the saved row as is (`rental_settings` of the project settings), so the order,
 *   the labels and the switches saved here are what it shows. Each field carries its position as
 *   `order` (1 for the first), for the mobile app to sort by.
 */

export class RentalSettingsAnswerError extends Error {
  constructor() {
    super("The rentals/settings answer doesn't have the expected shape");
    this.name = "RentalSettingsAnswerError";
  }
}

/**
 * `rentalFieldTypeEnums` (libs/core/src/common/enums/shared.enum.ts). `mixed` is a group of fields
 * the app asks for together: the tenant's cars, each with its make, model and plate.
 */
export const RENTAL_FIELD_TYPES = ["text", "number", "date", "dropdown", "single_choice", "attachment", "mixed"] as const;
export type RentalFieldType = (typeof RENTAL_FIELD_TYPES)[number];

export type RentalField = {
  /** `^[a-z][a-z0-9_]{0,49}$`; the standard fields' keys are below. */
  key: string;
  enLabel: string;
  arLabel: string;
  type: RentalFieldType;
  isRequired: boolean;
  isEnabled: boolean;
};

export type RentalSettings = {
  faceIdEnabled: boolean;
  /** In the form's order. */
  fields: RentalField[];
  /** False while the project has never saved its settings (the app's defaults show). */
  saved: boolean;
};

/**
 * The standard fields (`STANDARD_RENTAL_FIELDS`) with their fixed types, in the design's order and
 * with its labels. The app shows the saved labels. The cars are optional in the app's request
 * (`CreateRentalRequestDto.cars`), so they start not required.
 */
export const STANDARD_RENTAL_FIELDS: readonly RentalField[] = [
  { key: "name", enLabel: "Full name", arLabel: "الاسم الكامل", type: "text", isRequired: true, isEnabled: true },
  { key: "id_number", enLabel: "National ID / Passport", arLabel: "الرقم القومي / جواز السفر", type: "text", isRequired: true, isEnabled: true },
  { key: "nationality", enLabel: "Nationality", arLabel: "الجنسية", type: "dropdown", isRequired: true, isEnabled: true },
  { key: "gender", enLabel: "Gender", arLabel: "النوع", type: "single_choice", isRequired: true, isEnabled: true },
  { key: "phone", enLabel: "Mobile", arLabel: "رقم الموبايل", type: "number", isRequired: true, isEnabled: true },
  { key: "start_date", enLabel: "Rental from", arLabel: "الإيجار من", type: "date", isRequired: true, isEnabled: true },
  { key: "end_date", enLabel: "Rental to", arLabel: "الإيجار إلى", type: "date", isRequired: true, isEnabled: true },
  { key: "attachments", enLabel: "Tenant identity attachments", arLabel: "مرفقات هوية المستأجر", type: "attachment", isRequired: true, isEnabled: true },
  { key: "cars", enLabel: "Vehicle information", arLabel: "بيانات المركبة", type: "mixed", isRequired: false, isEnabled: true },
];

/** The ID photos field. Face ID matches the face photo with these, so it needs them asked for and required. */
export const ATTACHMENTS_FIELD_KEY = "attachments";

/** Fields the API won't let a project turn off (`LOCKED_RENTAL_FIELDS`). */
export const ALWAYS_ENABLED_FIELD_KEYS: readonly string[] = ["name", "id_number", "phone", "start_date", "end_date"];

/**
 * Fields that are always asked for and required: the app's request needs the name, the ID number
 * and the dates whatever the form says (`CreateRentalRequestDto`). The mobile number's "required"
 * is the project's choice (`rentalForm`).
 */
export const ALWAYS_REQUIRED_FIELD_KEYS: readonly string[] = ["name", "id_number", "start_date", "end_date"];

const fieldSchema = z.object({
  key: z.string(),
  en_label: z.string(),
  ar_label: z.string(),
  type: z.enum(RENTAL_FIELD_TYPES),
  is_required: z.boolean(),
  is_enabled: z.boolean(),
  can_disable: z.boolean().optional(),
  order: z.number().int().optional(),
});

type FieldRow = z.infer<typeof fieldSchema>;

/**
 * The saved fields by their `order` when every one has it, else as the array lists them (the
 * order the app showed before `order` was sent). Equal orders keep the array's order.
 */
function byOrder(fields: FieldRow[]): FieldRow[] {
  if (!fields.every((field) => field.order !== undefined)) return fields;
  return fields
    .map((field, index) => ({ field, index }))
    .sort((a, b) => (a.field.order ?? 0) - (b.field.order ?? 0) || a.index - b.index)
    .map(({ field }) => field);
}

const settingsSchema = z
  .object({
    face_id_enabled: z.boolean(),
    fields: z.array(fieldSchema).nullable().optional(),
  })
  .nullable();

/**
 * What the app does without saved settings (`rentalForm`): every standard field, required except
 * the optional cars; no Face ID.
 */
export function defaultRentalSettings(): RentalSettings {
  return { faceIdEnabled: false, fields: STANDARD_RENTAL_FIELDS.map((field) => ({ ...field })), saved: false };
}

/**
 * The saved fields in their order, then any standard field the saved list lacks. The app doesn't
 * ask for a missing field, so it comes back turned off, except the ID photos, which the app still
 * asks for when an older form lacks them.
 */
function withStandardFields(fields: RentalField[]): RentalField[] {
  const keys = new Set(fields.map((field) => field.key));
  const missing = STANDARD_RENTAL_FIELDS.filter((field) => !keys.has(field.key)).map((field) =>
    field.key === ATTACHMENTS_FIELD_KEY || ALWAYS_ENABLED_FIELD_KEYS.includes(field.key)
      ? { ...field }
      : { ...field, isEnabled: false },
  );
  return [...fields, ...missing];
}

export function toRentalSettings(result: unknown): RentalSettings {
  const parsed = settingsSchema.safeParse(result);
  if (!parsed.success) throw new RentalSettingsAnswerError();
  const row = parsed.data;
  if (!row) return defaultRentalSettings();
  const fields = row.fields
    ? withStandardFields(
        byOrder(row.fields).map((field) => ({
          key: field.key,
          enLabel: field.en_label,
          arLabel: field.ar_label,
          type: field.type,
          isRequired: field.is_required,
          isEnabled: field.is_enabled,
        })),
      )
    : defaultRentalSettings().fields;
  return { faceIdEnabled: row.face_id_enabled, fields, saved: true };
}

export async function fetchRentalSettings(apiBaseUrl: string, projectId: number, locale: string): Promise<RentalSettings> {
  const result = await apiGet(apiBaseUrl, "/rentals/settings", { project_id: projectId }, { locale });
  return toRentalSettings(result);
}

/**
 * `UpdateRentalSettingsDto`: the whole form, with the locked fields kept on. `order` is each field's
 * position in the admin's order, from 1, so the mobile app shows them in that order.
 */
export function rentalSettingsBody(projectId: number, settings: RentalSettings) {
  return {
    project_id: projectId,
    face_id_enabled: settings.faceIdEnabled,
    fields: settings.fields.map((field, index) => {
      const alwaysEnabled = ALWAYS_ENABLED_FIELD_KEYS.includes(field.key);
      return {
        key: field.key,
        en_label: field.enLabel.trim(),
        ar_label: field.arLabel.trim(),
        type: field.type,
        is_required: ALWAYS_REQUIRED_FIELD_KEYS.includes(field.key) || field.isRequired,
        is_enabled: alwaysEnabled || field.isEnabled,
        can_disable: !alwaysEnabled,
        order: index + 1,
      };
    }),
  };
}

export async function saveRentalSettings(
  apiBaseUrl: string,
  projectId: number,
  settings: RentalSettings,
  locale: string,
) {
  await apiPut(apiBaseUrl, "/rentals/settings", rentalSettingsBody(projectId, settings), { locale });
}

export type RentalSettingsProblem = "attachmentsForFaceId";

/** The API's rule (`RENTAL_ATTACHMENTS_REQUIRED_FOR_FACE_ID`), checked before sending. */
export function rentalSettingsProblem(settings: RentalSettings): RentalSettingsProblem | null {
  if (!settings.faceIdEnabled) return null;
  const attachments = settings.fields.find((field) => field.key === ATTACHMENTS_FIELD_KEY);
  return attachments && !(attachments.isEnabled && attachments.isRequired) ? "attachmentsForFaceId" : null;
}

/** How a form asks for the ID photos: required, optional, or not at all. */
export type IdentityFilesMode = "required" | "optional" | "hidden";

export function identityFilesMode(settings: RentalSettings): IdentityFilesMode {
  const attachments = settings.fields.find((field) => field.key === ATTACHMENTS_FIELD_KEY);
  if (!attachments || !attachments.isEnabled) return "hidden";
  return attachments.isRequired || settings.faceIdEnabled ? "required" : "optional";
}
