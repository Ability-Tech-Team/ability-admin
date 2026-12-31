import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { ProjectScopedContent } from "@/src/components/ProjectScope";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import ActivitiesPageClient from "./components/ActivitiesPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Activities Configuration: the categories and places of the mobile app's Internal and External
 * tabs, and their order, for the top bar's project. Everything loads and saves in the browser
 * (`/admin/content/activity-categories`, `/admin/content/activity-places`).
 */
export default async function ActivitiesPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const { apiBaseUrl, portalBaseUrl } = await readBrowserApiConfig();

  return (
    <ProjectScopedContent>
      <ActivitiesPageClient apiBaseUrl={apiBaseUrl} portalBaseUrl={portalBaseUrl} />
    </ProjectScopedContent>
  );
}
