import { z } from "zod";
import { apiDelete, apiGet, apiPost, apiPut } from "@/src/lib/apiClient";
import { ALL_PROJECTS_ID } from "@/src/lib/projectQuery";

/**
 * Activity places (`/admin/content/activity-places`, ability-crm-api
 * `apps/community-admin/src/content`): the places of a category, each in the mobile app's
 * Internal or External tab. As for the categories, lists read the top bar's project with the
 * "All projects" places, and changes name the place's own project.
 */

export class ActivityPlacesAnswerError extends Error {
  constructor(route: string) {
    super(`The ${route} answer doesn't have the expected shape`);
    this.name = "ActivityPlacesAnswerError";
  }
}

/** The mobile app's tab a place shows in (`activityPlacementEnums`). */
export const PLACEMENT_VALUES = { external: "EXTERNAL", internal: "INTERNAL" } as const;

export type ActivityPlacement = keyof typeof PLACEMENT_VALUES;

/** One day's hours, as `HH:mm` in Egypt time or "". */
export type ActivityDayHours = { opens: string; closes: string; closed: boolean };

export type ListedActivityOffer = {
  id: number;
  imageUrl: string;
  titleEn: string | null;
  titleAr: string | null;
  /** `YYYY-MM-DD`; null when the offer has no start or end. */
  startDate: string | null;
  endDate: string | null;
};

/** A place as the list gives it. */
export type ListedActivityPlace = {
  id: number;
  /** Its own project, which changes must name; 1 is "All projects". */
  projectId: number;
  projectName: string | null;
  nameEn: string;
  nameAr: string;
  /** A short-lived signed link, or null. */
  logoUrl: string | null;
  category: { id: number; nameEn: string; nameAr: string };
  /** Null when the API gives a placement this app doesn't know. */
  placement: ActivityPlacement | null;
  callNumber: string | null;
  description: string | null;
  mapUrl: string;
  /** False hides it from the mobile app (`is_published` 0). */
  active: boolean;
};

/** One place (`GET .../:id`), with what only it gives. */
export type ActivityPlaceDetails = ListedActivityPlace & {
  /** Seven days from Sunday; null when it has no opening hours. */
  hours: ActivityDayHours[] | null;
  offers: ListedActivityOffer[];
  photos: { id: number; url: string }[];
};

export type ActivityPlacesPage = { places: ListedActivityPlace[]; totalCount: number; totalPages: number };

/** `formatActivityPlace` and `formatActivityPlaceDetails` in the backend's `content.service.ts`. */
const placeSchema = z.object({
  id: z.number().int(),
  project: z.object({ id: z.number().int(), name: z.string().nullable() }),
  category: z.object({ id: z.number().int(), en_name: z.string(), ar_name: z.string() }),
  en_name: z.string(),
  ar_name: z.string(),
  logo: z.object({ file_path: z.string().nullable() }).nullable(),
  placement: z.string(),
  phone_number: z.string().nullable(),
  description: z.string().nullable(),
  map_link: z.string(),
  is_published: z.union([z.literal(0), z.literal(1)]),
});

const daySchema = z.object({
  day_of_week: z.number().int().min(0).max(6),
  is_closed: z.boolean(),
  opens_at: z.string().nullable(),
  closes_at: z.string().nullable(),
});

const mediaSchema = z.object({
  id: z.number().int(),
  file_path: z.string(),
  en_title: z.string().nullable(),
  ar_title: z.string().nullable(),
});

const offerSchema = mediaSchema.extend({ start_date: z.string().nullable(), end_date: z.string().nullable() });

const detailsSchema = placeSchema.extend({
  opening_hours: z.array(daySchema),
  offers: z.array(offerSchema),
  photos: z.array(mediaSchema),
});

const listSchema = z.object({
  total_count: z.number().int().nonnegative(),
  total_pages: z.number().int().nonnegative(),
  activity_places: z.array(placeSchema),
});

function toPlacement(value: string): ActivityPlacement | null {
  return value === PLACEMENT_VALUES.external ? "external" : value === PLACEMENT_VALUES.internal ? "internal" : null;
}

/** `day_of_week` 0 is Sunday, as in the mobile API. An empty list is no opening hours. */
function toWeek(days: z.infer<typeof daySchema>[]): ActivityDayHours[] | null {
  if (days.length === 0) return null;
  return Array.from({ length: 7 }, (_, index) => {
    const day = days.find(({ day_of_week }) => day_of_week === index);
    return { opens: day?.opens_at ?? "", closes: day?.closes_at ?? "", closed: day?.is_closed ?? false };
  });
}

function toPlaceFields(row: z.infer<typeof placeSchema>): ListedActivityPlace {
  return {
    id: row.id,
    projectId: row.project.id,
    projectName: row.project.name,
    nameEn: row.en_name,
    nameAr: row.ar_name,
    logoUrl: row.logo?.file_path || null,
    category: { id: row.category.id, nameEn: row.category.en_name, nameAr: row.category.ar_name },
    placement: toPlacement(row.placement),
    callNumber: row.phone_number || null,
    description: row.description || null,
    mapUrl: row.map_link,
    active: row.is_published === 1,
  };
}

export function toActivityPlaceDetails(result: unknown): ActivityPlaceDetails {
  const parsed = detailsSchema.safeParse(result);
  if (!parsed.success) throw new ActivityPlacesAnswerError("activity place");
  const row = parsed.data;
  return {
    ...toPlaceFields(row),
    hours: toWeek(row.opening_hours),
    offers: row.offers.map((offer) => ({
      id: offer.id,
      imageUrl: offer.file_path,
      titleEn: offer.en_title,
      titleAr: offer.ar_title,
      startDate: offer.start_date,
      endDate: offer.end_date,
    })),
    photos: row.photos.map(({ id, file_path }) => ({ id, url: file_path })),
  };
}

export function toActivityPlacesPage(result: unknown): ActivityPlacesPage {
  const parsed = listSchema.safeParse(result);
  if (!parsed.success) throw new ActivityPlacesAnswerError("activity places");
  return {
    totalCount: parsed.data.total_count,
    totalPages: parsed.data.total_pages,
    places: parsed.data.activity_places.map(toPlaceFields),
  };
}

export type ActivityPlacesFilter = {
  /** `readProjectId`: the top bar's project, or 1 for every project. */
  projectId: number;
  categoryId?: number;
  placement?: ActivityPlacement;
  page: number;
  limit: number;
};

/** In the display order: by their category's order, then their own. */
export function activityPlacesQuery({ projectId, categoryId, placement, page, limit }: ActivityPlacesFilter) {
  return {
    project_id: projectId,
    category_id: categoryId,
    placement: placement && PLACEMENT_VALUES[placement],
    page,
    limit,
  };
}

export async function fetchActivityPlaces(
  apiBaseUrl: string,
  filter: ActivityPlacesFilter,
  locale: string,
): Promise<ActivityPlacesPage> {
  const result = await apiGet(apiBaseUrl, "/content/activity-places", activityPlacesQuery(filter), { locale });
  return toActivityPlacesPage(result);
}

/** Pages this large bring every place of most projects in one request. */
export const PLACES_PAGE_LIMIT = 500;

/** Every place the project reads, or a category's, or a tab's, in the display order. */
export async function fetchAllActivityPlaces(
  apiBaseUrl: string,
  filter: Omit<ActivityPlacesFilter, "page" | "limit">,
  locale: string,
): Promise<ListedActivityPlace[]> {
  const load = (page: number) => fetchActivityPlaces(apiBaseUrl, { ...filter, page, limit: PLACES_PAGE_LIMIT }, locale);
  const first = await load(1);
  const others = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => load(index + 2)));
  return [first, ...others].flatMap(({ places }) => places);
}

/** One place, with fresh image links; a record's read names every project (1). */
export async function fetchActivityPlace(apiBaseUrl: string, id: number, locale: string): Promise<ActivityPlaceDetails> {
  const result = await apiGet(apiBaseUrl, `/content/activity-places/${id}`, { project_id: ALL_PROJECTS_ID }, { locale });
  return toActivityPlaceDetails(result);
}

/** An offer's texts; empty ones are saved as nothing. Dates are `YYYY-MM-DD` or "". */
export type OfferTexts = { titleEn: string; titleAr: string; startDate: string; endDate: string };

export type NewOffer = OfferTexts & { image: File };

/** What a new place saves. */
export type ActivityPlaceInput = {
  /** The project it is added to; 1 is "All projects". */
  projectId: number;
  categoryId: number;
  nameEn: string;
  nameAr: string;
  placement: ActivityPlacement;
  /** Left out when empty. */
  phoneNumber: string;
  description: string;
  mapLink: string;
  /** Seven days from Sunday. */
  hours: ActivityDayHours[];
  /** In the order the mobile app shows them. */
  offers: NewOffer[];
  photos: File[];
  published: boolean;
  logo: File;
};

/**
 * The week the API takes: seven days from Sunday (0), a day without both times closed; or none
 * (`[]`) when no day has a time or is marked closed.
 */
export function openingHoursPayload(hours: readonly ActivityDayHours[]) {
  if (!hours.some(({ opens, closes, closed }) => closed || opens || closes)) return [];
  return hours.map(({ opens, closes, closed }, index) =>
    closed || !opens || !closes
      ? { day_of_week: index, is_closed: true }
      : { day_of_week: index, is_closed: false, opens_at: opens, closes_at: closes },
  );
}

function offerFields({ titleEn, titleAr, startDate, endDate }: OfferTexts) {
  return {
    en_title: titleEn.trim() || null,
    ar_title: titleAr.trim() || null,
    start_date: startDate || null,
    end_date: endDate || null,
  };
}

/**
 * The opening hours, offers and photos go as JSON text. Each offer or photo without an `id` takes
 * the next of the `offer_images` or `photo_images`, in order. The API also takes titles for
 * photos, which the design doesn't have.
 */
export function buildCreateActivityPlaceForm(input: ActivityPlaceInput): FormData {
  const form = new FormData();
  form.append("project_id", String(input.projectId));
  form.append("category_id", String(input.categoryId));
  form.append("en_name", input.nameEn.trim());
  form.append("ar_name", input.nameAr.trim());
  form.append("placement", PLACEMENT_VALUES[input.placement]);
  if (input.phoneNumber.trim()) form.append("phone_number", input.phoneNumber.trim());
  if (input.description.trim()) form.append("description", input.description.trim());
  form.append("map_link", input.mapLink.trim());
  form.append("is_published", input.published ? "1" : "0");
  const hours = openingHoursPayload(input.hours);
  if (hours.length > 0) form.append("opening_hours", JSON.stringify(hours));
  if (input.offers.length > 0) form.append("offers", JSON.stringify(input.offers.map(offerFields)));
  if (input.photos.length > 0) form.append("photos", JSON.stringify(input.photos.map(() => ({}))));
  form.append("logo", input.logo);
  for (const { image } of input.offers) form.append("offer_images", image);
  for (const photo of input.photos) form.append("photo_images", photo);
  return form;
}

/** Throws an `ApiError` (src/lib/apiClient.ts) when the API refuses or can't be reached. */
export async function createActivityPlace(apiBaseUrl: string, input: ActivityPlaceInput, locale: string): Promise<void> {
  await apiPost(apiBaseUrl, "/content/activity-places", buildCreateActivityPlaceForm(input), { locale });
}

/**
 * What changes; the rest stays as it was, the logo too. The API changes only the offers and
 * photos named: saved offers by their id, new ones after the saved ones, removed ones by id.
 */
export type ActivityPlaceChanges = Partial<Omit<ActivityPlaceInput, "projectId" | "offers" | "photos">> & {
  /** Saved offers whose texts or dates changed. */
  editedOffers?: (OfferTexts & { id: number })[];
  newOffers?: NewOffer[];
  newPhotos?: File[];
  /** Saved offers and photos to remove. */
  deletedMediaIds?: number[];
};

/** `projectId` is the place's own project. An empty phone number or description clears the saved one. */
export function buildUpdateActivityPlaceForm(projectId: number, changes: ActivityPlaceChanges): FormData {
  const form = new FormData();
  form.append("project_id", String(projectId));
  if (changes.categoryId !== undefined) form.append("category_id", String(changes.categoryId));
  if (changes.nameEn !== undefined) form.append("en_name", changes.nameEn.trim());
  if (changes.nameAr !== undefined) form.append("ar_name", changes.nameAr.trim());
  if (changes.placement !== undefined) form.append("placement", PLACEMENT_VALUES[changes.placement]);
  if (changes.phoneNumber !== undefined) form.append("phone_number", changes.phoneNumber.trim());
  if (changes.description !== undefined) form.append("description", changes.description.trim());
  if (changes.mapLink !== undefined) form.append("map_link", changes.mapLink.trim());
  if (changes.published !== undefined) form.append("is_published", changes.published ? "1" : "0");
  // `[]` clears the week.
  if (changes.hours !== undefined) form.append("opening_hours", JSON.stringify(openingHoursPayload(changes.hours)));
  const offers = [
    ...(changes.editedOffers ?? []).map(({ id, ...texts }) => ({ id, ...offerFields(texts) })),
    ...(changes.newOffers ?? []).map(offerFields),
  ];
  if (offers.length > 0) form.append("offers", JSON.stringify(offers));
  if (changes.newPhotos?.length) form.append("photos", JSON.stringify(changes.newPhotos.map(() => ({}))));
  if (changes.deletedMediaIds?.length) form.append("deleted_media_ids", JSON.stringify(changes.deletedMediaIds));
  if (changes.logo) form.append("logo", changes.logo);
  for (const { image } of changes.newOffers ?? []) form.append("offer_images", image);
  for (const photo of changes.newPhotos ?? []) form.append("photo_images", photo);
  return form;
}

export async function updateActivityPlace(
  apiBaseUrl: string,
  id: number,
  projectId: number,
  changes: ActivityPlaceChanges,
  locale: string,
): Promise<void> {
  await apiPut(apiBaseUrl, `/content/activity-places/${id}`, buildUpdateActivityPlaceForm(projectId, changes), { locale });
}

/** `projectId` is the place's own project. */
export async function deleteActivityPlace(
  apiBaseUrl: string,
  id: number,
  projectId: number,
  locale: string,
): Promise<void> {
  await apiDelete(apiBaseUrl, `/content/activity-places/${id}`, { project_id: projectId }, { locale });
}

/**
 * Saves the order of a category's places that a list shows, top first (`PUT .../order`); like
 * the categories, they take the places they already hold. `projectId` is the top bar's project.
 */
export async function orderActivityPlaces(
  apiBaseUrl: string,
  projectId: number,
  categoryId: number,
  ids: readonly number[],
  locale: string,
): Promise<void> {
  await apiPut(
    apiBaseUrl,
    "/content/activity-places/order",
    { project_id: projectId, category_id: categoryId, ids: [...ids] },
    { locale },
  );
}
