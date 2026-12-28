import {
  ALWAYS_ENABLED_FIELD_KEYS,
  ALWAYS_REQUIRED_FIELD_KEYS,
  ATTACHMENTS_FIELD_KEY,
  type RentalField,
  type RentalSettings,
} from "@/src/services/rentalSettings";

export type FieldFlag = "isEnabled" | "isRequired";

/** A field whose switch is fixed: the API keeps it on whatever is sent. */
export function isFixed(key: string, flag: FieldFlag): boolean {
  return (flag === "isEnabled" ? ALWAYS_ENABLED_FIELD_KEYS : ALWAYS_REQUIRED_FIELD_KEYS).includes(key);
}

/** Face ID matches the face photo with the ID photos, so they stay asked for and required while it is on. */
export function heldByFaceId(settings: RentalSettings, key: string): boolean {
  return settings.faceIdEnabled && key === ATTACHMENTS_FIELD_KEY;
}

/** A field's switch as shown: fixed ones on, and the ID photos on while Face ID is. */
export function flagValue(settings: RentalSettings, field: RentalField, flag: FieldFlag): boolean {
  return isFixed(field.key, flag) || heldByFaceId(settings, field.key) || field[flag];
}

/** Turns a field's switch on or off; a fixed or held switch doesn't move. */
export function setFieldFlag(settings: RentalSettings, key: string, flag: FieldFlag, value: boolean): RentalSettings {
  if (isFixed(key, flag) || heldByFaceId(settings, key)) return settings;
  return {
    ...settings,
    fields: settings.fields.map((field) => (field.key === key ? { ...field, [flag]: value } : field)),
  };
}

/** Moves the field at `from` to `to`, in the form's order. */
export function moveField(settings: RentalSettings, from: number, to: number): RentalSettings {
  const { fields } = settings;
  if (from === to || from < 0 || to < 0 || from >= fields.length || to >= fields.length) return settings;
  const next = [...fields];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return { ...settings, fields: next };
}

/** Switching Face ID on asks for the ID photos and requires them, as the API demands. */
export function setFaceId(settings: RentalSettings, enabled: boolean): RentalSettings {
  if (!enabled) return { ...settings, faceIdEnabled: false };
  return {
    ...settings,
    faceIdEnabled: true,
    fields: settings.fields.map((field) =>
      field.key === ATTACHMENTS_FIELD_KEY ? { ...field, isEnabled: true, isRequired: true } : field,
    ),
  };
}

/** The settings as they are sent: fixed switches on (`rentalSettingsBody` does the same). */
function effective(settings: RentalSettings) {
  return {
    faceIdEnabled: settings.faceIdEnabled,
    fields: settings.fields.map((field) => ({
      key: field.key,
      enLabel: field.enLabel.trim(),
      arLabel: field.arLabel.trim(),
      type: field.type,
      isEnabled: flagValue(settings, field, "isEnabled"),
      isRequired: flagValue(settings, field, "isRequired"),
    })),
  };
}

/** True when saving `draft` would change nothing in `saved`. Whether the project ever saved doesn't count. */
export function sameSettings(draft: RentalSettings, saved: RentalSettings): boolean {
  return JSON.stringify(effective(draft)) === JSON.stringify(effective(saved));
}
