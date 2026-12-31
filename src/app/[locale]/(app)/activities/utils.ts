import { ALL_PROJECTS_ID } from "@/src/lib/projectQuery";
import type { ActivityPlaceChanges, OfferTexts } from "@/src/services/activityPlaces";
import type {
  ActivityCategory,
  ActivityOffer,
  ActivityPlace,
  ActivityPlaceDetails,
  CategoryFilter,
  CategoryFormErrors,
  CategoryFormValues,
  OfferErrors,
  PlaceFilter,
  PlaceFormErrors,
  PlaceFormValues,
  Placement,
  PlaceOffer,
  PlacePhoto,
  ProjectChoice,
  RefusedPhoto,
} from "./types";
import { checkDay, emptyWeek } from "./openingHours";

/**
 * The API's limits (ability-crm-api `apps/community-admin/src/content`: `content-image.ts` and the
 * activity DTOs): names and titles up to 100 characters, a description up to 2,000, a map link up
 * to 2,048, JPG, PNG or WebP images up to 5 MB, 10 offers and 20 photos. A place's logo keeps the
 * design's 2 MB.
 */
export const NAME_MAX = 100;
export const CATEGORY_IMAGE_MAX_MB = 5;
export const PLACE_LOGO_MAX_MB = 2;
export const PHOTO_MAX_MB = 5;
export const PHOTOS_MAX = 20;
export const OFFERS_MAX = 10;
export const OFFER_IMAGE_MAX_MB = 5;
export const DESCRIPTION_MAX = 2000;
export const MAP_LINK_MAX = 2048;
export const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const;

type Named = { nameEn: string; nameAr: string };

/** The name in the page's language, else the other one. */
export function nameIn({ nameEn, nameAr }: Named, locale: string): string {
  return locale === "ar" ? nameAr || nameEn : nameEn || nameAr;
}

/** Either name, and the status. */
function matches(item: Named & { active: boolean }, { search, exact, statuses }: CategoryFilter): boolean {
  if (statuses.size > 0 && !statuses.has(item.active ? "active" : "hidden")) return false;
  const query = search.trim().toLocaleLowerCase();
  if (!query) return true;
  return [item.nameEn, item.nameAr].some((name) => {
    const text = name.trim().toLocaleLowerCase();
    return exact ? text === query : text.includes(query);
  });
}

/** The places that match every filter, in their own order. */
export function filterPlaces(places: readonly ActivityPlace[], filter: PlaceFilter): ActivityPlace[] {
  const { categoryIds, placements } = filter;
  return places.filter(
    (place) =>
      matches(place, filter) &&
      (categoryIds.size === 0 || categoryIds.has(String(place.category.id))) &&
      (placements.size === 0 || (place.placement !== null && placements.has(place.placement))),
  );
}

/** The places' categories, once each, in the places' order: the Places tab's category filter. */
export function placeCategories(places: readonly ActivityPlace[]): ActivityPlace["category"][] {
  const seen = new Map<number, ActivityPlace["category"]>();
  for (const { category } of places) if (!seen.has(category.id)) seen.set(category.id, category);
  return [...seen.values()];
}

/**
 * The projects a new category or place can be added to: for the Super Admin, "All projects"
 * (shown in every project's app) and each active project; for anyone else, their own project,
 * which the API saves to whatever is sent.
 */
export function projectChoices(
  projects: readonly ProjectChoice[] | null,
  ownProject: ProjectChoice | null,
  allProjectsLabel: string,
): ProjectChoice[] {
  if (ownProject) return [ownProject];
  return [{ id: ALL_PROJECTS_ID, name: allProjectsLabel }, ...(projects ?? []).filter(({ id }) => id !== ALL_PROJECTS_ID)];
}

/** A new item's project until one is picked: the only choice, else the top bar's project, else "All projects". */
export function defaultProject(choices: readonly ProjectChoice[], scopeProjectId: number | null): string {
  if (choices.length === 1) return String(choices[0].id);
  return String(choices.find(({ id }) => id === scopeProjectId)?.id ?? ALL_PROJECTS_ID);
}

/** A saved category's or place's project, as the form shows it. */
export function savedProject(
  { projectId, projectName }: { projectId: number; projectName: string | null },
  allProjectsLabel: string,
): ProjectChoice {
  return { id: projectId, name: projectId === ALL_PROJECTS_ID ? allProjectsLabel : (projectName ?? String(projectId)) };
}

/** The categories a place of `projectId` can be in: its project's and the "All projects" ones. */
export function categoriesFor(categories: readonly ActivityCategory[], projectId: number): ActivityCategory[] {
  return categories.filter((category) => category.projectId === projectId || category.projectId === ALL_PROJECTS_ID);
}

export function emptyCategoryForm(): CategoryFormValues {
  return { project: "", nameEn: "", nameAr: "", active: true, image: null };
}

export function categoryToForm(category: ActivityCategory): CategoryFormValues {
  return {
    project: String(category.projectId),
    nameEn: category.nameEn,
    nameAr: category.nameAr,
    active: category.active,
    image: null,
  };
}

/** Why the image can't be used, by its extension and size. */
export function checkImage(file: Pick<File, "name" | "size">, maxMb: number): "imageType" | "imageTooLarge" | null {
  const dot = file.name.lastIndexOf(".");
  const extension = dot === -1 ? "" : file.name.slice(dot).toLowerCase();
  if (!(IMAGE_EXTENSIONS as readonly string[]).includes(extension)) return "imageType";
  return file.size > maxMb * 1024 * 1024 ? "imageTooLarge" : null;
}

/**
 * Which picked photos can be added to the `count` already there. Unusable files don't take up a
 * place; once there is no room left, the rest are refused.
 */
export function sortPickedPhotos(files: readonly File[], count: number): { accepted: File[]; refused: RefusedPhoto[] } {
  const accepted: File[] = [];
  const refused: RefusedPhoto[] = [];
  for (const file of files) {
    const reason = checkImage(file, PHOTO_MAX_MB) ?? (count + accepted.length >= PHOTOS_MAX ? "tooMany" : null);
    if (reason) refused.push({ name: file.name, reason });
    else accepted.push(file);
  }
  return { accepted, refused };
}

/** What both forms check: the project, the two names, and an image unless one is saved. */
function commonErrors(values: Named & { project: string }, image: File | null, savedUrl: string | null | undefined, maxMb: number) {
  const nameError = (value: string): "required" | "tooLong" | null => {
    const name = value.trim();
    return !name ? "required" : name.length > NAME_MAX ? "tooLong" : null;
  };
  return {
    project: values.project ? null : ("required" as const),
    nameEn: nameError(values.nameEn),
    nameAr: nameError(values.nameAr),
    image: image ? checkImage(image, maxMb) : savedUrl ? null : ("required" as const),
  };
}

/** `category` is the one being edited, or null for a new one, which needs an image. */
export function validateCategoryForm(values: CategoryFormValues, category: ActivityCategory | null): CategoryFormErrors {
  const { project, nameEn, nameAr, image } = commonErrors(values, values.image, category?.imageUrl, CATEGORY_IMAGE_MAX_MB);
  return { ...(project && { project }), ...(nameEn && { nameEn }), ...(nameAr && { nameAr }), ...(image && { image }) };
}

export function emptyPlaceForm(): PlaceFormValues {
  return {
    project: "",
    nameEn: "",
    nameAr: "",
    logo: null,
    categoryId: "",
    placement: "",
    description: "",
    active: true,
    callNumber: "",
    mapUrl: "",
    hours: emptyWeek(),
  };
}

export function placeToForm(place: ActivityPlaceDetails): PlaceFormValues {
  return {
    project: String(place.projectId),
    nameEn: place.nameEn,
    nameAr: place.nameAr,
    logo: null,
    categoryId: String(place.category.id),
    placement: place.placement ?? "",
    description: place.description ?? "",
    active: place.active,
    callNumber: place.callNumber ?? "",
    mapUrl: place.mapUrl,
    hours: place.hours ?? emptyWeek(),
  };
}

/** Whether the mobile app's tab shows the place. */
export function isShownIn({ active, placement }: Pick<PlaceFormValues, "active" | "placement">, tab: Placement): boolean {
  return active && placement === tab;
}

/** A short number (19914) or a full one, with an optional +; the API drops spaces and dashes. */
export function isCallNumber(text: string): boolean {
  return /^\+?\d{3,15}$/.test(text.trim().replace(/[\s-]/g, ""));
}

/** A full http(s) link; anything else, such as `javascript:`, must never become a link. */
export function isMapLink(text: string): boolean {
  try {
    const url = new URL(text.trim());
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/** `place` is the one being edited, or null for a new one, which needs a logo. */
export function validatePlaceForm(values: PlaceFormValues, place: ActivityPlace | null): PlaceFormErrors {
  const { project, nameEn, nameAr, image } = commonErrors(values, values.logo, place?.logoUrl, PLACE_LOGO_MAX_MB);
  const errors: PlaceFormErrors = {
    ...(project && { project }),
    ...(nameEn && { nameEn }),
    ...(nameAr && { nameAr }),
    ...(image && { logo: image }),
  };
  if (!values.categoryId) errors.categoryId = "required";
  if (!values.placement) errors.placement = "placement";
  if (values.description.trim().length > DESCRIPTION_MAX) errors.description = "tooLong";
  if (values.callNumber.trim() && !isCallNumber(values.callNumber)) errors.callNumber = "callNumber";
  const link = values.mapUrl.trim();
  if (!link) errors.mapUrl = "required";
  else if (link.length > MAP_LINK_MAX) errors.mapUrl = "tooLong";
  else if (!isMapLink(link)) errors.mapUrl = "mapUrl";
  if (values.hours.some((day) => checkDay(day) !== null)) errors.hours = "hours";
  return errors;
}

const offerTexts = ({ titleEn, titleAr, startDate, endDate }: OfferTexts): OfferTexts => ({
  titleEn: titleEn.trim(),
  titleAr: titleAr.trim(),
  startDate,
  endDate,
});

function sameTexts(offer: PlaceOffer, saved: ActivityOffer): boolean {
  const now = offerTexts(offer);
  return (
    now.titleEn === (saved.titleEn ?? "") &&
    now.titleAr === (saved.titleAr ?? "") &&
    now.startDate === (saved.startDate ?? "") &&
    now.endDate === (saved.endDate ?? "")
  );
}

/**
 * What an edited place saves. A changed category and a new logo only; an optional text is sent
 * empty only to clear a saved one; the week is always sent (none clears it). Of the offers and
 * photos: the saved offers whose texts changed, the new ones, and the saved ones removed.
 */
export function placeChanges(
  values: PlaceFormValues,
  place: ActivityPlaceDetails,
  offers: readonly PlaceOffer[],
  photos: readonly PlacePhoto[],
): ActivityPlaceChanges {
  const { categoryId, callNumber, description } = values;
  const savedOffers = new Map(place.offers.map((offer) => [offer.id, offer]));
  const editedOffers = offers.flatMap((offer) => {
    const saved = offer.savedId === null ? undefined : savedOffers.get(offer.savedId);
    return saved && !sameTexts(offer, saved) ? [{ id: saved.id, ...offerTexts(offer) }] : [];
  });
  const newOffers = offers.flatMap((offer) =>
    offer.savedId === null && offer.image ? [{ image: offer.image, ...offerTexts(offer) }] : [],
  );
  const newPhotos = photos.flatMap(({ savedId, file }) => (savedId === null && file ? [file] : []));
  const keptOffers = new Set(offers.map(({ savedId }) => savedId));
  const keptPhotos = new Set(photos.map(({ savedId }) => savedId));
  const deletedMediaIds = [
    ...place.offers.filter(({ id }) => !keptOffers.has(id)).map(({ id }) => id),
    ...place.photos.filter(({ id }) => !keptPhotos.has(id)).map(({ id }) => id),
  ];
  return {
    ...(Number(categoryId) !== place.category.id && { categoryId: Number(categoryId) }),
    nameEn: values.nameEn,
    nameAr: values.nameAr,
    ...(values.placement && { placement: values.placement }),
    ...((callNumber.trim() || place.callNumber) && { phoneNumber: callNumber }),
    ...((description.trim() || place.description) && { description }),
    mapLink: values.mapUrl,
    published: values.active,
    hours: values.hours,
    ...(values.logo && { logo: values.logo }),
    ...(editedOffers.length > 0 && { editedOffers }),
    ...(newOffers.length > 0 && { newOffers }),
    ...(newPhotos.length > 0 && { newPhotos }),
    ...(deletedMediaIds.length > 0 && { deletedMediaIds }),
  };
}

export function emptyOffer(key: string): PlaceOffer {
  return {
    key,
    savedId: null,
    image: null,
    savedUrl: null,
    previewUrl: null,
    titleEn: "",
    titleAr: "",
    startDate: "",
    endDate: "",
  };
}

export function offerToForm(offer: ActivityOffer): PlaceOffer {
  return {
    ...emptyOffer(`saved-${offer.id}`),
    savedId: offer.id,
    savedUrl: offer.imageUrl,
    titleEn: offer.titleEn ?? "",
    titleAr: offer.titleAr ?? "",
    startDate: offer.startDate ?? "",
    endDate: offer.endDate ?? "",
  };
}

/** A new offer needs its image; an offer may start and end on the same day. */
export function validateOffer(offer: PlaceOffer): OfferErrors {
  const errors: OfferErrors = {};
  const image =
    offer.savedId !== null ? null : offer.image ? checkImage(offer.image, OFFER_IMAGE_MAX_MB) : ("required" as const);
  if (image) errors.image = image;
  if (offer.titleEn.trim().length > NAME_MAX) errors.titleEn = "tooLong";
  if (offer.titleAr.trim().length > NAME_MAX) errors.titleAr = "tooLong";
  // `YYYY-MM-DD` texts compare as dates.
  if (offer.startDate && offer.endDate && offer.endDate < offer.startDate) errors.endDate = "endDate";
  return errors;
}

/** One ticked status, for the API; none or both list every category. */
export function publishedFilter(statuses: ReadonlySet<string>): boolean | undefined {
  return statuses.size === 1 ? statuses.has("active") : undefined;
}
