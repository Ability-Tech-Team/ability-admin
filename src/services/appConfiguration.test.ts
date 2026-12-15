import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AppConfigurationAnswerError,
  appSettingsBody,
  buildAppIdentityForm,
  checkAppConfig,
  fetchAppIdentity,
  fetchAppSettings,
  identityChanged,
  saveAppIdentity,
  saveAppSettings,
  toAppIdentity,
  toAppSettings,
  type AppSettings,
} from "./appConfiguration";
import {
  currencyOptions,
  dateFormatOptions,
  languageOptions,
  timezoneOptions,
} from "@/src/app/[locale]/(app)/settings/app-configuration/utils";

// Answers shaped like libs/core/src/branding/branding.service.ts (`getBranding`, `updateBranding`)
// and libs/core/src/app-settings/app-settings.service.ts (`getAppSettings`, `updateAppSettings`).

const BASE = "http://localhost:9993/api/dev-proxy/admin/0";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(result: unknown) {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ result, success: true, statusCode: 200 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return () => fetchMock.mock.calls[0] as unknown as [string, RequestInit];
}

const branding = {
  id: 1,
  en_name: "Marina Living",
  ar_name: "مارينا ليفينج",
  logo_path: "https://media.example/signed/logo.png",
  support_email: "help@example.com",
  website_url: null,
  en_overview: "About",
  ar_overview: null,
  community_admin_readonly: false,
};

const appSettingsAnswer = {
  support_phone: null,
  default_language: "ar",
  date_format: null,
  currency: "EGP",
  timezone: "Africa/Cairo",
  maintenance_mode: false,
  guest_gate_pass_enabled: true,
  service_ratings_enabled: true,
};

const settings: AppSettings = toAppSettings(appSettingsAnswer);
const identity = toAppIdentity(branding);

describe("the identity", () => {
  it("reads the identity from the branding", () => {
    expect(identity).toEqual({ nameEn: "Marina Living", nameAr: "مارينا ليفينج", supportEmail: "help@example.com" });
  });

  it("reads no branding as an empty identity, and rejects another shape", () => {
    expect(toAppIdentity(null)).toEqual({ nameEn: "", nameAr: "", supportEmail: "" });
    expect(() => toAppIdentity({ en_name: 3 })).toThrow(AppConfigurationAnswerError);
  });

  it("knows when it changed, whatever the spaces", () => {
    expect(identityChanged(identity, { ...identity, nameEn: " Marina Living " })).toBe(false);
    expect(identityChanged(identity, { ...identity, supportEmail: "" })).toBe(true);
  });
});

describe("the settings", () => {
  it("reads unset values as empty", () => {
    expect(settings).toEqual({
      supportPhone: "",
      defaultLanguage: "ar",
      dateFormat: "",
      currency: "EGP",
      timezone: "Africa/Cairo",
      maintenanceMode: false,
      guestGatePass: true,
      serviceRatings: true,
    });
    expect(() => toAppSettings({ ...appSettingsAnswer, maintenance_mode: 1 })).toThrow(AppConfigurationAnswerError);
  });

  it("sends only what changed, clearing the phone but no other choice", () => {
    expect(appSettingsBody(settings, settings)).toEqual({});
    expect(
      appSettingsBody(settings, { ...settings, supportPhone: " +20 2 1234 5678 ", dateFormat: "YYYY-MM-DD", maintenanceMode: true }),
    ).toEqual({ support_phone: "+20 2 1234 5678", date_format: "YYYY-MM-DD", maintenance_mode: true });
    expect(appSettingsBody({ ...settings, supportPhone: "123" }, settings)).toEqual({ support_phone: "" });
    expect(appSettingsBody(settings, { ...settings, currency: "" })).toEqual({});
  });
});

describe("checkAppConfig", () => {
  it("refuses to report an existing support email as cleared when the branding API cannot clear it", () => {
    expect(checkAppConfig({ ...identity, supportEmail: " " }, settings, identity)).toEqual({ supportEmail: "missing" });
    expect(checkAppConfig({ ...identity, supportEmail: "new@example.com" }, settings, identity)).toEqual({});
    expect(checkAppConfig({ ...identity, supportEmail: "" }, settings, { ...identity, supportEmail: "" })).toEqual({});
  });

  it("holds the routes' limits", () => {
    expect(checkAppConfig({ nameEn: "A", nameAr: "ب", supportEmail: "" }, settings)).toEqual({});
    expect(
      checkAppConfig({ nameEn: " ", nameAr: "x".repeat(101), supportEmail: "help@" }, { ...settings, supportPhone: "call us" }),
    ).toEqual({ nameEn: "missing", nameAr: "tooLong", supportEmail: "invalid", supportPhone: "invalid" });
  });
});

describe("the routes", () => {
  it("reads the branding and the settings", async () => {
    let call = stubFetch(branding);
    await expect(fetchAppIdentity(BASE, "en")).resolves.toMatchObject({ nameEn: "Marina Living" });
    expect(call()[0]).toBe(`${BASE}/branding`);
    call = stubFetch(appSettingsAnswer);
    await expect(fetchAppSettings(BASE, "en")).resolves.toMatchObject({ currency: "EGP" });
    expect(call()[0]).toBe(`${BASE}/app-settings`);
  });

  it("saves only the identity, and no empty email", async () => {
    expect(Object.fromEntries(buildAppIdentityForm({ nameEn: " A ", nameAr: "ب", supportEmail: " " }).entries())).toEqual({
      en_name: "A",
      ar_name: "ب",
    });
    const call = stubFetch({ ...branding, en_name: "New" });
    await expect(saveAppIdentity(BASE, { nameEn: "New", nameAr: "ب", supportEmail: "help@example.com" }, "en")).resolves.toMatchObject({
      nameEn: "New",
    });
    const [url, init] = call();
    expect(url).toBe(`${BASE}/branding`);
    expect(Object.fromEntries((init.body as FormData).entries())).toEqual({
      en_name: "New",
      ar_name: "ب",
      support_email: "help@example.com",
    });
  });

  it("saves the changed settings as JSON", async () => {
    const call = stubFetch({ ...appSettingsAnswer, guest_gate_pass_enabled: false });
    await expect(saveAppSettings(BASE, { guest_gate_pass_enabled: false }, "en")).resolves.toMatchObject({ guestGatePass: false });
    const [url, init] = call();
    expect(url).toBe(`${BASE}/app-settings`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ guest_gate_pass_enabled: false });
  });
});

describe("the choices", () => {
  it("offers the API's languages and formats, and keeps a stored value it doesn't list", () => {
    expect(languageOptions("").map((option) => option.value)).toEqual(["en", "ar"]);
    expect(dateFormatOptions("D.M.YYYY")[0]).toEqual({ value: "D.M.YYYY", label: "D.M.YYYY" });
  });

  it("lists the currencies and time zones the runtime knows", () => {
    expect(currencyOptions("en", "").find((option) => option.value === "EGP")?.label).toBe("EGP — Egyptian Pound");
    expect(timezoneOptions("").some((option) => option.value === "Africa/Cairo")).toBe(true);
  });
});
