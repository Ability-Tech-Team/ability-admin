import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import FaceIdReviewPageClient from "./components/FaceIdReviewPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Face ID Review, Rental Management's third page: the accepted rental requests waiting for their
 * Face ID review, and each one's people and photos. The browser loads them from the API
 * (`useFaceIdReviewPage`), since only the browser holds the API's `access_token` cookie.
 */
export default async function FaceIdReviewPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const { apiBaseUrl, portalBaseUrl } = await readBrowserApiConfig();

  return <FaceIdReviewPageClient apiBaseUrl={apiBaseUrl} portalBaseUrl={portalBaseUrl} />;
}
