"use client";

import { useTranslations } from "next-intl";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import DetailPanel from "@/src/components/DetailPanel";
import type { ApiFailure } from "@/src/lib/apiFailure";
import { amountDue, type Invoice, type InvoiceDetail } from "@/src/services/invoices";
import { formatAmount, paymentSummary, statusLook } from "../utils";

type Props = {
  /** The row that was opened: shown while its details load. */
  invoice: Invoice;
  /** The full invoice; null until it loads. */
  detail: InvoiceDetail | null;
  loading: boolean;
  failure: ApiFailure | null;
  onRetry: () => void;
  statusLabel: string;
  onClose: () => void;
};

/** One invoice: what it is for, its services, its payments and its history. */
export default function InvoiceDetailPanel({ invoice, detail, loading, failure, onRetry, statusLabel, onClose }: Props) {
  const t = useTranslations("InvoicesScreen.detail");
  const look = statusLook(invoice.statusId);

  return (
    <DetailPanel title={invoice.invoiceNumber} onClose={onClose} width="w-[480px] max-w-full" closeLabel={t("close")}>
      <div className="flex flex-col gap-5 p-5">
        {failure && <ApiFailureNotice failure={failure} onRetry={onRetry} />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${look.badge}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${look.dot}`} />
            <span className="text-[10.5px] font-medium">{statusLabel}</span>
          </span>
          <span className="text-[18px] font-bold text-gray-900">{formatAmount(invoice.totalAmount)}</span>
        </div>

        {!detail && loading && <p className="text-[12px] text-gray-400">{t("loading")}</p>}

        {detail && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <InfoCard label={t("customer")} value={[detail.customerName, detail.customerMobile].filter(Boolean).join(" · ")} />
              <InfoCard label={t("unit")} value={[detail.projectName, detail.unitNumber].filter(Boolean).join(" · ")} />
              <InfoCard label={t("type")} value={detail.invoiceTypeName} />
              <InfoCard label={t("date")} value={detail.invoiceDate} />
              <InfoCard label={t("createdBy")} value={detail.createdBy} />
              <InfoCard label={t("createdAt")} value={detail.createdAt} />
              {detail.ticketId !== null && <InfoCard label={t("serviceRequest")} value={`#${detail.ticketId}`} />}
              {detail.requesterName && <InfoCard label={t("requester")} value={detail.requesterName} />}
              <InfoCard label={t("paid")} value={formatAmount(detail.paidAmount)} />
              <InfoCard label={t("due")} value={formatAmount(amountDue(detail))} />
              {detail.refundedAmount > 0 && <InfoCard label={t("refunded")} value={formatAmount(detail.refundedAmount)} />}
              {detail.notes && <InfoCard wide label={t("notes")} value={detail.notes} />}
              {detail.voidReason && <InfoCard wide label={t("voidReason")} value={detail.voidReason} />}
              {detail.refundReason && <InfoCard wide label={t("refundReason")} value={detail.refundReason} />}
            </div>

            {detail.services.length > 0 && (
              <Section title={t("services")}>
                <ul className="flex flex-col gap-2">
                  {detail.services.map((service, i) => (
                    <li key={`${service.id}-${i}`} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 text-[11px]">
                      <span className="min-w-0 text-gray-900">
                        {service.name ?? `#${service.id}`} × {service.quantity}
                      </span>
                      <span className="shrink-0 font-semibold text-gray-900">{formatAmount(service.total)}</span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <Section title={t("payments")}>
              {detail.payments.length === 0 ? (
                <p className="text-[11px] text-gray-400">{t("noPayments")}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {detail.payments.map((payment) => (
                    <li key={payment.id} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 text-[11px]">
                      <span className="min-w-0">
                        <span className="block text-gray-900">{payment.method ?? "—"}</span>
                        <span className="block break-words text-[10px] text-gray-400">{paymentSummary(payment)}</span>
                      </span>
                      <span className="shrink-0 font-semibold text-gray-900">{formatAmount(payment.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title={t("history")}>
              {detail.logs.length === 0 && <p className="text-[11px] text-gray-400">{t("noHistory")}</p>}
              <div className="flex flex-col">
                {detail.logs.map((entry, i) => (
                  <div key={entry.id} className="flex gap-3 pb-4 last:pb-0">
                    <div className="flex flex-col items-center">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500" />
                      {i < detail.logs.length - 1 && <span className="mt-1 w-px flex-1 bg-gray-200" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-gray-900">{entry.description ?? entry.statusName ?? "—"}</p>
                      <p className="mt-0.5 text-[10px] text-gray-400">{[entry.by, entry.at].filter(Boolean).join(" · ")}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          </>
        )}
      </div>
    </DetailPanel>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-[12px] font-semibold text-gray-900">{title}</h3>
      {children}
    </div>
  );
}

function InfoCard({ label, value, wide }: { label: string; value: string | null; wide?: boolean }) {
  return (
    <div className={`rounded-lg bg-gray-50 px-3 py-2 ${wide ? "col-span-2" : ""}`}>
      <p className="text-[10px] text-gray-400">{label}</p>
      <p className="whitespace-pre-wrap break-words text-[11px] font-medium text-gray-900">{value || "—"}</p>
    </div>
  );
}
