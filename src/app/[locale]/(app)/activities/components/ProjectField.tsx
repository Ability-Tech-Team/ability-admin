"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import FormField from "@/src/components/FormField";
import SelectWrapper from "@/src/components/SelectWrapper";
import type { ProjectChoice } from "../types";

type Props = {
  /** The chosen project id, or "". */
  value: string;
  choices: readonly ProjectChoice[];
  /** A saved category's or place's project: shown, never changed (the API has no move). */
  saved: ProjectChoice | null;
  loading: boolean;
  error: string | null;
  onChange: (value: string) => void;
  onBlur?: () => void;
};

/** The project a new category or place is added to; "All projects" shows it in every project's app. */
export default function ProjectField({ value, choices, saved, loading, error, onChange, onBlur }: Props) {
  const t = useTranslations("Activities");
  const id = useId();
  const options = saved ? [saved] : choices;

  return (
    <FormField label={t("project")} required>
      <SelectWrapper>
        <select
          value={saved ? String(saved.id) : value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          disabled={saved !== null || loading || choices.length <= 1}
          title={saved ? t("form.projectFixed") : undefined}
          aria-required="true"
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-9 w-full appearance-none rounded-lg border bg-white ps-3 pe-10 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-70 ${
            error ? "border-red-300" : "border-gray-200"
          }`}
        >
          {!saved && !value && <option value="">{loading ? t("loadingProjects") : t("form.selectProject")}</option>}
          {options.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </SelectWrapper>
      {error && (
        <span id={`${id}-error`} className="mt-1 block text-[10px] text-red-600">
          {error}
        </span>
      )}
    </FormField>
  );
}
