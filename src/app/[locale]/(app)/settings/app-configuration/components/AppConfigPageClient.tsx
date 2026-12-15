"use client";

import { useLocale } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import ToggleSwitch from "@/src/components/ToggleSwitch";
import SelectWrapper from "@/src/components/SelectWrapper";
import type { AppConfigField, AppConfigProblem, AppIdentity } from "@/src/services/appConfiguration";
import { useAppConfigPage } from "../hooks/useAppConfigPage";
import { currencyOptions, dateFormatOptions, languageOptions, timezoneOptions, type ChoiceOption } from "../utils";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  labels: {
    appIdentity: string;
    appNameEn: string;
    appNameAr: string;
    supportEmail: string;
    supportPhone: string;
    langLocalization: string;
    defaultLanguage: string;
    dateFormat: string;
    currency: string;
    timezone: string;
    featureToggles: string;
    maintenanceMode: string;
    maintenanceModeDesc: string;
    guestGatePass: string;
    guestGatePassDesc: string;
    serviceRatings: string;
    serviceRatingsDesc: string;
    saveConfig: string;
    saving: string;
    saved: string;
    loading: string;
    notSet: string;
    problems: Record<AppConfigProblem, string>;
    invalidPhone: string;
  };
};

const inputClass =
  "h-10 w-full rounded-lg border border-gray-200 bg-white ps-3 pe-8 text-[13px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 aria-[invalid=true]:border-red-400 transition-colors";
const selectClass =
  "h-10 w-full appearance-none rounded-lg border border-gray-200 bg-white ps-3 pe-10 text-[13px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 transition-colors";

type TextSetting = "defaultLanguage" | "dateFormat" | "currency" | "timezone";
type SwitchSetting = "maintenanceMode" | "guestGatePass" | "serviceRatings";

/**
 * Settings → App Configuration: the app's name and support email (the client's branding) and the
 * app settings: support phone, language and localization, and the community app's switches.
 */
export default function AppConfigPageClient({ apiBaseUrl, portalBaseUrl, labels }: Props) {
  const locale = useLocale();
  const page = useAppConfigPage({ apiBaseUrl, portalBaseUrl });
  const busy = !page.loaded || page.savePending;
  const identity = page.identity;
  const settings = page.settings;

  async function handleSave() {
    if (await page.submit()) toast.success(labels.saved);
  }

  function problemOf(field: AppConfigField) {
    const problem = page.problems[field];
    const problemId = `app-${field}-problem`;
    return {
      aria: {
        "aria-invalid": problem ? true : undefined,
        "aria-describedby": problem ? problemId : undefined,
      },
      message: problem && (
        <p id={problemId} className="text-[10px] text-red-600">
          {problem === "invalid" && field === "supportPhone" ? labels.invalidPhone : labels.problems[problem]}
        </p>
      ),
    };
  }

  function identityInput(field: keyof AppIdentity, type: string, dir?: "rtl") {
    const { aria, message } = problemOf(field);
    return (
      <>
        <input
          type={type}
          dir={dir}
          value={identity?.[field] ?? ""}
          onChange={(e) => page.changeIdentity(field, e.target.value)}
          disabled={busy}
          {...aria}
          className={inputClass}
        />
        {message}
      </>
    );
  }

  function choice(field: TextSetting, options: ChoiceOption[]) {
    const value = settings?.[field] ?? "";
    return (
      <SelectWrapper>
        <select
          value={value}
          onChange={(e) => page.changeSettings(field, e.target.value)}
          disabled={busy}
          className={selectClass}
        >
          {/* A setting never chosen shows as not set; once chosen it can be changed but not emptied. */}
          {!value && <option value="">{labels.notSet}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </SelectWrapper>
    );
  }

  function toggle(field: SwitchSetting, label: string, description: string) {
    return (
      <div className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[12px] font-semibold text-gray-900">{label}</span>
          <span className="text-[11px] text-gray-400">{description}</span>
        </div>
        <ToggleSwitch
          checked={settings?.[field] ?? false}
          onChange={(checked) => page.changeSettings(field, checked)}
          disabled={busy}
          label={label}
        />
      </div>
    );
  }

  const phone = problemOf("supportPhone");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
      aria-busy={page.loading || page.savePending || undefined}
      className="mx-5 flex flex-col gap-6 pb-8"
    >
      {page.identityFailure && <ApiFailureNotice failure={page.identityFailure} onRetry={page.reloadIdentity} />}
      {page.settingsFailure && <ApiFailureNotice failure={page.settingsFailure} onRetry={page.reloadSettings} />}
      {page.saveFailure && <ApiFailureNotice failure={page.saveFailure} />}
      {page.loading && !page.loaded && (
        <p className="text-[11px] text-gray-400" aria-live="polite">{labels.loading}</p>
      )}

      {/* App Identity */}
      <Section title={labels.appIdentity}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label={labels.appNameEn}>{identityInput("nameEn", "text")}</Field>
          <Field label={labels.appNameAr}>{identityInput("nameAr", "text", "rtl")}</Field>
          <Field label={labels.supportEmail}>{identityInput("supportEmail", "email")}</Field>
          <Field label={labels.supportPhone}>
            <input
              type="tel"
              dir="ltr"
              value={settings?.supportPhone ?? ""}
              onChange={(e) => page.changeSettings("supportPhone", e.target.value)}
              disabled={busy}
              {...phone.aria}
              className={inputClass}
            />
            {phone.message}
          </Field>
        </div>
      </Section>

      {/* Feature Toggles */}
      <Section title={labels.featureToggles}>
        <div className="flex flex-col gap-3">
          {toggle("maintenanceMode", labels.maintenanceMode, labels.maintenanceModeDesc)}
          {toggle("guestGatePass", labels.guestGatePass, labels.guestGatePassDesc)}
          {toggle("serviceRatings", labels.serviceRatings, labels.serviceRatingsDesc)}
        </div>
      </Section>

      {/* Language & Localization */}
      <Section title={labels.langLocalization}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label={labels.defaultLanguage}>{choice("defaultLanguage", languageOptions(settings?.defaultLanguage ?? ""))}</Field>
          <Field label={labels.dateFormat}>{choice("dateFormat", dateFormatOptions(settings?.dateFormat ?? ""))}</Field>
          <Field label={labels.currency}>{choice("currency", currencyOptions(locale, settings?.currency ?? ""))}</Field>
          <Field label={labels.timezone}>{choice("timezone", timezoneOptions(settings?.timezone ?? ""))}</Field>
        </div>
      </Section>

      {/* Save */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy || !page.dirty}
          className="rounded-lg bg-blue-600 px-5 py-2 text-[12px] font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
        >
          {page.savePending ? labels.saving : labels.saveConfig}
        </button>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-5 pt-4 pb-2">
        <h2 className="text-[13px] font-bold text-gray-700">{title}</h2>
      </div>
      <div className="px-5 py-3">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 px-2 py-1">
      <span className="text-[11px] font-medium text-gray-500">{label}</span>
      {children}
    </label>
  );
}
