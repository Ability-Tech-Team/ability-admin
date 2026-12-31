"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import type { PlacePhoto, RefusedPhoto } from "../types";
import { IMAGE_EXTENSIONS, PHOTOS_MAX, PHOTO_MAX_MB } from "../utils";
import CountedRow from "./CountedRow";

type Props = {
  photos: PlacePhoto[];
  /** The files of the last pick that weren't added, and why. */
  refused: RefusedPhoto[];
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
};

/** The place's photos: several can be picked at once, up to `PHOTOS_MAX` in all. */
export default function PlacePhotosField({ photos, refused, onAdd, onRemove }: Props) {
  const t = useTranslations("Activities.placeForm.media");
  const inputRef = useRef<HTMLInputElement>(null);
  const full = photos.length >= PHOTOS_MAX;

  return (
    <div className="flex flex-col gap-2">
      <CountedRow
        label={t("photos")}
        count={photos.length}
        max={PHOTOS_MAX}
        action={t("addPhoto")}
        onAction={() => inputRef.current?.click()}
        disabled={full}
        title={full ? t("full", { max: PHOTOS_MAX }) : t("photoHint", { max: PHOTO_MAX_MB })}
      />
      {/* Opened by the button above. */}
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={IMAGE_EXTENSIONS.join(",")}
        aria-label={t("addPhoto")}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          // So picking the same file again still counts as a change.
          e.target.value = "";
          if (files.length > 0) onAdd(files);
        }}
      />
      {refused.length > 0 && (
        <ul role="alert" className="flex flex-col gap-0.5 text-[10px] text-red-600">
          {refused.map(({ name, reason }, index) => (
            <li key={index} className="wrap-break-word">
              {t(`refused.${reason}`, { name, max: reason === "tooMany" ? PHOTOS_MAX : PHOTO_MAX_MB })}
            </li>
          ))}
        </ul>
      )}
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((photo, index) => (
            <li key={photo.key} className="relative">
              <span
                role="img"
                aria-label={t("photo", { number: index + 1 })}
                title={photo.file?.name}
                className="block aspect-square rounded-lg border border-gray-200 bg-gray-100 bg-cover bg-center"
                style={{ backgroundImage: `url(${JSON.stringify(photo.url)})` }}
              />
              <button
                type="button"
                onClick={() => onRemove(photo.key)}
                aria-label={t("removePhoto", { number: index + 1 })}
                className="absolute end-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-gray-600 shadow hover:bg-red-50 hover:text-red-600 transition-colors"
              >
                <svg aria-hidden="true" className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
