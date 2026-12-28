import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import RentalConfigurationPageClient from "./components/RentalConfigurationPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Rental Configuration: the top bar's project's rental request form in the community app and its
 * Face ID switch. The browser loads and saves them (`GET`/`PUT /rentals/settings`), since only the
 * browser holds the API's `access_token` cookie.
 */
export default async function RentalConfigurationPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const { apiBaseUrl, portalBaseUrl } = await readBrowserApiConfig();

  return <RentalConfigurationPageClient apiBaseUrl={apiBaseUrl} portalBaseUrl={portalBaseUrl} />;
}
