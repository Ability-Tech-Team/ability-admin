import { z } from "zod";
import { apiGet, apiPost } from "@/src/lib/apiClient";

/**
 * Settings → App Configuration. Two records of the client's:
 * - the app's identity (its name in both languages and the support email), in the branding
 *   (`/admin/branding`, ability-crm-api/libs/core/src/branding), the record About Us also saves to;
 * - the app settings (`/admin/app-settings`, libs/core/src/app-settings): the support phone, the
 *   language and localization defaults, and the community app's switches, which the community
 *   app's API enforces (maintenance, guest gate passes, ratings of service requests).
 * Both are read by anyone signed in and saved by the Super Admin only (403 for other roles). Each
 * call resolves with the adapted answer or throws: `ApiError` when the API refuses or can't be
 * reached, `AppConfigurationAnswerError` when an answer doesn't have the expected shape.
 */

export class AppConfigurationAnswerError extends Error {
  constructor(route: string) {
    super(`The ${route} answer doesn't have the expected shape`);
    this.name = "AppConfigurationAnswerError";
  }
}

// ---- The app's identity (branding)

export type AppIdentity = {
  nameEn: string;
  nameAr: string;
  supportEmail: string;
};

/** `UpdateBrandingDto`'s limits. */
export const APP_NAME_MAX = 100;
export const SUPPORT_EMAIL_MAX = 255;

// The whole branding row comes back; only the identity belongs to this screen.
const brandingSchema = z.object({
  en_name: z.string().nullable().optional(),
  ar_name: z.string().nullable().optional(),
  support_email: z.string().nullable().optional(),
});

/** The branding answer; `null` (no branding saved yet) is an empty identity. */
export function toAppIdentity(result: unknown, route = "branding"): AppIdentity {
  if (result === null) return { nameEn: "", nameAr: "", supportEmail: "" };
  const parsed = brandingSchema.safeParse(result);
  if (!parsed.success) throw new AppConfigurationAnswerError(route);
  return {
    nameEn: parsed.data.en_name ?? "",
    nameAr: parsed.data.ar_name ?? "",
    supportEmail: parsed.data.support_email ?? "",
  };
}

export async function fetchAppIdentity(apiBaseUrl: string, locale: string): Promise<AppIdentity> {
  return toAppIdentity(await apiGet(apiBaseUrl, "/branding", {}, { locale }));
}

/**
 * `UpdateBrandingDto`, multipart like the route (it also takes the logo and About image). Only the
 * identity is sent, so the other branding fields keep their values. An empty support email isn't
 * sent: the route takes only a valid address.
 */
export function buildAppIdentityForm({ nameEn, nameAr, supportEmail }: AppIdentity): FormData {
  const form = new FormData();
  form.append("en_name", nameEn.trim());
  form.append("ar_name", nameAr.trim());
  if (supportEmail.trim()) form.append("support_email", supportEmail.trim());
  return form;
}

export async function saveAppIdentity(apiBaseUrl: string, identity: AppIdentity, locale: string): Promise<AppIdentity> {
  const result = await apiPost(apiBaseUrl, "/branding", buildAppIdentityForm(identity), { locale });
  return toAppIdentity(result, "branding (save)");
}

// ---- The app settings

/** The languages and date formats the API accepts (`UpdateAppSettingsDto`). */
export const APP_LANGUAGES = ["en", "ar"] as const;
export const APP_DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"] as const;
export const SUPPORT_PHONE_MAX = 30;

export type AppSettings = {
  /** "" when not set. */
  supportPhone: string;
  defaultLanguage: string;
  dateFormat: string;
  /** An ISO 4217 code. */
  currency: string;
  /** An IANA time zone. */
  timezone: string;
  maintenanceMode: boolean;
  guestGatePass: boolean;
  serviceRatings: boolean;
};

const appSettingsSchema = z.object({
  support_phone: z.string().nullable().optional(),
  default_language: z.string().nullable().optional(),
  date_format: z.string().nullable().optional(),
  currency: z.string().nullable().optional(),
  timezone: z.string().nullable().optional(),
  maintenance_mode: z.boolean(),
  guest_gate_pass_enabled: z.boolean(),
  service_ratings_enabled: z.boolean(),
});

export function toAppSettings(result: unknown, route = "app-settings"): AppSettings {
  const parsed = appSettingsSchema.safeParse(result);
  if (!parsed.success) throw new AppConfigurationAnswerError(route);
  const settings = parsed.data;
  return {
    supportPhone: settings.support_phone ?? "",
    defaultLanguage: settings.default_language ?? "",
    dateFormat: settings.date_format ?? "",
    currency: settings.currency ?? "",
    timezone: settings.timezone ?? "",
    maintenanceMode: settings.maintenance_mode,
    guestGatePass: settings.guest_gate_pass_enabled,
    serviceRatings: settings.service_ratings_enabled,
  };
}

export async function fetchAppSettings(apiBaseUrl: string, locale: string): Promise<AppSettings> {
  return toAppSettings(await apiGet(apiBaseUrl, "/app-settings", {}, { locale }));
}

/**
 * `UpdateAppSettingsDto`: only what changed. An emptied support phone is sent as "" (cleared); the
 * other choices can't be emptied, so an empty one isn't sent.
 */
export function appSettingsBody(before: AppSettings, after: AppSettings) {
  const body: Record<string, string | boolean> = {};
  const text = (key: string, from: string, to: string, clearable = false) => {
    if (to.trim() === from.trim()) return;
    if (to.trim() || clearable) body[key] = to.trim();
  };
  text("support_phone", before.supportPhone, after.supportPhone, true);
  text("default_language", before.defaultLanguage, after.defaultLanguage);
  text("date_format", before.dateFormat, after.dateFormat);
  text("currency", before.currency, after.currency);
  text("timezone", before.timezone, after.timezone);
  if (after.maintenanceMode !== before.maintenanceMode) body.maintenance_mode = after.maintenanceMode;
  if (after.guestGatePass !== before.guestGatePass) body.guest_gate_pass_enabled = after.guestGatePass;
  if (after.serviceRatings !== before.serviceRatings) body.service_ratings_enabled = after.serviceRatings;
  return body;
}

export async function saveAppSettings(
  apiBaseUrl: string,
  body: ReturnType<typeof appSettingsBody>,
  locale: string,
): Promise<AppSettings> {
  const result = await apiPost(apiBaseUrl, "/app-settings", body, { locale });
  return toAppSettings(result, "app-settings (save)");
}

// ---- Checks

export type AppConfigField = keyof AppIdentity | "supportPhone";
export type AppConfigProblem = "missing" | "tooLong" | "invalid";
export type AppConfigProblems = Partial<Record<AppConfigField, AppConfigProblem>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** `UpdateAppSettingsDto`'s phone pattern. */
const PHONE = /^(\+?\d[\d ()-]*)?$/;

/** The fields the API would refuse; empty when the page can be saved. */
export function checkAppConfig(identity: AppIdentity, settings: AppSettings, before?: AppIdentity): AppConfigProblems {
  const problems: AppConfigProblems = {};
  for (const field of ["nameEn", "nameAr"] as const) {
    const value = identity[field].trim();
    if (!value) problems[field] = "missing";
    else if (value.length > APP_NAME_MAX) problems[field] = "tooLong";
  }
  const email = identity.supportEmail.trim();
  // The branding route accepts a valid email, but has no operation to clear an existing one.
  if (!email && before?.supportEmail.trim()) problems.supportEmail = "missing";
  else if (email.length > SUPPORT_EMAIL_MAX) problems.supportEmail = "tooLong";
  else if (email && !EMAIL.test(email)) problems.supportEmail = "invalid";
  const phone = settings.supportPhone.trim();
  if (phone.length > SUPPORT_PHONE_MAX) problems.supportPhone = "tooLong";
  else if (!PHONE.test(phone)) problems.supportPhone = "invalid";
  return problems;
}

/** True when the identity differs from what was loaded. */
export function identityChanged(before: AppIdentity, after: AppIdentity): boolean {
  return (["nameEn", "nameAr", "supportEmail"] as const).some((key) => before[key].trim() !== after[key].trim());
}
