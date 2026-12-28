"use client";

import { useTranslations } from "next-intl";
import { PLATE_TEXT_MAX_LENGTH } from "../schema";
import type { NewVehicleValues } from "../types";
import { fieldInput } from "./formStyles";

type Props = {
  vehicle: NewVehicleValues;
  index: number;
  onChange: (patch: Partial<NewVehicleValues>) => void;
  onRemove: () => void;
};

/** One of the primary tenant's cars (`cars`), with its papers (`tenant_car_<i>_files`). */
export default function VehicleEditor({ vehicle, index, onChange, onRemove }: Props) {
  const t = useTranslations("RentalsScreen.add");
  const number = index + 1;
  const id = (field: string) => `rental-vehicle-${vehicle.key}-${field}`;
  const addFiles = (files: FileList | null) => {
    if (files && files.length > 0) onChange({ files: [...vehicle.files, ...Array.from(files)] });
  };

  return (
    <div role="group" aria-label={t("vehicleNumber", { number })} className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-3">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="min-w-0">
          <label htmlFor={id("make")} className="mb-1 block text-[11px] font-medium text-gray-700">
            {t("vehicle.brand")} <span className="text-red-500">*</span>
          </label>
          <input
            id={id("make")}
            dir="auto"
            value={vehicle.make}
            onChange={(event) => onChange({ make: event.target.value })}
            className={fieldInput}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={id("model")} className="mb-1 block text-[11px] font-medium text-gray-700">
            {t("vehicle.model")} <span className="text-red-500">*</span>
          </label>
          <input
            id={id("model")}
            dir="auto"
            value={vehicle.model}
            onChange={(event) => onChange({ model: event.target.value })}
            className={fieldInput}
          />
        </div>
        <fieldset className="min-w-0">
          <legend className="mb-1 text-[11px] font-medium text-gray-700">
            {t("vehicle.plate")} <span className="text-red-500">*</span>
          </legend>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <input
              aria-label={t("vehicle.plateText")}
              placeholder={t("vehicle.plateText")}
              dir="auto"
              maxLength={PLATE_TEXT_MAX_LENGTH * 2}
              value={vehicle.plateText}
              onChange={(event) => onChange({ plateText: event.target.value })}
              className={fieldInput}
            />
            <span aria-hidden="true" className="text-gray-500">
              -
            </span>
            <input
              aria-label={t("vehicle.plateNumber")}
              placeholder={t("vehicle.plateNumber")}
              dir="ltr"
              inputMode="numeric"
              value={vehicle.plateNumber}
              onChange={(event) => onChange({ plateNumber: event.target.value })}
              className={fieldInput}
            />
          </div>
        </fieldset>
        <div className="min-w-0 md:col-span-3">
          <p className="mb-1 text-[11px] font-medium text-gray-700">{t("vehicle.attachments")}</p>
          <label
            className="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-center text-[11px] text-gray-600 hover:bg-blue-50 focus-within:ring-2 focus-within:ring-blue-400"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              addFiles(event.dataTransfer.files);
            }}
          >
            <input
              type="file"
              multiple
              aria-label={t("vehicleFiles", { number })}
              className="sr-only"
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
            />
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path
                d="M9 12V2M5.5 5.5L9 2l3.5 3.5M3 10.5V15h12v-4.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {t("chooseFiles")}
          </label>
          {vehicle.files.length > 0 && (
            <ul className="mt-1 divide-y divide-gray-100">
              {vehicle.files.map((file, fileIndex) => (
                <li key={`${file.name}-${fileIndex}`} className="flex items-center justify-between gap-2 py-1 text-[11px] text-gray-700">
                  <span className="min-w-0 break-words" dir="auto">
                    {file.name}
                  </span>
                  <button
                    type="button"
                    aria-label={t("removeNamedFile", { name: file.name })}
                    onClick={() => onChange({ files: vehicle.files.filter((_, i) => i !== fileIndex) })}
                    className="shrink-0 rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50"
                  >
                    {t("removeFile")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onRemove}
          className="rounded-md px-3 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50"
        >
          {t("removeVehicle", { number })}
        </button>
      </div>
    </div>
  );
}
