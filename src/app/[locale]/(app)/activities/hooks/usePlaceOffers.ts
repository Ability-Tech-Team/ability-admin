"use client";

import { useRef, useState } from "react";
import { moveItem } from "../displayOrder";
import type { ActivityPlaceDetails, PlaceOffer } from "../types";
import { OFFERS_MAX, OFFER_IMAGE_MAX_MB, checkImage, emptyOffer, offerToForm } from "../utils";
import { useObjectUrls } from "./useObjectUrls";

/**
 * The place form's offers, in the order the mobile app shows them. A new place's can be
 * arranged; a saved place's keep their order (the API has no route to change it), and new ones
 * go after them.
 */
export function usePlaceOffers(place: ActivityPlaceDetails | null) {
  const [offers, setOffers] = useState<PlaceOffer[]>(() => place?.offers.map(offerToForm) ?? []);
  const nextKey = useRef(1);
  const { create, release } = useObjectUrls();

  function update(key: string, change: Partial<PlaceOffer>) {
    setOffers((previous) => previous.map((offer) => (offer.key === key ? { ...offer, ...change } : offer)));
  }

  return {
    offers,
    update,
    add: () => {
      if (offers.length >= OFFERS_MAX) return;
      setOffers([...offers, emptyOffer(`new-${nextKey.current++}`)]);
    },
    remove: (offer: PlaceOffer) => {
      setOffers(offers.filter(({ key }) => key !== offer.key));
      release(offer.previewUrl);
    },
    /** Null while editing a saved place. */
    move: place ? null : (from: number, to: number) => setOffers(moveItem(offers, from, to)),
    /**
     * A new offer's image. An unusable one is kept, so the form can say what is wrong with it,
     * but isn't shown.
     */
    pickImage: (offer: PlaceOffer, image: File) => {
      if (offer.savedId !== null) return;
      release(offer.previewUrl);
      update(offer.key, { image, previewUrl: checkImage(image, OFFER_IMAGE_MAX_MB) ? null : create(image) });
    },
  };
}
