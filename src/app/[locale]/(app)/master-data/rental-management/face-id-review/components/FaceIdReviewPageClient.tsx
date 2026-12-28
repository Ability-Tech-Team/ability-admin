"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import Pagination from "@/src/components/Pagination";
import RentalTabs from "../../_shared/components/RentalTabs";
import RentalRequestReview, { type PhotoVerification } from "../../components/RentalRequestReview";
import RentalRequestsTable from "../../components/RentalRequestsTable";
import { useFaceIdReviewPage } from "../hooks/useFaceIdReviewPage";

type Props = {
  /** Where the browser calls the API, or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  /** Ability Portal, for signing in again when the session has ended. */
  portalBaseUrl: string | null;
};

export default function FaceIdReviewPageClient({ apiBaseUrl, portalBaseUrl }: Props) {
  const t = useTranslations("RentalsScreen.faceReview");
  const screen = useFaceIdReviewPage({ apiBaseUrl, portalBaseUrl });
  const { requests, detail, select, verify } = screen;
  const close = useCallback(() => select(null), [select]);

  const verification = useMemo<PhotoVerification>(
    () => ({
      pending: screen.verifyPending,
      failure: screen.verifyFailure,
      lastAction: screen.lastAction,
      onVerify: (person, verified) => {
        void verify(person, verified).then((done) => {
          if (done) toast.success(t(verified ? "verified" : "unverified", { name: person.name }));
        });
      },
    }),
    [screen.verifyPending, screen.verifyFailure, screen.lastAction, verify, t],
  );

  return (
    <>
      <RentalTabs />
      <div className="flex flex-col gap-3 px-5">
        <div>
          <h2 className="text-[13px] font-semibold text-gray-900">{t("title")}</h2>
          <p className="mt-1 text-[11px] text-gray-500">{t("description")}</p>
        </div>
        {requests.failure && <ApiFailureNotice failure={requests.failure} onRetry={requests.reload} />}
        <div aria-busy={requests.loading}>
          <RentalRequestsTable
            variant="faceReview"
            items={requests.data?.items ?? []}
            loading={requests.loading}
            onReview={select}
          />
        </div>
        {requests.data && (
          <Pagination
            page={screen.page}
            totalPages={requests.data.totalPages}
            totalCount={requests.data.totalCount}
            onPageChange={screen.setPage}
            disabled={requests.loading}
          />
        )}
      </div>

      {screen.selectedId !== null && (
        <RentalRequestReview
          mode="faceReview"
          verification={verification}
          requestId={screen.selectedId}
          detail={screen.selectedDetail}
          loading={detail.loading}
          failure={detail.failure}
          onRetry={detail.reload}
          onClose={close}
        />
      )}
    </>
  );
}
