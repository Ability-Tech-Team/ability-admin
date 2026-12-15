import { getTranslations } from "next-intl/server";
import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { ProjectScopedContent } from "@/src/components/ProjectScope";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import DepartmentsPageClient from "./components/DepartmentsPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Settings → Departments. The browser loads them through the API (`useDepartmentsPage`), since
 * only the browser holds the API's `access_token` cookie.
 */
export default async function DepartmentsPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const { apiBaseUrl, portalBaseUrl } = await readBrowserApiConfig();
  const t = await getTranslations("Settings");

  return (
    <ProjectScopedContent>
      <DepartmentsPageClient
        apiBaseUrl={apiBaseUrl}
        portalBaseUrl={portalBaseUrl}
        labels={{
          addDepartment: t("departments.addDepartment"),
          head: t("departments.head"),
          staff: t("departments.staff"),
          active: t("departments.active"),
          inactive: t("departments.inactive"),
          added: t("departments.added"),
          nameEn: t("departments.nameEn"),
          nameAr: t("departments.nameAr"),
          headLabel: t("departments.headLabel"),
          save: t("departments.save"),
          cancel: t("departments.cancel"),
          loading: t("loading"),
          empty: t("departments.empty"),
          notAvailable: t("notAvailableYet"),
        }}
      />
    </ProjectScopedContent>
  );
}
