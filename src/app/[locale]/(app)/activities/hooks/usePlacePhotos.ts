"use client";

import { useState } from "react";
import type { ActivityPlaceDetails, PlacePhoto, RefusedPhoto } from "../types";
import { sortPickedPhotos } from "../utils";
import { useObjectUrls } from "./useObjectUrls";

/**
 * The place form's photos: the saved ones, and the picked ones shown from the browser's memory,
 * which go after them.
 */
export function usePlacePhotos(place: ActivityPlaceDetails | null) {
  const [photos, setPhotos] = useState<PlacePhoto[]>(
    () => place?.photos.map(({ id, url }) => ({ key: `saved-${id}`, url, savedId: id, file: null })) ?? [],
  );
  const [refused, setRefused] = useState<RefusedPhoto[]>([]);
  const { create, release } = useObjectUrls();

  function add(files: File[]) {
    const sorted = sortPickedPhotos(files, photos.length);
    const added = sorted.accepted.map((file) => {
      const url = create(file);
      return { key: url, url, savedId: null, file };
    });
    setPhotos([...photos, ...added]);
    setRefused(sorted.refused);
  }

  function remove(key: string) {
    setPhotos(photos.filter((photo) => photo.key !== key));
    setRefused([]);
    release(key);
  }

  return { photos, refused, add, remove };
}
