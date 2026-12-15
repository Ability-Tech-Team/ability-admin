"use client";

import { useState } from "react";
import { toast } from "sonner";
import ToggleSwitch from "@/src/components/ToggleSwitch";
import ModalWrapper from "@/src/components/ModalWrapper";
import CloseButton from "@/src/components/CloseButton";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import { useDepartmentsPage } from "../hooks/useDepartmentsPage";

type Props = {
  /** Where the browser calls the API, or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  /** Ability Portal, for signing in again when the session has ended. */
  portalBaseUrl: string | null;
  labels: {
    addDepartment: string;
    head: string;
    staff: string;
    active: string;
    inactive: string;
    added: string;
    nameEn: string;
    nameAr: string;
    headLabel: string;
    save: string;
    cancel: string;
    loading: string;
    empty: string;
    notAvailable: string;
  };
};

/**
 * The departments, read from the API. Adding a department and switching one on or off have no
 * admin route yet, so those controls are disabled; the API keeps no head or staff count ("—").
 */
export default function DepartmentsPageClient({ apiBaseUrl, portalBaseUrl, labels }: Props) {
  const list = useDepartmentsPage({ apiBaseUrl, portalBaseUrl });
  const departments = list.data ?? [];
  const [showAdd, setShowAdd] = useState(false);

  return (
    <div className="mx-5 pb-8">
      {/* Add button */}
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          disabled
          title={labels.notAvailable}
          className="rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-semibold text-white hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-600"
        >
          {labels.addDepartment}
        </button>
      </div>

      {list.failure && <ApiFailureNotice failure={list.failure} onRetry={list.reload} className="mb-4" />}

      {departments.length === 0 && (
        <div className="py-10 text-center text-[12px] text-gray-400">
          {list.loading ? labels.loading : list.data ? labels.empty : "—"}
        </div>
      )}

      {/* Grid */}
      <div
        className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${list.loading && list.data ? "opacity-60" : ""}`}
        aria-busy={list.loading}
      >
        {departments.map((dept) => (
          <div
            key={dept.id}
            className="flex flex-col gap-2 rounded-xl border border-gray-100 bg-white px-5 py-4 shadow-sm"
          >
            {/* Top row: name + toggle */}
            <div className="flex items-start justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="text-[13px] font-bold text-gray-900">
                  {dept.nameEn}
                </span>
                <span className="text-[11px] text-gray-400">{dept.nameAr ?? "—"}</span>
              </div>
              <div className="flex items-center gap-2">
                {dept.active === null ? (
                  <span className="text-[11px] text-gray-300">—</span>
                ) : (
                  <>
                    <ToggleSwitch checked={dept.active} onChange={() => {}} disabled title={labels.notAvailable} />
                    <span
                      className={`text-[11px] font-medium ${
                        dept.active ? "text-gray-700" : "text-gray-400"
                      }`}
                    >
                      {dept.active ? labels.active : labels.inactive}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Bottom row: head + staff (the API keeps neither) */}
            <div className="flex items-center gap-4 text-[12px] text-gray-600">
              <span>
                {labels.head}: <strong>—</strong>
              </span>
              <span>
                {labels.staff}: <strong>—</strong>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Add Department Modal */}
      {showAdd && (
        <ModalWrapper onClose={() => setShowAdd(false)} width="max-w-md">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <h2 className="text-[14px] font-bold text-gray-900">
              {labels.addDepartment}
            </h2>
            <CloseButton onClick={() => setShowAdd(false)} />
          </div>
          {/* Body */}
          <div className="flex flex-col gap-3 px-6 py-5">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-gray-500">
                {labels.nameEn}
              </label>
              <input
                type="text"
                className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-gray-500">
                {labels.nameAr}
              </label>
              <input
                type="text"
                dir="rtl"
                className="h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-gray-500">
                {labels.headLabel}
              </label>
              <input
                type="text"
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
