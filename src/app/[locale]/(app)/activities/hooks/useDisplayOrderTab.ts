"use client";

import { useState } from "react";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery, type ApiQueryContext } from "@/src/hooks/useApiQuery";
import { fetchAllActivityCategories, orderActivityCategories } from "@/src/services/activityCategories";
import { fetchAllActivityPlaces, orderActivityPlaces } from "@/src/services/activityPlaces";
import {
  arranged,
  cancelEdits,
  changedLists,
  markSaved,
  withMove,
  type ArrangedList,
  type OrderEdits,
} from "../displayOrder";
import type { Placement } from "../types";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The top bar's project; null (every project) has no one order to arrange. */
  projectId: number | null;
};

/**
 * The Display Order tab: the app tab being arranged, its categories (those with places in it),
 * the category whose places are listed, and what has been moved, for both app tabs, until it is
 * saved (`PUT /content/activity-categories/order`, `PUT /content/activity-places/order`).
 */
export function useDisplayOrderTab({ apiBaseUrl, portalBaseUrl, projectId }: Options) {
  const [tab, setTab] = useState<Placement>("internal");
  const [chosenCategoryId, chooseCategory] = useState<number | null>(null);
  const [edits, setEdits] = useState<OrderEdits>({});
  const enabled = projectId !== null;

  const categoryLoad = (placement: Placement) => ({
    apiBaseUrl,
    portalBaseUrl,
    key: `activity-order-categories|${projectId ?? ""}|${placement}`,
    enabled,
    load: ({ apiBaseUrl: base, locale }: ApiQueryContext) =>
      fetchAllActivityCategories(base, { projectId: projectId as number, placement }, locale),
  });
  const internal = useApiQuery(categoryLoad("internal"));
  const external = useApiQuery(categoryLoad("external"));
  const lists = { internal, external };

  const loadedCategories = lists[tab].data;
  const categoriesList: ArrangedList = { kind: "categories", tab };
  const categories = loadedCategories && arranged(loadedCategories, edits, categoriesList);
  // The first category to start with; it stays chosen when the order changes.
  const categoryId = (categories?.find(({ id }) => id === chosenCategoryId) ?? categories?.[0])?.id ?? null;

  const placesQuery = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `activity-order-places|${projectId ?? ""}|${tab}|${categoryId ?? ""}`,
    enabled: enabled && categoryId !== null,
    load: async ({ apiBaseUrl: base, locale }) => ({
      tab,
      categoryId,
      places: await fetchAllActivityPlaces(
        base,
        { projectId: projectId as number, categoryId: categoryId as number, placement: tab },
        locale,
      ),
    }),
  });
  // Only this tab's and category's places, never the ones loaded before.
  const loadedPlaces =
    placesQuery.data && placesQuery.data.tab === tab && placesQuery.data.categoryId === categoryId
      ? placesQuery.data.places
      : null;
  const placesList: ArrangedList | null = categoryId === null ? null : { kind: "places", tab, categoryId };
  const places = loadedPlaces && placesList ? arranged(loadedPlaces, edits, placesList) : categoryId === null && categories ? [] : null;

  const save = useApiMutation({ apiBaseUrl, portalBaseUrl });
  const changed = changedLists(edits);

  /** Saves every arranged list, categories first. Resolves true once all are saved. */
  async function submit() {
    if (projectId === null || changed.length === 0) return false;
    const toSave = [...changed].sort((a, b) => (a.list.kind === b.list.kind ? 0 : a.list.kind === "categories" ? -1 : 1));
    const done = await save.run(async ({ apiBaseUrl: base, locale }) => {
      for (const { list, ids } of toSave) {
        if (list.kind === "categories") await orderActivityCategories(base, projectId, ids, locale);
        else await orderActivityPlaces(base, projectId, list.categoryId, ids, locale);
      }
      return true;
    });
    if (!done) return false;
    setEdits((current) => markSaved(current, toSave));
    // A tab's categories hold places among all of them, so both tabs may have moved.
    internal.reload();
    external.reload();
    placesQuery.reload();
    return true;
  }

  return {
    tab,
    setTab,
    categories,
    categoriesLoading: lists[tab].loading,
    categoriesFailure: lists[tab].failure,
    reloadCategories: lists[tab].reload,
    categoryId,
    chooseCategory,
    places,
    placesLoading: placesQuery.loading,
    placesFailure: placesQuery.failure,
    reloadPlaces: placesQuery.reload,
    moveCategory: (from: number, to: number) => {
      if (loadedCategories) setEdits(withMove(edits, categoriesList, loadedCategories, from, to));
    },
    movePlace: (from: number, to: number) => {
      if (loadedPlaces && placesList) setEdits(withMove(edits, placesList, loadedPlaces, from, to));
    },
    changed: changed.length > 0,
    /** Back to the saved order, in both app tabs. */
    cancel: () => {
      save.reset();
      setEdits(cancelEdits(edits));
    },
    submit,
    savePending: save.pending,
    saveFailure: save.failure,
    /** What the mobile app lists under one of its tabs: the shown categories, as arranged. */
    previewCategories: (previewTab: Placement) => {
      const loaded = lists[previewTab].data;
      return loaded ? arranged(loaded, edits, { kind: "categories", tab: previewTab }).filter(({ active }) => active) : [];
    },
  };
}
