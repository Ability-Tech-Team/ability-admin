import { getTranslations } from "next-intl/server";
import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import UsersPageClient from "./components/UsersPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Users. The browser loads them from the API (`useUsersPage`), since only the browser holds the
 * API's `access_token` cookie.
 */
export default async function UsersPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const [t, { apiBaseUrl, portalBaseUrl }] = await Promise.all([
    getTranslations("UsersPermissions"),
    readBrowserApiConfig(),
  ]);

  return (
    <UsersPageClient
      apiBaseUrl={apiBaseUrl}
      portalBaseUrl={portalBaseUrl}
      labels={{
        searchPlaceholder: t("searchPlaceholder"),
        exactSearch: t("exactSearch"),
        status: t("status"),
        addLabel: t("inviteUser"),
      }}
    />
  );
}
