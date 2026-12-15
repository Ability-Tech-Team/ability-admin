import { getTranslations } from "next-intl/server";
import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { ProjectScopedContent } from "@/src/components/ProjectScope";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import type { ServiceStatus } from "./utils";
import ServiceCatalogPageClient from "./components/ServiceCatalogPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

const STATUSES: ServiceStatus[] = ["active", "inactive"];

/**
 * Settings → Service Catalog. The browser loads it through the API (`useServiceCatalogPage`),
 * since only the browser holds the API's `access_token` cookie.
 */
export default async function ServiceCatalogPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const { apiBaseUrl, portalBaseUrl } = await readBrowserApiConfig();
  const t = await getTranslations("Settings");

  return (
    <ProjectScopedContent>
      <ServiceCatalogPageClient
        apiBaseUrl={apiBaseUrl}
        portalBaseUrl={portalBaseUrl}
        statusOptions={STATUSES.map((status) => ({ value: status, label: t(`serviceCatalog.${status}`) }))}
        labels={{
          searchPlaceholder: t("serviceCatalog.searchPlaceholder"),
          exactSearch: t("serviceCatalog.exactSearch"),
          departments: t("serviceCatalog.departments"),
          status: t("serviceCatalog.status"),
          addService: t("serviceCatalog.addService"),
          baseCost: t("serviceCatalog.baseCost"),
          serviceName: t("serviceCatalog.serviceName"),
          department: t("serviceCatalog.department"),
          description: t("serviceCatalog.description"),
          baseCostLabel: t("serviceCatalog.baseCostLabel"),
          save: t("serviceCatalog.save"),
          cancel: t("serviceCatalog.cancel"),
          added: t("serviceCatalog.added"),
          loading: t("loading"),
          empty: t("serviceCatalog.empty"),
          notAvailable: t("notAvailableYet"),
        }}
      />
    </ProjectScopedContent>
  );
}
