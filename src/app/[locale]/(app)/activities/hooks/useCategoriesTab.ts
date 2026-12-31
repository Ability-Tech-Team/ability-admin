"use client";

import { useCallback, useState } from "react";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { useDebouncedValue } from "@/src/hooks/useDebouncedValue";
import {
  createActivityCategory,
  deleteActivityCategory,
  fetchActivityCategories,
  fetchActivityCategory,
  updateActivityCategory,
} from "@/src/services/activityCategories";
import { pageAfterDelete, useContentDelete } from "../../events-content/hooks/useContentDelete";
import type { ActivityCategory, CategoryModalState, CategorySave } from "../types";
import { publishedFilter } from "../utils";

const PAGE_SIZE = 20;

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The list's `project_id` (`readProjectId`). */
  projectId: number;
  /** After a save, for what the other tabs show. */
  onSaved: () => void;
};

/**
 * The Categories tab: the project's categories (with the "All projects" ones), searched, filtered
 * and paged by the API in their display order, and the form. Changes name each category's own
 * project.
 */
export function useCategoriesTab({ apiBaseUrl, portalBaseUrl, projectId, onSaved }: Options) {
  const [search, setSearchValue] = useState("");
  const [exact, setExactValue] = useState(false);
  const [statuses, setStatusesValue] = useState<ReadonlySet<string>>(new Set());
  // Another project starts at its first page.
  const [paging, setPaging] = useState<{ projectId: number; page: number }>({ projectId, page: 1 });
  const page = paging.projectId === projectId ? paging.page : 1;
  const debouncedSearch = useDebouncedValue(search);
  const [modal, setModal] = useState<CategoryModalState>(null);
  const [opened, setOpened] = useState(0);

  const filter = { search: debouncedSearch, exact, published: publishedFilter(statuses), page, limit: PAGE_SIZE };
  const list = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: JSON.stringify({ projectId, ...filter }),
    load: ({ apiBaseUrl: base, locale }) => fetchActivityCategories(base, { projectId, ...filter }, locale),
  });
  const { reload } = list;

  const setPage = useCallback((next: number) => setPaging({ projectId, page: next }), [projectId]);
  const setSearch = useCallback(
    (value: string) => {
      setSearchValue(value);
      setPage(1);
    },
    [setPage],
  );
  const setExact = useCallback(
    (value: boolean) => {
      setExactValue(value);
      setPage(1);
    },
    [setPage],
  );
  const setStatuses = useCallback(
    (value: ReadonlySet<string>) => {
      setStatusesValue(value);
      setPage(1);
    },
    [setPage],
  );

  const { pending, failure, run, reset } = useApiMutation({ apiBaseUrl, portalBaseUrl });

  const openCreate = useCallback(() => {
    reset();
    setModal({ mode: "create" });
  }, [reset]);
  const openEdit = useCallback(
    (categoryId: number) => {
      reset();
      setOpened((previous) => previous + 1);
      setModal({ mode: "edit", categoryId });
    },
    [reset],
  );
  // Loaded again each time the form opens: the image links are short-lived.
  const editingId = modal?.mode === "edit" ? modal.categoryId : null;
  const detail = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `activity-category|${editingId ?? ""}|${opened}`,
    enabled: editingId !== null,
    load: ({ apiBaseUrl: base, locale }) => fetchActivityCategory(base, editingId as number, locale),
  });
  const closeModal = useCallback(() => setModal(null), []);

  /** The category being edited; null until it has loaded, as an earlier one may still be there. */
  const editing = detail.loading || detail.failure || detail.data?.id !== editingId ? null : detail.data;

  /** Adds a category, or saves the one being edited. Resolves true once saved. */
  async function submit({ projectId: target, nameEn, nameAr, published, image }: CategorySave) {
    const saved = await run(async ({ apiBaseUrl: base, locale }) => {
      if (editing) {
        const changes = { nameEn, nameAr, published, image: image ?? undefined };
        await updateActivityCategory(base, editing.id, editing.projectId, changes, locale);
      } else {
        if (!image) return false;
        await createActivityCategory(base, { projectId: target, nameEn, nameAr, published, image }, locale);
      }
      return true;
    });
    if (saved) {
      setModal(null);
      reload();
      onSaved();
    }
    return Boolean(saved);
  }

  // Hide and Show, from the table.
  const status = useApiMutation({ apiBaseUrl, portalBaseUrl });

  /** Hides a shown category, or shows a hidden one. Resolves true once saved. */
  async function toggleActive(category: ActivityCategory) {
    const saved = await status.run(async ({ apiBaseUrl: base, locale }) => {
      await updateActivityCategory(base, category.id, category.projectId, { published: !category.active }, locale);
      return true;
    });
    if (saved) {
      // With a status filter on, it leaves the list, and may have been the page's last row.
      if (filter.published !== undefined && page > 1 && list.data?.categories.length === 1) setPage(page - 1);
      reload();
    }
    return Boolean(saved);
  }

  const deletion = useContentDelete({
    apiBaseUrl,
    portalBaseUrl,
    remove: deleteActivityCategory,
    onDeleted: () => {
      setPage(pageAfterDelete(page, list.data?.categories.length ?? 0));
      reload();
      onSaved();
    },
  });

  return {
    list,
    filtered: debouncedSearch.trim() !== "" || filter.published !== undefined,
    page,
    setPage,
    setSearch,
    setExact,
    setStatuses,
    modal,
    editing,
    editingFailure: detail.failure,
    retryEditing: detail.reload,
    openCreate,
    openEdit,
    closeModal,
    submit,
    savePending: pending,
    saveFailure: failure,
    toggleActive,
    togglePending: status.pending,
    toggleFailure: status.failure,
    deletion,
  };
}
