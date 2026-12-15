"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { amountDue, type InvoiceDetail } from "@/src/services/invoices";
import { formatAmount, paymentSummary } from "../utils";

type Props = {
  invoice: InvoiceDetail;
  statusLabel: string;
  /** The print window was closed, whether it printed or not. */
  onDone: () => void;
};

/**
 * The invoice as one printed page (`print-only` in globals.css). Mounting it opens the browser's
 * print window, where the user prints it or saves it as a PDF named after the invoice.
 */
export default function InvoicePrint({ invoice, statusLabel, onDone }: Props) {
  const t = useTranslations("InvoicesScreen.detail");

  useEffect(() => {
    const title = document.title;
    document.title = `invoice-${invoice.invoiceNumber}`;
    const restore = () => {
      document.title = title;
    };
    const done = () => {
      restore();
      onDone();
    };
    window.addEventListener("afterprint", done);
    // After this commit has been painted, so the page is there to print.
    const timer = setTimeout(() => window.print(), 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("afterprint", done);
      restore();
    };
  }, [invoice.invoiceNumber, onDone]);

  const facts: [string, string | null][] = [
    [t("status"), statusLabel],
    [t("type"), invoice.invoiceTypeName],
    [t("date"), invoice.invoiceDate],
    [t("customer"), [invoice.customerName, invoice.customerMobile].filter(Boolean).join(" · ")],
    [t("unit"), invoice.unitNumber],
    ...(invoice.ticketId !== null ? ([[t("serviceRequest"), `#${invoice.ticketId}`]] as [string, string][]) : []),
    ...(invoice.notes ? ([[t("notes"), invoice.notes]] as [string, string][]) : []),
  ];
  const cell = "border border-gray-300 px-3 py-2 text-start";

  return createPortal(
    <div className="print-only bg-white p-8 text-[12px] text-black">
      <div className="mb-6 flex items-start justify-between border-b border-gray-300 pb-4">
        <div>
          <p className="text-[18px] font-bold">{invoice.projectName ?? ""}</p>
          <p className="mt-1 text-gray-600">{t("title")}</p>
        </div>
        <p className="text-[14px] font-semibold">{invoice.invoiceNumber}</p>
      </div>

      <table className="mb-6 w-full border-collapse">
        <tbody>
          {facts.map(([label, value]) => (
            <tr key={label}>
              <th scope="row" className={`${cell} w-1/3 font-medium text-gray-600`}>{label}</th>
              <td className={cell}>{value || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {invoice.services.length > 0 && (
        <>
          <h2 className="mb-2 text-[13px] font-bold">{t("services")}</h2>
          <table className="mb-6 w-full border-collapse">
            <thead>
              <tr>
                <th className={cell}>{t("service")}</th>
                <th className={cell}>{t("quantity")}</th>
                <th className={cell}>{t("price")}</th>
                <th className={cell}>{t("total")}</th>
              </tr>
            </thead>
            <tbody>
              {invoice.services.map((service, i) => (
                <tr key={`${service.id}-${i}`}>
                  <td className={cell}>{service.name ?? `#${service.id}`}</td>
                  <td className={cell}>{service.quantity}</td>
                  <td className={cell}>{formatAmount(service.price)}</td>
                  <td className={cell}>{formatAmount(service.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {invoice.payments.length > 0 && (
        <>
          <h2 className="mb-2 text-[13px] font-bold">{t("payments")}</h2>
          <table className="mb-6 w-full border-collapse">
            <tbody>
              {invoice.payments.map((payment) => (
                <tr key={payment.id}>
                  <td className={cell}>{payment.method ?? "—"}</td>
                  <td className={cell}>{paymentSummary(payment)}</td>
                  <td className={cell}>{formatAmount(payment.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <table className="ms-auto w-1/2 border-collapse">
        <tbody>
          <Amount label={t("total")} value={invoice.totalAmount} strong />
          <Amount label={t("paid")} value={invoice.paidAmount} />
          {invoice.refundedAmount > 0 && <Amount label={t("refunded")} value={invoice.refundedAmount} />}
          <Amount label={t("due")} value={amountDue(invoice)} strong />
        </tbody>
      </table>
    </div>,
    document.body,
  );
}

function Amount({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <tr className={strong ? "font-bold" : ""}>
      <th scope="row" className="py-1 text-start font-[inherit]">{label}</th>
      <td className="py-1 text-end">{formatAmount(value)}</td>
    </tr>
  );
}
