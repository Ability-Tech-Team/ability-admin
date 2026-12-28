"use client";

import { useTranslations } from "next-intl";
import { WALK_IN_SOURCE_IDS, walkInActions, type WalkInListItem } from "@/src/services/rentals";
import PhotoVerificationBadge from "./PhotoVerificationBadge";
import StatusBadge from "./StatusBadge";

type Props = {
  items: WalkInListItem[];
  loading: boolean;
  /**
   * The Face ID review queue has no Source column, shows whether everyone's photos are verified in
   * place of the request's status, and reviews the requests that aren't.
   */
  variant?: "requests" | "faceReview";
  onReview: (request: WalkInListItem) => void;
};

const knownSources: readonly number[] = WALK_IN_SOURCE_IDS;

const headCell = "px-3 py-3 text-start text-[11px] font-semibold uppercase tracking-wider text-[#627892]";

/** The columns' widths, in percent. */
const widths = {
  requests: [11, 20, 18, 13, 13, 11, 14],
  faceReview: [12, 23, 22, 14, 13, 16],
};

/**
 * The design's request list. In Rental Requests open requests are reviewed and the rest viewed;
 * in the Face ID review queue, requests whose people aren't all verified are reviewed (an older
 * API that doesn't say counts as not verified).
 */
export default function RentalRequestsTable({ items, loading, variant = "requests", onReview }: Props) {
  const t = useTranslations("RentalsScreen");
  const faceReview = variant === "faceReview";
  const columnCount = widths[variant].length;

  return (
    <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
      <table className={`w-full table-fixed ${faceReview ? "min-w-[760px]" : "min-w-[860px]"}`}>
        <colgroup>
          {widths[variant].map((width, index) => (
            <col key={index} style={{ width: `${width}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b border-gray-100">
            <th scope="col" className={headCell}>{t("columns.requestNo")}</th>
            <th scope="col" className={headCell}>{t("columns.tenant")}</th>
            <th scope="col" className={headCell}>{t("columns.unit")}</th>
            <th scope="col" className={headCell}>{t("columns.dates")}</th>
            <th scope="col" className={headCell}>{t(faceReview ? "columns.faceId" : "columns.status")}</th>
            {!faceReview && <th scope="col" className={headCell}>{t("columns.source")}</th>}
            <th scope="col" className={headCell}>{t("columns.actions")}</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 && (
            <tr>
              <td colSpan={columnCount} className="px-3 py-8 text-center text-[12px] text-gray-400">
                {loading ? (
                  t("loading")
                ) : faceReview ? (
                  <>
                    <span className="block font-medium text-gray-700">{t("faceReview.emptyTitle")}</span>
                    <span className="mt-1 block">{t("faceReview.emptyDescription")}</span>
                  </>
                ) : (
                  t("empty")
                )}
              </td>
            </tr>
          )}
          {items.map((request) => {
            const open = faceReview ? request.allPhotosVerified !== true : walkInActions(request.statusId).accept;
            return (
              <tr key={request.id} className="border-b border-gray-50 transition-colors last:border-0 hover:bg-gray-50/50">
                <td className="px-3 py-4 text-[11px] font-medium text-gray-900" dir="ltr">
                  {request.id}
                </td>
                <td className="px-3 py-4">
                  <p className="truncate text-[11px] font-medium text-gray-900" dir="auto">
                    {request.tenantName}
                  </p>
                  {request.mobileNumber && (
                    <p className="truncate text-[11px] text-gray-400" dir="ltr">
                      {request.mobileNumber}
                    </p>
                  )}
                </td>
                <td className="px-3 py-4 text-[11px] text-gray-900" dir="auto">
                  {[request.projectName, request.unitNumber].filter(Boolean).join(" – ") || "—"}
                </td>
                <td className="px-3 py-4 text-[11px] text-gray-600">
                  {request.startDate || request.endDate ? (
                    <>
                      <span className="block">{request.startDate ?? "—"}</span>
                      <span className="block">{request.endDate ?? "—"}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-3 py-4">
                  {faceReview ? (
                    <PhotoVerificationBadge verified={request.allPhotosVerified} />
                  ) : (
                    <StatusBadge statusId={request.statusId} statusName={request.statusName} />
                  )}
                </td>
                {!faceReview && (
                  <td className="px-3 py-4 text-[11px] text-gray-900">
                    {request.sourceName ??
                      (knownSources.includes(request.sourceId) ? t(`sources.${request.sourceId}`) : "—")}
                  </td>
                )}
                <td className="px-3 py-4">
                  {open ? (
                    <button
                      type="button"
                      onClick={() => onReview(request)}
                      className="whitespace-nowrap rounded-md bg-blue-600 px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-1"
                    >
                      {t(faceReview ? "reviewFaceId" : "reviewRequest")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onReview(request)}
                      className="rounded-md px-2.5 py-1.5 text-[11px] font-medium text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      {t("view")}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
