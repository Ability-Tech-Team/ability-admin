"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import DetailPanel from "@/src/components/DetailPanel";
import ToggleSwitch from "@/src/components/ToggleSwitch";
import type { ApiFailure } from "@/src/lib/apiFailure";
import type { ActivityCategory, CategoryFormValues, CategorySave, ProjectChoice } from "../types";
import { CATEGORY_IMAGE_MAX_MB, categoryToForm, emptyCategoryForm, savedProject, validateCategoryForm } from "../utils";
import ImageField from "./ImageField";
import ProjectField from "./ProjectField";
import TextField from "./TextField";

type Props = {
  /** The category being edited, or null for a new one. */
  category: ActivityCategory | null;
  /** Where a new category can go. */
  projectChoices: readonly ProjectChoice[];
  /** A new category's project until one is picked. */
  projectDefault: string;
  projectsLoading: boolean;
  pending: boolean;
  failure: ApiFailure | null;
  /** Resolves true once saved. */
  onSave: (values: CategorySave) => Promise<boolean>;
  onClose: () => void;
};

export const CATEGORY_PANEL_WIDTH = "w-[400px] max-w-full";

type CheckedField = "project" | "nameEn" | "nameAr" | "image";

/**
 * Adding or editing a category, in a side panel. A name is checked once the user has left it,
 * and the image once one is picked; saving checks them all.
 */
export default function CategoryFormPanel({
  category,
  projectChoices,
  projectDefault,
  projectsLoading,
  pending,
  failure,
  onSave,
  onClose,
}: Props) {
  const t = useTranslations("Activities");
  const [typed, setForm] = useState<CategoryFormValues>(() =>
    category ? categoryToForm(category) : emptyCategoryForm(),
  );
  const form = category || typed.project ? typed : { ...typed, project: projectDefault };
  const [touched, setTouched] = useState<ReadonlySet<CheckedField>>(new Set());
  const errors = validateCategoryForm(form, category);

  function update<K extends keyof CategoryFormValues>(field: K, value: CategoryFormValues[K]) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function touch(field: CheckedField) {
    setTouched((previous) => new Set(previous).add(field));
  }

  function errorFor(field: CheckedField): string | null {
    const error = touched.has(field) ? errors[field] : undefined;
    return error ? t(`errors.${error}`, { max: CATEGORY_IMAGE_MAX_MB }) : null;
  }

  function close() {
    if (!pending) onClose();
  }

  async function save() {
    if (pending) return;
    setTouched(new Set(["project", "nameEn", "nameAr", "image"]));
    if (Object.keys(errors).length > 0) return;
    const { project, nameEn, nameAr, active, image } = form;
    if (await onSave({ projectId: Number(project), nameEn, nameAr, published: active, image })) {
      toast.success(category ? t("form.saved") : t("form.added"));
    }
  }

  const nameField = (field: "nameEn" | "nameAr") => (
    <TextField
      label={t(`columns.${field}`)}
      required
      dir={field === "nameAr" ? "rtl" : "ltr"}
      value={form[field]}
      onChange={(value) => update(field, value)}
      onBlur={() => touch(field)}
      error={errorFor(field)}
    />
  );

  return (
    <DetailPanel
      title={category ? t("form.editTitle") : t("addCategory")}
      onClose={close}
      closeLabel={t("form.close")}
      width={CATEGORY_PANEL_WIDTH}
    >
      <div className="flex flex-col gap-4 px-5 py-4">
        <ProjectField
          value={form.project}
          choices={projectChoices}
          saved={category && savedProject(category, t("allProjects"))}
          loading={projectsLoading}
          error={errorFor("project")}
          onChange={(project) => {
            update("project", project);
            touch("project");
          }}
        />
        {nameField("nameEn")}
        {nameField("nameAr")}

        <ImageField
          label={t("form.image")}
          maxMb={CATEGORY_IMAGE_MAX_MB}
          file={form.image}
          savedUrl={category?.imageUrl ?? null}
          error={errorFor("image")}
          onPick={(file) => {
            update("image", file);
            touch("image");
          }}
        />

        <div className="flex items-center gap-2">
          <ToggleSwitch checked={form.active} onChange={(active) => update("active", active)} label={t("statuses.active")} />
          <span aria-hidden="true" className="text-[12px] text-gray-600">
            {form.active ? t("statuses.active") : t("statuses.hidden")}
          </span>
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-200 pt-3">
          {failure && <ApiFailureNotice failure={failure} onRetry={save} />}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={close}
              disabled={pending}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("form.cancel")}
            </button>
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-semibold text-white hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? t("form.saving") : t("form.save")}
            </button>
          </div>
        </div>
      </div>
    </DetailPanel>
  );
}
