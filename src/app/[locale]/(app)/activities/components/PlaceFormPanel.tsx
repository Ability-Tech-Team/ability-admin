"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import DetailPanel from "@/src/components/DetailPanel";
import FormField from "@/src/components/FormField";
import SelectWrapper from "@/src/components/SelectWrapper";
import type { ApiFailure } from "@/src/lib/apiFailure";
import type { ActivityPlaceChanges, ActivityPlaceInput } from "@/src/services/activityPlaces";
import { useCategoryOptions } from "../hooks/useCategoryOptions";
import { usePlaceForm } from "../hooks/usePlaceForm";
import { usePlaceOffers } from "../hooks/usePlaceOffers";
import { usePlacePhotos } from "../hooks/usePlacePhotos";
import type { ActivityPlace, ActivityPlaceDetails, ProjectChoice } from "../types";
import { PLACE_LOGO_MAX_MB, isMapLink, nameIn, placeChanges, savedProject, validateOffer } from "../utils";
import ImageField from "./ImageField";
import LabelledSwitch from "./LabelledSwitch";
import OpeningHoursFields from "./OpeningHoursFields";
import PlaceOffersField from "./PlaceOffersField";
import PlacePhotosField from "./PlacePhotosField";
import PlacePreview from "./PlacePreview";
import ProjectField from "./ProjectField";
import TextField from "./TextField";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The place being edited, or null for a new one. */
  place: ActivityPlaceDetails | null;
  /** Where a new place can go. */
  projectChoices: readonly ProjectChoice[];
  /** A new place's project until one is picked. */
  projectDefault: string;
  projectsLoading: boolean;
  pending: boolean;
  failure: ApiFailure | null;
  /** Resolves true once saved. */
  onCreate: (input: ActivityPlaceInput) => Promise<boolean>;
  onUpdate: (place: ActivityPlace, changes: ActivityPlaceChanges) => Promise<boolean>;
  onClose: () => void;
};

export const PLACE_PANEL_WIDTH = "w-[760px] max-w-full";

const sectionClass = "flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm";
const openMapClass = "self-start rounded-lg border border-blue-500 px-3 py-2 text-[12px] font-medium text-blue-600";

/** Adding or editing a place, in a side panel, with a preview of it in the mobile app. */
export default function PlaceFormPanel({
  apiBaseUrl,
  portalBaseUrl,
  place,
  projectChoices,
  projectDefault,
  projectsLoading,
  pending,
  failure,
  onCreate,
  onUpdate,
  onClose,
}: Props) {
  const t = useTranslations("Activities");
  const f = useTranslations("Activities.placeForm");
  const locale = useLocale();
  const id = useId();
  const { form, update, touch, touchAll, valid, errors, logoUrl, pickLogo, chooseProject } = usePlaceForm(
    place,
    projectDefault,
  );
  const offers = usePlaceOffers(place);
  const photos = usePlacePhotos(place);
  const [tried, setTried] = useState(false);
  const categoryOptions = useCategoryOptions({
    apiBaseUrl,
    portalBaseUrl,
    projectId: form.project ? Number(form.project) : null,
  });
  const categories = categoryOptions.data ?? [];
  // A saved place's category, even before the options load.
  const categoryChoices =
    place && !categories.some(({ id: categoryId }) => categoryId === place.category.id)
      ? [place.category, ...categories]
      : categories;
  const complete = valid && offers.offers.every((offer) => Object.keys(validateOffer(offer)).length === 0);

  function close() {
    if (!pending) onClose();
  }

  async function save() {
    if (pending) return;
    setTried(true);
    touchAll();
    if (!complete || !form.placement) return;
    if (place) {
      if (await onUpdate(place, placeChanges(form, place, offers.offers, photos.photos))) toast.success(f("saved"));
      return;
    }
    if (!form.logo) return;
    const saved = await onCreate({
      projectId: Number(form.project),
      categoryId: Number(form.categoryId),
      nameEn: form.nameEn,
      nameAr: form.nameAr,
      placement: form.placement,
      phoneNumber: form.callNumber,
      description: form.description,
      mapLink: form.mapUrl,
      hours: form.hours,
      offers: offers.offers.flatMap(({ image, titleEn, titleAr, startDate, endDate }) =>
        image ? [{ image, titleEn, titleAr, startDate, endDate }] : [],
      ),
      photos: photos.photos.flatMap(({ file }) => file ?? []),
      published: form.active,
      logo: form.logo,
    });
    if (saved) toast.success(f("added"));
  }

  const errorText = (field: "categoryId" | "placement") =>
    errors[field] ? (
      <span id={`${id}-${field}`} className="mt-1 block text-[10px] text-red-600">
        {errors[field]}
      </span>
    ) : null;

  const text = (field: "nameEn" | "nameAr" | "description" | "callNumber" | "mapUrl") => ({
    value: form[field],
    onChange: (value: string) => update(field, value),
    onBlur: () => touch(field),
    error: errors[field] ?? null,
  });

  const mapUrl = form.mapUrl.trim();

  return (
    <DetailPanel
      title={place ? f("editTitle") : t("places.add")}
      onClose={close}
      closeLabel={t("form.close")}
      width={PLACE_PANEL_WIDTH}
    >
      <div className="flex flex-col gap-4 px-4 py-3 md:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <section aria-labelledby={`${id}-details`} className={sectionClass}>
            <h3 id={`${id}-details`} className="text-[13px] font-semibold text-gray-900">
              {f("details")}
            </h3>
            <ProjectField
              value={form.project}
              choices={projectChoices}
              saved={place && savedProject(place, t("allProjects"))}
              loading={projectsLoading}
              error={errors.project ?? null}
              onChange={chooseProject}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label={t("columns.nameEn")} required dir="ltr" {...text("nameEn")} />
              <TextField label={t("columns.nameAr")} required dir="rtl" {...text("nameAr")} />
            </div>
            <ImageField
              label={t("columns.logo")}
              maxMb={PLACE_LOGO_MAX_MB}
              file={form.logo}
              savedUrl={place?.logoUrl ?? null}
              error={errors.logo ?? null}
              onPick={pickLogo}
            />
            <FormField label={t("columns.category")} required>
              <SelectWrapper>
                <select
                  value={form.categoryId}
                  onChange={(e) => update("categoryId", e.target.value)}
                  onBlur={() => touch("categoryId")}
                  disabled={categoryChoices.length === 0}
                  title={categoryChoices.length === 0 && categoryOptions.data ? f("noCategories") : undefined}
                  aria-required="true"
                  aria-invalid={Boolean(errors.categoryId)}
                  aria-describedby={errors.categoryId ? `${id}-categoryId` : undefined}
                  className={`h-9 w-full appearance-none rounded-lg border bg-white ps-3 pe-10 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-60 ${
                    errors.categoryId ? "border-red-300" : "border-gray-200"
                  }`}
                >
                  <option value="">{categoryOptions.loading ? t("loading") : f("selectCategory")}</option>
                  {categoryChoices.map((category) => (
                    <option key={category.id} value={category.id}>
                      {nameIn(category, locale)}
                    </option>
                  ))}
                </select>
              </SelectWrapper>
              {errorText("categoryId")}
            </FormField>
            {categoryOptions.failure && (
              <ApiFailureNotice failure={categoryOptions.failure} onRetry={categoryOptions.reload} />
            )}
            {categoryOptions.data?.length === 0 && <p className="text-[11px] text-amber-700">{f("noCategories")}</p>}
            <fieldset aria-describedby={errors.placement ? `${id}-placement` : undefined}>
              <legend className="mb-1.5 block text-[11px] font-medium text-gray-700">
                {f("showUnder")}
                <span className="text-red-500"> *</span>
              </legend>
              <div className="flex flex-wrap gap-4">
                {(["internal", "external"] as const).map((placement) => (
                  <label key={placement} className="flex items-center gap-2 text-[12px] text-gray-700">
                    <input
                      type="radio"
                      name={`${id}-placement`}
                      value={placement}
                      checked={form.placement === placement}
                      onChange={() => {
                        update("placement", placement);
                        touch("placement");
                      }}
                      className="h-4 w-4 accent-blue-600"
                    />
                    {t(`placements.${placement}`)}
                  </label>
                ))}
              </div>
              {errorText("placement")}
            </fieldset>
            <TextField label={f("description")} multiline {...text("description")} />
            <LabelledSwitch checked={form.active} onChange={(active) => update("active", active)} label={t("statuses.active")} />
          </section>

          <section aria-labelledby={`${id}-contact`} className={sectionClass}>
            <h3 id={`${id}-contact`} className="text-[13px] font-semibold text-gray-900">
              {f("contact")}
            </h3>
            <TextField label={t("columns.callNumber")} type="tel" dir="ltr" placeholder="19914" {...text("callNumber")} />
            <TextField label={f("mapLink")} required type="url" dir="ltr" placeholder="https://..." {...text("mapUrl")} />
            {isMapLink(mapUrl) ? (
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={`${openMapClass} hover:bg-blue-50`}>
                {f("openMap")}
              </a>
            ) : (
              <button type="button" disabled className={`${openMapClass} disabled:cursor-not-allowed disabled:opacity-50`}>
                {f("openMap")}
              </button>
            )}
          </section>

          <section aria-labelledby={`${id}-hours`} className={sectionClass}>
            <h3 id={`${id}-hours`} className="text-[13px] font-semibold text-gray-900">
              {f("hours.title")}
            </h3>
            <OpeningHoursFields hours={form.hours} onChange={(hours) => update("hours", hours)} checkAll={tried} />
          </section>

          <section aria-labelledby={`${id}-media`} className={sectionClass}>
            <h3 id={`${id}-media`} className="text-[13px] font-semibold text-gray-900">
              {f("media.title")}
            </h3>
            <PlaceOffersField {...offers} checkAll={tried} />
            <PlacePhotosField photos={photos.photos} refused={photos.refused} onAdd={photos.add} onRemove={photos.remove} />
          </section>
        </div>

        <PlacePreview form={form} logoUrl={logoUrl} offers={offers.offers} />
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 bg-white px-4 py-3">
        {failure && <ApiFailureNotice failure={failure} onRetry={save} className="w-full" />}
        <p id={`${id}-status`} role="status" className="me-auto text-[11px] text-amber-700">
          {tried && !complete ? f("checkFields") : null}
        </p>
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
          aria-describedby={`${id}-status`}
          className="rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-semibold text-white hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? t("form.saving") : t("form.save")}
        </button>
      </div>
    </DetailPanel>
  );
}
