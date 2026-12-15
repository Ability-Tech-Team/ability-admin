"use client";

import { useTranslations } from "next-intl";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import Pagination from "@/src/components/Pagination";
import { invoiceStatusKey, type Invoice } from "@/src/services/invoices";
import { useInvoicesPage } from "../hooks/useInvoicesPage";
import InvoiceDetailPanel from "./InvoiceDetailPanel";
import InvoicePrint from "./InvoicePrint";
import InvoiceSummaryCards from "./InvoiceSummaryCards";
import InvoiceToolbar from "./InvoiceToolbar";
import GenerateInvoiceModal from "./GenerateInvoiceModal";
import InvoicesTable from "./InvoicesTable";
import RecordPaymentModal from "./RecordPaymentModal";

type Props = {
  /** Where the browser calls the API, or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  /** Ability Portal, for signing in again when the session has ended. */
  portalBaseUrl: string | null;
};

export default function InvoicesPageClient({ apiBaseUrl, portalBaseUrl }: Props) {
  const t = useTranslations("InvoicesScreen");
  const page = useInvoicesPage({ apiBaseUrl, portalBaseUrl });
  const { list, stats, payment, generate, view, print } = page;

  function statusLabel(invoice: Pick<Invoice, "statusId" | "statusName">): string {
    if (invoice.statusName) return invoice.statusName;
    const key = invoiceStatusKey(invoice.statusId);
    return key ? t(`statuses.${key}`) : "—";
  }

  return (
    <>
      {stats.failure && list.failure?.reason !== stats.failure.reason && (
        <ApiFailureNotice failure={stats.failure} onRetry={stats.reload} className="mx-5" />
      )}
      <InvoiceSummaryCards stats={stats.data} loading={stats.loading} />

      <InvoiceToolbar
        search={page.filters.search}
        isExact={page.filters.isExact}
        statusId={page.filters.statusId}
        projectId={page.filters.projectId}
        invoiceTypeId={page.filters.invoiceTypeId}
        onSearchChange={page.setSearch}
        onExactChange={page.setIsExact}
        onStatusChange={page.setStatusId}
        onProjectChange={page.setProjectId}
        onInvoiceTypeChange={page.setInvoiceTypeId}
        projectOptions={page.projectOptions}
        invoiceTypeOptions={page.invoiceTypeOptions}
        onExport={page.exportSheet}
        exportPending={page.exportPending}
        onGenerateInvoice={generate.open}
      />

      {page.invoiceTypesFailure && list.failure?.reason !== page.invoiceTypesFailure.reason && (
        <ApiFailureNotice failure={page.invoiceTypesFailure} onRetry={page.reloadInvoiceTypes} className="mx-5" />
      )}

      {page.exportFailure && (
        <ApiFailureNotice failure={page.exportFailure} className="mx-5" />
      )}

      {print.failure && <ApiFailureNotice failure={print.failure} className="mx-5" />}

      {payment.paidInvoiceNumber && (
        <div
          role="status"
          className="mx-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] text-emerald-800"
        >
          <span>{t("payment.success", { number: payment.paidInvoiceNumber })}</span>
          <button
            type="button"
            onClick={payment.dismissPaid}
            className="rounded-lg bg-white px-3 py-1.5 font-semibold text-emerald-800 shadow-sm hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {t("dismiss")}
          </button>
        </div>
      )}

      {generate.createdInvoiceNumber && (
        <div
          role="status"
          className="mx-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] text-emerald-800"
        >
          <span>{t("generate.success", { number: generate.createdInvoiceNumber })}</span>
          <button
            type="button"
            onClick={generate.dismissCreated}
            className="rounded-lg bg-white px-3 py-1.5 font-semibold text-emerald-800 shadow-sm hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {t("dismiss")}
          </button>
        </div>
      )}

      {list.failure && <ApiFailureNotice failure={list.failure} onRetry={list.reload} className="mx-5" />}

      <InvoicesTable
        invoices={list.data?.invoices ?? null}
        loading={list.loading}
        statusLabel={statusLabel}
        onView={view.open}
        onDownload={(invoice) => void print.start(invoice)}
        downloadPending={print.pending}
        onRecordPayment={payment.open}
        paymentPending={payment.pending}
        footer={
          list.data && (
            <Pagination
              page={page.page}
              totalPages={list.data.totalPages}
              totalCount={list.data.totalCount}
              onPageChange={page.setPage}
              disabled={list.loading}
            />
          )
        }
      />

      {view.invoice && (
        <InvoiceDetailPanel
          invoice={view.detail ?? view.invoice}
          detail={view.detail}
          loading={view.loading}
          failure={view.failure}
          onRetry={view.reload}
          statusLabel={statusLabel(view.detail ?? view.invoice)}
          onClose={view.close}
        />
      )}

      {print.invoice && (
        <InvoicePrint invoice={print.invoice} statusLabel={statusLabel(print.invoice)} onDone={print.done} />
      )}

      {payment.invoice && (
        <RecordPaymentModal
          invoice={payment.invoice}
          pending={payment.pending}
          failure={payment.failure}
          onSubmit={payment.submit}
          onClose={payment.close}
        />
      )}

      {generate.isOpen && (
        <GenerateInvoiceModal
          apiBaseUrl={apiBaseUrl}
          portalBaseUrl={portalBaseUrl}
          onCreated={generate.created}
          onClose={generate.close}
        />
      )}
    </>
  );
}
