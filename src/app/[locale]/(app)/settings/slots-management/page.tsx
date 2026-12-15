import { getTranslations } from "next-intl/server";
import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { ProjectScopedContent } from "@/src/components/ProjectScope";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import SlotsManagementPageClient from "./components/SlotsManagementPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Settings → Slots Management: each service's booking slots, read-only. The browser loads them
 * through the API (`useSlotsManagementPage`), since only the browser holds the API's
 * `access_token` cookie.
 */
export default async function SlotsManagementPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const [t, settings, { apiBaseUrl, portalBaseUrl }] = await Promise.all([
    getTranslations("Settings.slotsManagement"),
    getTranslations("Settings"),
    readBrowserApiConfig(),
  ]);

  return (
    <ProjectScopedContent>
      <SlotsManagementPageClient
        apiBaseUrl={apiBaseUrl}
        portalBaseUrl={portalBaseUrl}
        labels={{
          slotConfig: t("slotConfig"),
          slotConfigDesc: t("slotConfigDesc"),
          department: t("department"),
          assignedService: t("assignedService"),
          duration: t("duration"),
          slotInterval: t("slotInterval"),
          requiredManpower: t("requiredManpower"),
          availableEmployees: t("availableEmployees"),
          shiftStart: t("shiftStart"),
          shiftEnd: t("shiftEnd"),
          breakStart: t("breakStart"),
          breakEnd: t("breakEnd"),
          buffer: t("buffer"),
          maxBookings: t("maxBookings"),
          saveConfig: t("saveConfig"),
          availabilityCalendar: t("availabilityCalendar"),
          chooseDepartment: t("chooseDepartment"),
          chooseService: t("chooseService"),
          loading: settings("loading"),
          noServices: t("noServices"),
          noSlots: t("noSlots"),
          calendarUnavailable: t("calendarUnavailable"),
          notAvailableYet: settings("notAvailableYet"),
        }}
      />
    </ProjectScopedContent>
  );
}
