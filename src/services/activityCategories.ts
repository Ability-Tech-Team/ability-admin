import { z } from "zod";
import { apiDelete, apiGet, apiPost, apiPut } from "@/src/lib/apiClient";
import { ALL_PROJECTS_ID } from "@/src/lib/projectQuery";
import { PLACEMENT_VALUES, type ActivityPlacement } from "./activityPlaces";

/**
 * Activity categories (`/admin/content/activity-categories`, ability-crm-api
 * `apps/community-admin/src/content`): the groups of places in the mobile app's Internal and
 * External tabs. Lists read the top bar's project together with the "All projects" categories;
 * changes name the category's own project (1 for an "All projects" one, the Super Admin's only).
 */

export class ActivityCategoriesAnswerError extends Error {
  constructor(route: string) {
    super(`The ${route} answer doesn't have the expected shape`);
    this.name = "ActivityCategoriesAnswerError";
  }
}

export type ActivityCategory = {
  id: number;
  /** Its own project, which changes must name; 1 is "All projects". */
  projectId: number;
  /** In the page's language; null when the API has none. */
  projectName: string | null;
  nameEn: string;
  nameAr: string;
  /** A short-lived signed link, or null. */
  imageUrl: string | null;
  /** Its places in the projects read. */
  placesCount: number;
  /** False hides it from the mobile app (`is_published` 0). */
  active: boolean;
};

export type ActivityCategoriesPage = { categories: ActivityCategory[]; totalCount: number; totalPages: number };

/** `formatActivityCategory` in the backend's `content.service.ts`. */
const categorySchema = z.object({
  id: z.number().int(),
  project: z.object({ id: z.number().int(), name: z.string().nullable() }),
  en_name: z.string(),
  ar_name: z.string(),
  image: z.object({ file_path: z.string().nullable() }).nullable(),
  places_count: z.number().int().nonnegative(),
  is_published: z.union([z.literal(0), z.literal(1)]),
});

const listSchema = z.object({
  total_count: z.number().int().nonnegative(),
  total_pages: z.number().int().nonnegative(),
  activity_categories: z.array(categorySchema),
});

function toCategoryFields(row: z.infer<typeof categorySchema>): ActivityCategory {
  return {
    id: row.id,
    projectId: row.project.id,
    projectName: row.project.name,
    nameEn: row.en_name,
    nameAr: row.ar_name,
    imageUrl: row.image?.file_path || null,
    placesCount: row.places_count,
    active: row.is_published === 1,
  };
}

/** One category (`GET .../:id`, which also lists its places; they aren't needed here). */
export function toActivityCategory(result: unknown): ActivityCategory {
  const parsed = categorySchema.safeParse(result);
  if (!parsed.success) throw new ActivityCategoriesAnswerError("activity category");
  return toCategoryFields(parsed.data);
}

export function toActivityCategoriesPage(result: unknown): ActivityCategoriesPage {
  const parsed = listSchema.safeParse(result);
  if (!parsed.success) throw new ActivityCategoriesAnswerError("activity categories");
  return {
    totalCount: parsed.data.total_count,
    totalPages: parsed.data.total_pages,
    categories: parsed.data.activity_categories.map(toCategoryFields),
  };
}

export type ActivityCategoriesFilter = {
  /** `readProjectId`: the top bar's project, or 1 for every project. */
  projectId: number;
  search: string;
  /** The whole name, not part of it; only sent with a search. */
  exact: boolean;
  /** Undefined lists both. */
  published?: boolean;
  /** Only the categories with places in that tab. */
  placement?: ActivityPlacement;
  page: number;
  limit: number;
};

/** In the display order (`sort_order`), as the mobile app lists them. */
export function activityCategoriesQuery({ projectId, search, exact, published, placement, page, limit }: ActivityCategoriesFilter) {
  const term = search.trim();
  return {
    project_id: projectId,
    search: term || undefined,
    is_exact: term && exact ? 1 : undefined,
    is_published: published === undefined ? undefined : published ? 1 : 0,
    placement: placement && PLACEMENT_VALUES[placement],
    page,
    limit,
  };
}

export async function fetchActivityCategories(
  apiBaseUrl: string,
  filter: ActivityCategoriesFilter,
  locale: string,
): Promise<ActivityCategoriesPage> {
  const result = await apiGet(apiBaseUrl, "/content/activity-categories", activityCategoriesQuery(filter), { locale });
  return toActivityCategoriesPage(result);
}

/** Pages this large bring every category of a project in one request (the order route takes 500 ids). */
export const CATEGORIES_PAGE_LIMIT = 500;

/** Every category the project reads (its own and the "All projects" ones), in the display order. */
export async function fetchAllActivityCategories(
  apiBaseUrl: string,
  { projectId, placement }: { projectId: number; placement?: ActivityPlacement },
  locale: string,
): Promise<ActivityCategory[]> {
  const load = (page: number) =>
    fetchActivityCategories(
      apiBaseUrl,
      { projectId, search: "", exact: false, placement, page, limit: CATEGORIES_PAGE_LIMIT },
      locale,
    );
  const first = await load(1);
  const others = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => load(index + 2)));
  return [first, ...others].flatMap(({ categories }) => categories);
}

/** One category, with a fresh image link; a record's read names every project (1). */
export async function fetchActivityCategory(apiBaseUrl: string, id: number, locale: string): Promise<ActivityCategory> {
  const result = await apiGet(apiBaseUrl, `/content/activity-categories/${id}`, { project_id: ALL_PROJECTS_ID }, { locale });
  return toActivityCategory(result);
}

/** What the category form saves. */
export type ActivityCategoryInput = {
  /** The project it is added to; 1 is "All projects". */
  projectId: number;
  nameEn: string;
  nameAr: string;
  published: boolean;
  image: File;
};

export function buildCreateActivityCategoryForm(input: ActivityCategoryInput): FormData {
  const form = new FormData();
  form.append("project_id", String(input.projectId));
  form.append("en_name", input.nameEn.trim());
  form.append("ar_name", input.nameAr.trim());
  form.append("is_published", input.published ? "1" : "0");
  form.append("image", input.image);
  return form;
}

/** Throws an `ApiError` (src/lib/apiClient.ts) when the API refuses or can't be reached. */
export async function createActivityCategory(
  apiBaseUrl: string,
  input: ActivityCategoryInput,
  locale: string,
): Promise<void> {
  await apiPost(apiBaseUrl, "/content/activity-categories", buildCreateActivityCategoryForm(input), { locale });
}

/** What changes; the rest stays as it was, the image too. */
export type ActivityCategoryChanges = Partial<Omit<ActivityCategoryInput, "projectId">>;

/** `projectId` is the category's own project, which the API finds it in; it stays there. */
export function buildUpdateActivityCategoryForm(projectId: number, changes: ActivityCategoryChanges): FormData {
  const form = new FormData();
  form.append("project_id", String(projectId));
  if (changes.nameEn !== undefined) form.append("en_name", changes.nameEn.trim());
  if (changes.nameAr !== undefined) form.append("ar_name", changes.nameAr.trim());
  if (changes.published !== undefined) form.append("is_published", changes.published ? "1" : "0");
  if (changes.image) form.append("image", changes.image);
  return form;
}

export async function updateActivityCategory(
  apiBaseUrl: string,
  id: number,
  projectId: number,
  changes: ActivityCategoryChanges,
  locale: string,
): Promise<void> {
  await apiPut(apiBaseUrl, `/content/activity-categories/${id}`, buildUpdateActivityCategoryForm(projectId, changes), {
    locale,
  });
}

/** `projectId` is the category's own project. The API refuses one that still has places. */
export async function deleteActivityCategory(
  apiBaseUrl: string,
  id: number,
  projectId: number,
  locale: string,
): Promise<void> {
  await apiDelete(apiBaseUrl, `/content/activity-categories/${id}`, { project_id: projectId }, { locale });
}

/**
 * Saves the order of the categories a list shows, top first (`PUT .../order`). They take the
 * places they already hold among the project's categories, so a tab's order leaves the others'
 * where they are. `projectId` is the top bar's project.
 */
export async function orderActivityCategories(
  apiBaseUrl: string,
  projectId: number,
  ids: readonly number[],
  locale: string,
): Promise<void> {
  await apiPut(apiBaseUrl, "/content/activity-categories/order", { project_id: projectId, ids: [...ids] }, { locale });
}
