import { getTranslations } from "next-intl/server";
import ProductAccessNotice from "@/src/components/ProductAccessNotice";
import { ProjectScopedContent } from "@/src/components/ProjectScope";
import { requireProductAccess } from "@/src/lib/access";
import { readBrowserApiConfig } from "@/src/lib/apiConfig";
import SlaRulesPageClient from "./components/SlaRulesPageClient";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Settings → SLA Rules: the project's system settings (the CRM's System Configuration). The
 * browser loads and saves them through the API (`useSlaRulesPage`), since only the browser holds
 * the API's `access_token` cookie.
 */
export default async function SlaRulesPage({ params }: Props) {
  const { locale } = await params;
  const access = await requireProductAccess(locale);

  if (access.status !== "available") {
    return <ProductAccessNotice access={access} locale={locale} />;
  }

  const [t, { apiBaseUrl, portalBaseUrl }] = await Promise.all([
    getTranslations("Settings.slaRules"),
    readBrowserApiConfig(),
  ]);

  return (
    <ProjectScopedContent>
      <SlaRulesPageClient
        apiBaseUrl={apiBaseUrl}
        portalBaseUrl={portalBaseUrl}
        labels={{
          title: t("title"),
          subtitle: t("subtitle"),
          save: t("save"),
          saving: t("saving"),
          saved: t("saved"),
          loading: t("loading"),
          empty: t("empty"),
          chooseProject: t("chooseProject"),
          problems: {
            required: t("problems.required"),
            positive: t("problems.positive"),
            notNegative: t("problems.notNegative"),
            notInList: t("problems.notInList"),
          },
        }}
      />
    </ProjectScopedContent>
  );
}
