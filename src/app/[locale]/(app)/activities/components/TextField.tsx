"use client";

import { useId } from "react";
import FormField from "@/src/components/FormField";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  /** Why the value can't be saved, once the user has left the field. */
  error: string | null;
  required?: boolean;
  type?: "text" | "tel" | "url" | "date";
  /** Left out, the browser follows the page (or, for a text box, what is typed). */
  dir?: "ltr" | "rtl";
  placeholder?: string;
  multiline?: boolean;
};

export default function TextField({ label, value, onChange, onBlur, error, required = false, type = "text", dir, placeholder, multiline }: Props) {
  const errorId = useId();
  const shared = {
    value,
    onBlur,
    placeholder,
    "aria-required": required,
    "aria-invalid": error !== null,
    "aria-describedby": error ? errorId : undefined,
  };
  const className = `w-full rounded-lg border px-3 text-[12px] text-gray-700 outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-1 focus:ring-blue-400 ${
    error ? "border-red-300" : "border-gray-200"
  }`;

  return (
    <FormField label={label} required={required}>
      {multiline ? (
        <textarea {...shared} dir={dir ?? "auto"} rows={3} onChange={(e) => onChange(e.target.value)} className={`${className} py-2`} />
      ) : (
        <input {...shared} type={type} dir={dir} onChange={(e) => onChange(e.target.value)} className={`${className} h-9`} />
      )}
      {error && (
        <span id={errorId} className="mt-1 block text-[10px] text-red-600">
          {error}
        </span>
      )}
    </FormField>
  );
}
