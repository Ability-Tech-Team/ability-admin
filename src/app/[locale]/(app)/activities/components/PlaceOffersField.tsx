"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { usePlaceOffers } from "../hooks/usePlaceOffers";
import type { OfferErrors, PlaceOffer } from "../types";
import { OFFERS_MAX, OFFER_IMAGE_MAX_MB, nameIn, validateOffer } from "../utils";
import CountedRow from "./CountedRow";
import ImageField from "./ImageField";
import SortableList from "./SortableList";
import TextField from "./TextField";

type Props = ReturnType<typeof usePlaceOffers> & {
  /** Checks every field, once the user has tried to save. */
  checkAll: boolean;
};

/**
 * The place's offers, up to `OFFERS_MAX`, in the order the mobile app shows them. A saved place's
 * offers keep their order and image; new ones go after them.
 */
export default function PlaceOffersField({ offers, add, remove, move, update, pickImage, checkAll }: Props) {
  const t = useTranslations("Activities.placeForm.media");
  const locale = useLocale();
  const full = offers.length >= OFFERS_MAX;

  return (
    <div className="flex flex-col gap-2">
      <CountedRow
        label={t("offers")}
        count={offers.length}
        max={OFFERS_MAX}
        action={t("addOffer")}
        onAction={add}
        disabled={full}
        title={full ? t("offersFull", { max: OFFERS_MAX }) : undefined}
      />
      {move === null && offers.some(({ savedId }) => savedId !== null) && (
        <p className="text-[11px] text-gray-500">{t("savedOffersHint")}</p>
      )}
      {offers.length > 0 && (
        <SortableList
          label={t("offers")}
          items={offers.map((offer, index) => ({
            key: offer.key,
            name:
              nameIn({ nameEn: offer.titleEn.trim(), nameAr: offer.titleAr.trim() }, locale) ||
              t("offer", { number: index + 1 }),
          }))}
          onMove={move}
          dragBy="handle"
        >
          {(index) => (
            <OfferFields
              offer={offers[index]}
              number={index + 1}
              checkAll={checkAll}
              onChange={(change) => update(offers[index].key, change)}
              onPickImage={(file) => pickImage(offers[index], file)}
              onRemove={() => remove(offers[index])}
            />
          )}
        </SortableList>
      )}
    </div>
  );
}

type OfferFieldsProps = {
  offer: PlaceOffer;
  number: number;
  checkAll: boolean;
  onChange: (change: Partial<PlaceOffer>) => void;
  onPickImage: (file: File) => void;
  onRemove: () => void;
};

function OfferFields({ offer, number, checkAll, onChange, onPickImage, onRemove }: OfferFieldsProps) {
  const t = useTranslations("Activities.placeForm.media");
  const tErrors = useTranslations("Activities.errors");
  const [touched, setTouched] = useState<ReadonlySet<keyof OfferErrors>>(new Set());
  const errors = validateOffer(offer);

  function touch(field: keyof OfferErrors) {
    setTouched((previous) => new Set(previous).add(field));
  }

  function errorFor(field: keyof OfferErrors): string | null {
    const error = checkAll || touched.has(field) ? errors[field] : undefined;
    return error ? tErrors(error, { max: OFFER_IMAGE_MAX_MB }) : null;
  }

  return (
    <div className="mt-1 flex flex-col gap-3 pb-1">
      {offer.savedId !== null && offer.savedUrl ? (
        <div>
          <span className="mb-1 block text-[11px] font-medium text-gray-700">{t("offerImage")}</span>
          <Image
            src={offer.savedUrl}
            alt=""
            width={96}
            height={64}
            unoptimized
            className="h-16 w-24 rounded-lg border border-gray-200 bg-gray-100 object-cover"
          />
        </div>
      ) : (
        <ImageField
          label={t("offerImage")}
          maxMb={OFFER_IMAGE_MAX_MB}
          file={offer.image}
          savedUrl={null}
          error={errorFor("image")}
          onPick={(file) => {
            onPickImage(file);
            touch("image");
          }}
        />
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {(["titleEn", "titleAr"] as const).map((field) => (
          <TextField
            key={field}
            label={t(field)}
            dir={field === "titleAr" ? "rtl" : "ltr"}
            value={offer[field]}
            onChange={(value) => onChange({ [field]: value })}
            onBlur={() => touch(field)}
            error={errorFor(field)}
          />
        ))}
        <TextField
          label={t("startDate")}
          type="date"
          value={offer.startDate}
          onChange={(startDate) => onChange({ startDate })}
          onBlur={() => touch("endDate")}
          error={null}
        />
        <TextField
          label={t("endDate")}
          type="date"
          value={offer.endDate}
          onChange={(endDate) => onChange({ endDate })}
          onBlur={() => touch("endDate")}
          error={errorFor("endDate")}
        />
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t("removeOffer", { number })}
        className="self-start rounded-lg bg-red-600 px-3 py-2 text-[12px] font-semibold text-white hover:bg-red-700 transition-colors"
      >
        {t("remove")}
      </button>
    </div>
  );
}
