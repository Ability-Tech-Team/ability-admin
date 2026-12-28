"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import type { ApiFailure } from "@/src/lib/apiFailure";
import { REJECT_REASON_MAX_LENGTH } from "@/src/services/rentals";
import type { RejectReasonProblem } from "../schema";
import type { RentalActionTarget } from "../types";

type Props = {
  target: RentalActionTarget;
  problem: RejectReasonProblem | null;
  pending: boolean;
  failure: ApiFailure | null;
  onSubmit: (reason: string) => void;
  onClose: () => void;
};

/** Rejects a rental request with the reason the tenant is told. It opens over the review drawer. */
export default function RejectRequestDialog({ target, problem, pending, failure, onSubmit, onClose }: Props) {
  const t = useTranslations("RentalsScreen.reject");
  const [reason, setReason] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-60 bg-black/30 backdrop-blur-xs" onClick={onClose} />
      <div className="fixed inset-0 z-70 flex items-center justify-center p-4" onClick={onClose}>
        <form
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-request-title"
          aria-describedby="reject-request-description"
          className="flex w-100 max-w-full flex-col gap-4 rounded-xl bg-white p-5 shadow-xl"
          onClick={(event) => event.stopPropagation()}
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(reason);
          }}
        >
          <h3 id="reject-request-title" className="text-[14px] font-semibold text-gray-900">
            {t("title")}
          </h3>
          <p id="reject-request-description" className="text-[12px] text-gray-600">
            {t("description", { id: target.id, tenant: target.tenantName, unit: target.unitNumber ?? "—" })}
          </p>

          <div>
            <label htmlFor="reject-request-reason" className="mb-1 block text-[11px] font-medium text-gray-700">
              {t("reason")} <span className="text-red-500">*</span>
            </label>
            <textarea
              id="reject-request-reason"
              rows={4}
              autoFocus
              maxLength={REJECT_REASON_MAX_LENGTH}
              value={reason}
              aria-required="true"
              aria-invalid={problem !== null}
              aria-describedby={problem ? "reject-request-problem" : undefined}
              placeholder={t("reasonPlaceholder")}
              onChange={(event) => setReason(event.target.value)}
              className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-[12px] text-gray-700 outline-none transition-colors placeholder:text-gray-400 focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
            />
          </div>

          {problem && (
            <p id="reject-request-problem" role="alert" className="text-[12px] text-red-600">
              {t(`problems.${problem}`, { max: REJECT_REASON_MAX_LENGTH })}
            </p>
          )}
          {failure && <ApiFailureNotice failure={failure} />}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="rounded-lg px-4 py-2 text-[12px] font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-red-500 px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? t("sending") : t("submit")}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
