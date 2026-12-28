"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import ToggleSwitch from "@/src/components/ToggleSwitch";
import type { RentalSettings } from "@/src/services/rentalSettings";
import { flagValue, heldByFaceId, isFixed, type FieldFlag } from "../utils";

type Props = {
  settings: RentalSettings;
  disabled: boolean;
  onFlag: (key: string, flag: FieldFlag, value: boolean) => void;
  onMove: (from: number, to: number) => void;
};

const headCell = "px-3 py-3 text-start text-[11px] font-semibold text-gray-500";

/**
 * The request form's fields in the app's order: rows are dragged to reorder them, or moved with
 * the arrow buttons from the keyboard.
 */
export default function FormFieldsTable({ settings, disabled, onFlag, onMove }: Props) {
  const t = useTranslations("RentalConfiguration");
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const last = settings.fields.length - 1;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px]">
        <thead>
          <tr className="border-b border-gray-100">
            <th scope="col" className={`${headCell} w-16`}>
              <span className="sr-only">{t("columns.order")}</span>
            </th>
            <th scope="col" className={headCell}>{t("columns.labelEn")}</th>
            <th scope="col" className={headCell}>{t("columns.labelAr")}</th>
            <th scope="col" className={headCell}>{t("columns.type")}</th>
            <th scope="col" className={headCell}>{t("columns.required")}</th>
            <th scope="col" className={headCell}>{t("columns.enabled")}</th>
          </tr>
        </thead>
        <tbody>
          {settings.fields.map((field, index) => {
            const enabled = flagValue(settings, field, "isEnabled");
            const cell = (flag: FieldFlag) => {
              if (isFixed(field.key, flag)) {
                return <span className="text-[11px] font-medium text-gray-700">{t("always")}</span>;
              }
              const held = heldByFaceId(settings, field.key);
              // A field the form doesn't ask for can't be required.
              const off = flag === "isRequired" && !enabled;
              return (
                <ToggleSwitch
                  checked={flagValue(settings, field, flag) && !off}
                  onChange={(value) => onFlag(field.key, flag, value)}
                  label={t(flag === "isRequired" ? "requiredLabel" : "enabledLabel", { field: field.enLabel })}
                  disabled={disabled || held || off}
                  title={held ? t("heldByFaceId") : off ? t("enableFirst") : undefined}
                />
              );
            };
            return (
              <tr
                key={field.key}
                draggable={!disabled}
                onDragStart={(event) => {
                  setDragged(index);
                  event.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => {
                  setDragged(null);
                  setOver(null);
                }}
                onDragOver={(event) => {
                  if (dragged === null) return;
                  event.preventDefault();
                  setOver(index);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragged !== null) onMove(dragged, index);
                  setDragged(null);
                  setOver(null);
                }}
                className={`border-b border-gray-50 transition-colors last:border-0 hover:bg-gray-50 ${
                  dragged === index ? "opacity-50" : ""
                } ${over === index && dragged !== index ? "bg-blue-50" : ""}`}
              >
                <td className="px-2 py-2">
                  <div className="flex items-center gap-0.5">
                    <span aria-hidden="true" className={`text-gray-400 ${disabled ? "" : "cursor-grab"}`}>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path d="M3 4h8M3 7h8M3 10h8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                      </svg>
                    </span>
                    <button
                      type="button"
                      disabled={disabled || index === 0}
                      onClick={() => onMove(index, index - 1)}
                      aria-label={t("moveUp", { field: field.enLabel })}
                      className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                        <path d="M2 6.5 5 3.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.4" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      disabled={disabled || index === last}
                      onClick={() => onMove(index, index + 1)}
                      aria-label={t("moveDown", { field: field.enLabel })}
                      className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                        <path d="M2 3.5 5 6.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.4" />
                      </svg>
                    </button>
                  </div>
                </td>
                <td className="px-3 py-3 text-[12px] font-medium text-gray-800" dir="ltr">
                  {field.enLabel}
                </td>
                <td className="px-3 py-3 text-[12px] text-gray-600" dir="rtl">
                  {field.arLabel}
                </td>
                <td className="px-3 py-3">
                  <span className="inline-block whitespace-nowrap rounded-full border border-[#bedbff] bg-[#eff6ff] px-2.5 py-0.5 text-[10px] font-medium text-[#1447e6]">
                    {t(`types.${field.type}`)}
                  </span>
                </td>
                <td className="px-3 py-2">{cell("isRequired")}</td>
                <td className="px-3 py-2">{cell("isEnabled")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
