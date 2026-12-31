"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { ActivityPlaceDetails, PlaceFormValues } from "../types";
import { PLACE_LOGO_MAX_MB, checkImage, emptyPlaceForm, placeToForm, validatePlaceForm } from "../utils";

type Field = keyof PlaceFormValues;

/**
 * The place form: its values, what is wrong with the fields the user has been in, and the logo
 * to preview (the picked file once it has been read, else the saved one). A new place's project
 * is `projectDefault` until one is picked.
 */
export function usePlaceForm(place: ActivityPlaceDetails | null, projectDefault: string) {
  const t = useTranslations("Activities.errors");
  const [typed, setForm] = useState<PlaceFormValues>(() => (place ? placeToForm(place) : emptyPlaceForm()));
  const [touched, setTouched] = useState<ReadonlySet<Field>>(new Set());
  const [readLogo, setReadLogo] = useState<{ file: File; url: string } | null>(null);
  const form = place || typed.project ? typed : { ...typed, project: projectDefault };

  const errors: Partial<Record<Field, string>> = {};
  const found = Object.entries(validatePlaceForm(form, place));
  for (const [field, error] of found as [Field, Parameters<typeof t>[0]][]) {
    if (touched.has(field)) errors[field] = t(error, { max: PLACE_LOGO_MAX_MB });
  }

  function update<K extends Field>(field: K, value: PlaceFormValues[K]) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function touch(field: Field) {
    setTouched((previous) => new Set(previous).add(field));
  }

  function pickLogo(file: File) {
    update("logo", file);
    touch("logo");
    if (checkImage(file, PLACE_LOGO_MAX_MB)) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setReadLogo({ file, url: reader.result });
    };
    reader.readAsDataURL(file);
  }

  return {
    form,
    errors,
    valid: found.length === 0,
    /** Shows what is wrong everywhere, when the user tries to save. */
    touchAll: () => setTouched(new Set(Object.keys(form) as Field[])),
    update,
    touch,
    pickLogo,
    /** Another project has other categories, so the chosen one is cleared. */
    chooseProject: (project: string) => {
      setForm((previous) => ({ ...previous, project, categoryId: "" }));
      touch("project");
    },
    // Another file may have been picked since that one was read.
    logoUrl: form.logo ? (readLogo?.file === form.logo ? readLogo.url : null) : (place?.logoUrl ?? null),
  };
}
