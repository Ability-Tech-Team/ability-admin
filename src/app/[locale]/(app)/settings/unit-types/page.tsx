import { getTranslations } from "next-intl/server";
import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { ProjectScopedContent } from "@/src/components/ProjectScope";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import UnitTypesPageClient from "./components/UnitTypesPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Settings → Unit Types. The browser loads them through the API (`useUnitTypesPage`), since only
 * the browser holds the API's `access_token` cookie.
 */
export default async function UnitTypesPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const { apiBaseUrl, portalBaseUrl } = await readBrowserApiConfig();
  const t = await getTranslations("Settings");

  return (
    <ProjectScopedContent>
      <UnitTypesPageClient
        apiBaseUrl={apiBaseUrl}
        portalBaseUrl={portalBaseUrl}
        labels={{
          addUnitType: t("unitTypes.addUnitType"),
          unitType: t("unitTypes.unitType"),
          arabicName: t("unitTypes.arabicName"),
          defaultAnnualRent: t("unitTypes.defaultAnnualRent"),
          status: t("unitTypes.status"),
          nameEn: t("unitTypes.nameEn"),
          nameAr: t("unitTypes.nameAr"),
          rent: t("unitTypes.rent"),
          save: t("unitTypes.save"),
          cancel: t("unitTypes.cancel"),
          added: t("unitTypes.added"),
          loading: t("loading"),
          empty: t("unitTypes.empty"),
          notAvailable: t("notAvailableYet"),
        }}
      />
    </ProjectScopedContent>
  );
}
