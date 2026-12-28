"use client";

import { useTranslations } from "next-intl";
import { ID_TYPE } from "@/src/services/rentals";
import type { IdentityFilesMode } from "@/src/services/rentalSettings";
import { identitySlots } from "../schema";
import type { IdentitySlot, NewTenantValues } from "../types";
import { fieldInput } from "./formStyles";

type Props = {
  tenant: NewTenantValues;
  index: number;
  /** How the project's form asks for ID photos; null while it loads. */
  identityMode: IdentityFilesMode | null;
  onChange: (patch: Partial<NewTenantValues>) => void;
  /** Only additional tenants can be removed. */
  onRemove?: () => void;
};

/** One tenant of a new rental: the first is the primary tenant, the rest are their relatives. */
export default function TenantEditor({ tenant, index, identityMode, onChange, onRemove }: Props) {
  const t = useTranslations("RentalsScreen.add");
  const number = index + 1;
  const id = (field: string) => `rental-tenant-${tenant.key}-${field}`;
  const required = identityMode === "required";

  const setFile = (slot: IdentitySlot, file: File | undefined) =>
    onChange({ identityFiles: { ...tenant.identityFiles, [slot]: file } });

  return (
    <fieldset className="min-w-0 rounded-xl border border-gray-200 px-3 pb-3">
      <legend className="px-1 text-[12px] font-semibold text-gray-900">
        {t(index === 0 ? "primaryTenant" : "additionalTenant", { number })}
      </legend>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={id("name")} className="mb-1 block text-[11px] font-medium text-gray-700">
            {t("tenantName")} <span className="text-red-500">*</span>
          </label>
          <input
            id={id("name")}
            dir="auto"
            aria-required="true"
            value={tenant.name}
            onChange={(event) => onChange({ name: event.target.value })}
            className={fieldInput}
          />
        </div>

        <div className="min-w-0">
          <label htmlFor={id("idNumber")} className="mb-1 block text-[11px] font-medium text-gray-700">
            {t("idNumber")} <span className="text-red-500">*</span>
          </label>
          <input
            id={id("idNumber")}
            dir="ltr"
            aria-required="true"
            minLength={8}
            maxLength={14}
            value={tenant.idNumber}
            onChange={(event) => onChange({ idNumber: event.target.value })}
            className={fieldInput}
          />
        </div>

        <div className="min-w-0">
          <label htmlFor={id("mobile")} className="mb-1 block text-[11px] font-medium text-gray-700">
            {t("mobile")}
          </label>
          <input
            id={id("mobile")}
            type="tel"
            dir="ltr"
            value={tenant.mobileNumber}
            onChange={(event) => onChange({ mobileNumber: event.target.value })}
            className={fieldInput}
          />
        </div>

        <div className="min-w-0">
          <label htmlFor={id("idType")} className="mb-1 block text-[11px] font-medium text-gray-700">
            {t("idType")}
          </label>
          <select
            id={id("idType")}
            value={tenant.idType}
            onChange={(event) =>
              onChange({
                idType: Number(event.target.value) === ID_TYPE.PASSPORT ? ID_TYPE.PASSPORT : ID_TYPE.NATIONAL_ID,
              })
            }
            className={`${fieldInput} bg-white`}
          >
            <option value={ID_TYPE.NATIONAL_ID}>{t(`idTypes.${ID_TYPE.NATIONAL_ID}`)}</option>
            <option value={ID_TYPE.PASSPORT}>{t(`idTypes.${ID_TYPE.PASSPORT}`)}</option>
          </select>
        </div>

        {/* A relative's relationship to the primary tenant (`relative_relation`). */}
        {index > 0 && (
          <div className="min-w-0">
            <label htmlFor={id("relation")} className="mb-1 block text-[11px] font-medium text-gray-700">
              {t("relationship")}
            </label>
            <input
              id={id("relation")}
              dir="auto"
              value={tenant.relation}
              placeholder={t("relationshipPlaceholder")}
              onChange={(event) => onChange({ relation: event.target.value })}
              className={fieldInput}
            />
          </div>
        )}

        {identityMode !== null && identityMode !== "hidden" && (
          <fieldset className="min-w-0 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:col-span-2">
            <legend className="px-1 text-[11px] font-semibold text-gray-900">
              {t(required ? "identityRequired" : "identityOptional", { number })}
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {identitySlots(tenant.idType).map((slot) => {
                const file = tenant.identityFiles[slot];
                const inputId = id(`file-${slot}`);
                return (
                  <div key={slot} className="min-w-0">
                    <label htmlFor={inputId} className="mb-1 block text-[11px] font-medium text-gray-700">
                      {t(`slots.${slot}`)}
                      {required && <span className="text-red-500"> *</span>}
                    </label>
                    <input
                      id={inputId}
                      type="file"
                      accept="image/*,application/pdf,.pdf"
                      aria-required={required}
                      onChange={(event) => {
                        const selected = event.target.files?.[0];
                        if (selected) setFile(slot, selected);
                        event.target.value = "";
                      }}
                      className="w-full text-[11px] text-gray-700 file:me-2 file:rounded-md file:border file:border-gray-200 file:bg-white file:px-3 file:py-1 file:text-[11px] file:font-medium file:text-blue-700 hover:file:bg-gray-50"
                    />
                    {file && (
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-gray-700">
                        <span className="min-w-0 break-words" dir="auto">
                          {t("selectedFile", { name: file.name })}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFile(slot, undefined);
                            document.getElementById(inputId)?.focus();
                          }}
                          className="shrink-0 rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50"
                        >
                          {t("removeFile")}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </fieldset>
        )}
      </div>
      {onRemove && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={onRemove}
            className="rounded-md px-3 py-1.5 text-[11px] font-medium text-gray-600 hover:bg-gray-50"
          >
            {t("removeTenant", { number })}
          </button>
        </div>
      )}
    </fieldset>
  );
}
