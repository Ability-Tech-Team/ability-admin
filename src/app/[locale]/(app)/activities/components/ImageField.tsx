"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { IMAGE_EXTENSIONS } from "../utils";

type Props = {
  label: string;
  maxMb: number;
  /** The newly picked file. */
  file: File | null;
  /** The saved image, kept unless another is picked. */
  savedUrl: string | null;
  error: string | null;
  onPick: (file: File) => void;
};

/** A category's image or a place's logo: click, use the keyboard, or drop a file on the box. */
export default function ImageField({ label, maxMb, file, savedUrl, error, onPick }: Props) {
  const t = useTranslations("Activities.form");
  const id = useId();
  const [dragging, setDragging] = useState(false);

  // Closing the file picker without choosing keeps the earlier file.
  function pick(files: FileList | null) {
    if (files?.[0]) onPick(files[0]);
  }

  return (
    <div>
      <span id={`${id}-label`} className="mb-1 block text-[11px] font-medium text-gray-700">
        {label}
        {!savedUrl && <span className="text-red-500"> *</span>}
      </span>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files);
        }}
        className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-3 text-center transition-colors focus-within:border-blue-400 focus-within:ring-1 focus-within:ring-blue-400 hover:bg-blue-50 ${
          error ? "border-red-300" : "border-blue-300"
        } ${dragging ? "bg-blue-50" : "bg-slate-50"}`}
      >
        <input
          type="file"
          accept={IMAGE_EXTENSIONS.join(",")}
          onChange={(e) => {
            pick(e.target.files);
            // So picking the same file again still counts as a change.
            e.target.value = "";
          }}
          aria-labelledby={`${id}-label ${id}-action`}
          aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
          aria-invalid={error !== null}
          className="sr-only"
        />
        {savedUrl && !file ? (
          <span
            aria-hidden="true"
            className="h-12 w-12 rounded-lg bg-cover bg-center"
            style={{ backgroundImage: `url(${JSON.stringify(savedUrl)})` }}
          />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white text-blue-600">
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 15V4m0 0L8 8m4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
            </svg>
          </span>
        )}
        <span id={`${id}-action`} className="max-w-full truncate text-[12px] font-medium text-gray-900">
          {file ? <bdi>{file.name}</bdi> : savedUrl ? t("replaceImage") : t("chooseImage")}
        </span>
        <span id={`${id}-hint`} className="text-[10px] text-gray-400">
          {t("imageHint", { max: maxMb })}
        </span>
      </label>
      {error && (
        <span id={`${id}-error`} role="alert" className="mt-1 block text-[10px] text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
