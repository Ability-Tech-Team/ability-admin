"use client";

import { useState } from "react";
import { toast } from "sonner";
import ToggleSwitch from "@/src/components/ToggleSwitch";
import FilterDropdown from "@/src/components/FilterDropdown";
import SelectWrapper from "@/src/components/SelectWrapper";
import ModalWrapper from "@/src/components/ModalWrapper";
import CloseButton from "@/src/components/CloseButton";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import { useServiceCatalogPage } from "../hooks/useServiceCatalogPage";
import { formatPrice } from "../utils";

type Props = {
  /** Where the browser calls the API, or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  /** Ability Portal, for signing in again when the session has ended. */
  portalBaseUrl: string | null;
  statusOptions: { value: string; label: string }[];
  labels: {
    searchPlaceholder: string;
    exactSearch: string;
    departments: string;
    status: string;
    addService: string;
    baseCost: string;
    serviceName: string;
    department: string;
    description: string;
    baseCostLabel: string;
    save: string;
    cancel: string;
    added: string;
    loading: string;
    empty: string;
    notAvailable: string;
  };
};

/**
 * The service catalog, read from the API and filtered on the screen. Adding a service and
 * switching one on or off have no admin route yet, so those controls are disabled.
 */
export default function ServiceCatalogPageClient({ apiBaseUrl, portalBaseUrl, statusOptions, labels }: Props) {
  const page = useServiceCatalogPage({ apiBaseUrl, portalBaseUrl });
  const { list, shown, departmentOptions } = page;
  const [showAdd, setShowAdd] = useState(false);

  return (
    <div className="mx-5 pb-8">
      {/* Toolbar */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <svg className="absolute start-2 top-1/2 h-3 w-3 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={page.search}
              onChange={(e) => page.setSearch(e.target.value)}
              placeholder={labels.searchPlaceholder}
              className="h-9 w-[240px] rounded-lg border border-gray-200 bg-white ps-7 pe-2 text-[10.5px] text-gray-700 outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-colors"
            />
          </div>

          {/* Exact search */}
          <label className="flex items-center gap-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={page.exact}
              onChange={(e) => page.setExact(e.target.checked)}
              className="h-3 w-3 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-[12px] text-gray-500">{labels.exactSearch}</span>
          </label>

          {/* Departments filter */}
          <FilterDropdown
            label={labels.departments}
            options={departmentOptions}
            onChange={page.setDepartmentIds}
          />

          {/* Status filter */}
          <FilterDropdown
            label={labels.status}
            options={statusOptions}
            onChange={page.setStatuses}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          disabled
          title={labels.notAvailable}
          className="rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-semibold text-white hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-600"
        >
          {labels.addService}
        </button>
      </div>

      {list.failure && <ApiFailureNotice failure={list.failure} onRetry={list.reload} className="mb-4" />}

      {shown.length === 0 && (
        <div className="py-10 text-center text-[12px] text-gray-400">
          {list.loading ? labels.loading : list.data ? labels.empty : "—"}
        </div>
      )}

      {/* Grid */}
      <div
        className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${list.loading && list.data ? "opacity-60" : ""}`}
        aria-busy={list.loading}
      >
        {shown.map((service) => (
          <div
            key={service.id}
            className="flex flex-col gap-2 rounded-xl border border-gray-100 bg-white px-5 py-4 shadow-sm"
          >
            {/* Top row: name + toggle */}
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-gray-900">{service.name}</span>
              {service.active === null ? (
                <span className="text-[11px] text-gray-300">—</span>
              ) : (
                <ToggleSwitch checked={service.active} onChange={() => {}} disabled title={labels.notAvailable} />
              )}
            </div>

            {/* Department badge */}
            <div>
              <span className="inline-block rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-medium text-blue-600">
                {service.department ?? "—"}
              </span>
            </div>

            {/* Description */}
            {service.description && <p className="text-[12px] text-gray-500">{service.description}</p>}

            {/* Base cost, without a currency */}
            <p className="text-[12px] text-gray-700">
              {labels.baseCost}: <strong>{formatPrice(service.baseCost)}</strong>
            </p>
          </div>
        ))}
      </div>

      {/* Add Service Modal */}
      {showAdd && (
        <ModalWrapper onClose={() => setShowAdd(false)} width="max-w-md">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <h2 className="text-[14px] font-bold text-gray-900">
              {labels.addService}
            </h2>
            <CloseButton onClick={() => setShowAdd(false)} />
          </div>
          {/* Body */}
          <div className="flex flex-col gap-3 px-6 py-5">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-gray-500">{labels.serviceName}</label>
              <input
                type="text"
                className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-gray-500">{labels.department}</label>
              <SelectWrapper>
                <select className="h-9 w-full appearance-none rounded-lg border border-gray-200 bg-white ps-3 pe-10 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400">
                  {departmentOptions.map((opt) => (
                    <option key={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </SelectWrapper>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-gray-500">{labels.description}</label>
              <textarea
                rows={2}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-gray-500">{labels.baseCostLabel}</label>
              <input
                type="number"
                className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
              />
            </div>
          </div>
          {/* Footer */}
          <div className="flex justify-end gap-2 border-t border-gray-100 px-6 py-4">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-gray-200 px-4 py-1.5 text-[12px] font-medium text-gray-600 hover:bg-gray-50 transition-colors"
            >
              {labels.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                toast.success(labels.added);
                setShowAdd(false);
              }}
              className="rounded-lg bg-blue-600 px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              {labels.save}
            </button>
          </div>
        </ModalWrapper>
      )}
    </div>
  );
}
