import { getTranslations } from "next-intl/server";
import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import AppConfigPageClient from "./components/AppConfigPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Settings → App Configuration. The browser loads and saves the app's identity and settings
 * through the API (`useAppConfigPage`), since only the browser holds the API's `access_token` cookie.
 */
export default async function AppConfigurationPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const [t, settings, { apiBaseUrl, portalBaseUrl }] = await Promise.all([
    getTranslations("Settings.appConfig"),
    getTranslations("Settings"),
    readBrowserApiConfig(),
  ]);

  return (
    <AppConfigPageClient
      apiBaseUrl={apiBaseUrl}
      portalBaseUrl={portalBaseUrl}
      labels={{
        appIdentity: t("appIdentity"),
        appNameEn: t("appNameEn"),
        appNameAr: t("appNameAr"),
        supportEmail: t("supportEmail"),
        supportPhone: t("supportPhone"),
        langLocalization: t("langLocalization"),
        defaultLanguage: t("defaultLanguage"),
        dateFormat: t("dateFormat"),
        currency: t("currency"),
        timezone: t("timezone"),
        featureToggles: t("featureToggles"),
        maintenanceMode: t("maintenanceMode"),
        maintenanceModeDesc: t("maintenanceModeDesc"),
        guestGatePass: t("guestGatePass"),
        guestGatePassDesc: t("guestGatePassDesc"),
        serviceRatings: t("serviceRatings"),
        serviceRatingsDesc: t("serviceRatingsDesc"),
        saveConfig: t("saveConfig"),
        saving: t("saving"),
        saved: t("saved"),
        loading: settings("loading"),
        notSet: t("notSet"),
        problems: {
          missing: t("problems.missing"),
          tooLong: t("problems.tooLong"),
          invalid: t("problems.invalid"),
        },
        invalidPhone: t("problems.invalidPhone"),
      }}
    />
  );
}
