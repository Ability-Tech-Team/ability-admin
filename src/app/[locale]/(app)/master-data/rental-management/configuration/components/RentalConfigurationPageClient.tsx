"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import RentalTabs from "../../_shared/components/RentalTabs";
import { useRentalConfigurationPage } from "../hooks/useRentalConfigurationPage";
import FaceIdCard from "./FaceIdCard";
import FormFieldsTable from "./FormFieldsTable";
import FormPreview from "./FormPreview";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/** Rental Configuration: the project's rental request form in the community app, and Face ID. */
export default function RentalConfigurationPageClient({ apiBaseUrl, portalBaseUrl }: Props) {
  const t = useTranslations("RentalConfiguration");
  const page = useRentalConfigurationPage({ apiBaseUrl, portalBaseUrl });
  const { settings, current } = page;
  const busy = page.saving || settings.loading;

  async function handleSave() {
    if (await page.submit()) toast.success(t("saved"));
  }

  function handleCancel() {
    page.cancel();
    toast.info(t("discarded"));
  }

  return (
    <>
      <RentalTabs />
      <div className="flex flex-col gap-4 px-5">
        {page.projectId === null ? (
          <p className="rounded-xl bg-white p-5 text-[12px] text-gray-600 shadow-sm">{t("chooseProject")}</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] text-gray-500">{t("project")}</p>
                <p className="text-[13px] font-semibold text-gray-900">{page.projectName}</p>
              </div>
              {settings.data && !settings.data.saved && (
                <p className="max-w-md text-[11px] text-gray-500">{t("notSavedYet")}</p>
              )}
            </div>

            {settings.failure && <ApiFailureNotice failure={settings.failure} onRetry={settings.reload} />}
            {!current && settings.loading && <p className="text-[12px] text-gray-400">{t("loading")}</p>}

            {current && (
              <div className="flex flex-col items-start gap-5 xl:flex-row">
                <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
                  <section className="rounded-xl bg-white shadow-sm">
                    <div className="border-b border-gray-100 px-5 py-4">
                      <h3 className="text-[13px] font-semibold text-gray-900">{t("fieldsTitle")}</h3>
                      <p className="mt-1 text-[12px] text-gray-600">{t("fieldsDescription")}</p>
                    </div>
                    <FormFieldsTable settings={current} disabled={page.saving} onFlag={page.setFlag} onMove={page.move} />
                  </section>

                  <FaceIdCard enabled={current.faceIdEnabled} disabled={page.saving} onChange={page.setFaceIdEnabled} />

                  <div className="flex flex-col gap-2" aria-live="polite">
                    {page.problem && (
                      <p role="alert" className="text-[12px] text-red-600">
                        {t(`problems.${page.problem}`)}
                      </p>
                    )}
                    {page.saveFailure && <ApiFailureNotice failure={page.saveFailure} />}
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={!page.dirty || page.saving}
                      className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {t("cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={!page.dirty || busy}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {page.saving ? t("saving") : t("save")}
                    </button>
                  </div>
                </div>
                <FormPreview settings={current} projectName={page.projectName} />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
