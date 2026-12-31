"use client";

import { useCallback, useMemo, useState } from "react";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import {
  createActivityPlace,
  deleteActivityPlace,
  fetchActivityPlace,
  fetchAllActivityPlaces,
  updateActivityPlace,
  type ActivityPlaceChanges,
  type ActivityPlaceInput,
} from "@/src/services/activityPlaces";
import { useContentDelete } from "../../events-content/hooks/useContentDelete";
import type { ActivityPlace, PlaceModalState } from "../types";
import { filterPlaces, placeCategories } from "../utils";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The list's `project_id` (`readProjectId`). */
  projectId: number;
  /** After a save, for the tabs' counts. */
  onSaved: () => void;
};

/**
 * The Places tab: every place the project reads, in their display order, and the place form. The
 * search and filters work on all of them here, as the categories and placements can be ticked
 * together and the API filters by one of each. Changes name each place's own project.
 */
export function usePlacesTab({ apiBaseUrl, portalBaseUrl, projectId, onSaved }: Options) {
  const [search, setSearch] = useState("");
  const [exact, setExact] = useState(false);
  const [categoryIds, setCategoryIds] = useState<ReadonlySet<string>>(new Set());
  const [placements, setPlacements] = useState<ReadonlySet<string>>(new Set());
  const [statuses, setStatuses] = useState<ReadonlySet<string>>(new Set());
  const [modal, setModal] = useState<PlaceModalState>(null);
  const [opened, setOpened] = useState(0);

  const list = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `activity-places|${projectId}`,
    load: ({ apiBaseUrl: base, locale }) => fetchAllActivityPlaces(base, { projectId }, locale),
  });
  const { data: all, reload } = list;

  const places = useMemo(
    () => all && filterPlaces(all, { search, exact, categoryIds, placements, statuses }),
    [all, search, exact, categoryIds, placements, statuses],
  );
  const categories = useMemo(() => (all ? placeCategories(all) : []), [all]);

  const { pending, failure, run, reset } = useApiMutation({ apiBaseUrl, portalBaseUrl });

  const openCreate = useCallback(() => {
    reset();
    setModal({ mode: "create" });
  }, [reset]);
  const openEdit = useCallback(
    (placeId: number) => {
      reset();
      setOpened((previous) => previous + 1);
      setModal({ mode: "edit", placeId });
    },
    [reset],
  );

  /** Saves from the form, then closes it. Resolves true once saved. */
  const submit = useCallback(
    async (save: (base: string, locale: string) => Promise<void>) => {
      const saved = await run(async ({ apiBaseUrl: base, locale }) => {
        await save(base, locale);
        return true;
      });
      if (saved) {
        setModal(null);
        reload();
        onSaved();
      }
      return Boolean(saved);
    },
    [run, reload, onSaved],
  );
  const submitCreate = (input: ActivityPlaceInput) => submit((base, locale) => createActivityPlace(base, input, locale));
  const submitUpdate = (place: ActivityPlace, changes: ActivityPlaceChanges) =>
    submit((base, locale) => updateActivityPlace(base, place.id, place.projectId, changes, locale));

  // Hide and Show, from the table.
  const status = useApiMutation({ apiBaseUrl, portalBaseUrl });

  /** Hides a shown place, or shows a hidden one. Resolves true once saved. */
  async function toggleActive(place: ActivityPlace) {
    const saved = await status.run(async ({ apiBaseUrl: base, locale }) => {
      await updateActivityPlace(base, place.id, place.projectId, { published: !place.active }, locale);
      return true;
    });
    if (saved) reload();
    return Boolean(saved);
  }

  const closeModal = useCallback(() => setModal(null), []);

  // Loaded again each time the form opens: the image links are short-lived.
  const editingId = modal?.mode === "edit" ? modal.placeId : null;
  const detail = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `activity-place|${editingId ?? ""}|${opened}`,
    enabled: editingId !== null,
    load: ({ apiBaseUrl: base, locale }) => fetchActivityPlace(base, editingId as number, locale),
  });

  const deletion = useContentDelete({
    apiBaseUrl,
    portalBaseUrl,
    remove: deleteActivityPlace,
    onDeleted: () => {
      reload();
      onSaved();
    },
  });

  return {
    list,
    places,
    /** The places' categories, for the filter. */
    categories,
    filtered: places?.length !== all?.length,
    setSearch,
    setExact,
    setCategoryIds,
    setPlacements,
    setStatuses,
    modal,
    /** The place being edited; null until it has loaded, as an earlier one may still be there. */
    editing: detail.loading || detail.failure || detail.data?.id !== editingId ? null : detail.data,
    editingFailure: detail.failure,
    retryEditing: detail.reload,
    openCreate,
    openEdit,
    closeModal,
    submitCreate,
    submitUpdate,
    toggleActive,
    togglePending: status.pending,
    toggleFailure: status.failure,
    savePending: pending,
    saveFailure: failure,
    deletion,
  };
}
