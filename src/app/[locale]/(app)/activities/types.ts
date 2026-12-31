import type { ActivityCategory } from "@/src/services/activityCategories";
import type {
  ActivityDayHours as DayHours,
  ActivityPlaceDetails,
  ListedActivityOffer as ActivityOffer,
  ListedActivityPlace as ActivityPlace,
} from "@/src/services/activityPlaces";

/** A category of places in the mobile app's Internal and External tabs. */
export type { ActivityCategory };

/** The mobile app's tabs a place shows in, in the screen's order. */
export const PLACEMENTS = ["external", "internal"] as const;
export type Placement = (typeof PLACEMENTS)[number];

/** One day's opening hours, as `HH:mm` in Egypt time or "" (see `openingHours.ts`). */
export type { DayHours };

export type { ActivityOffer, ActivityPlace, ActivityPlaceDetails };

export type ActivitiesTab = "categories" | "places" | "displayOrder";

export type CategoryFilter = {
  search: string;
  /** Matches the whole name instead of a part of it. */
  exact: boolean;
  /** The ticked `active` / `hidden` values. */
  statuses: ReadonlySet<string>;
};

export type PlaceFilter = CategoryFilter & {
  /** The ticked categories' ids. */
  categoryIds: ReadonlySet<string>;
  /** The ticked placements; a place in any of them matches. */
  placements: ReadonlySet<string>;
};

/** A project to add a category or place to; `id` 1 is "All projects". */
export type ProjectChoice = { id: number; name: string };

export type CategoryFormValues = {
  /** The project id a new category is added to, or "" until one is chosen. */
  project: string;
  nameEn: string;
  nameAr: string;
  active: boolean;
  /** A newly picked image; null keeps the saved one when editing. */
  image: File | null;
};

/** What the category form saves; no image keeps the saved one. */
export type CategorySave = { projectId: number; nameEn: string; nameAr: string; published: boolean; image: File | null };

export type CategoryFormError = "required" | "tooLong" | "imageType" | "imageTooLarge";

export type CategoryFormErrors = Partial<Record<keyof CategoryFormValues, CategoryFormError>>;

export type CategoryModalState = { mode: "create" } | { mode: "edit"; categoryId: number } | null;

export type PlaceFormValues = {
  /** The project id a new place is added to, or "" until one is chosen. */
  project: string;
  nameEn: string;
  nameAr: string;
  /** A newly picked logo; null keeps the saved one when editing. */
  logo: File | null;
  /** A category id, or "" until one is chosen. */
  categoryId: string;
  /** "Show under": the one tab of the mobile app it shows in. */
  placement: Placement | "";
  description: string;
  active: boolean;
  callNumber: string;
  mapUrl: string;
  hours: DayHours[];
};

export type PlaceFormError = CategoryFormError | "placement" | "callNumber" | "mapUrl" | "hours";

export type PlaceFormErrors = Partial<Record<keyof PlaceFormValues, PlaceFormError>>;

export type PlaceModalState = { mode: "create" } | { mode: "edit"; placeId: number } | null;

/** A photo in the place form: a saved one (its media id), or a newly picked file. */
export type PlacePhoto = { key: string; url: string; savedId: number | null; file: File | null };

/** A picked file that wasn't added. */
export type RefusedPhoto = { name: string; reason: "imageType" | "imageTooLarge" | "tooMany" };

/** An offer in the place form. */
export type PlaceOffer = {
  key: string;
  /** A saved offer's media id; its image can't be replaced, only its texts and dates. */
  savedId: number | null;
  /** A new offer's picked image. */
  image: File | null;
  savedUrl: string | null;
  /** The picked image's link, when it is usable. */
  previewUrl: string | null;
  titleEn: string;
  titleAr: string;
  /** `YYYY-MM-DD` or "". */
  startDate: string;
  endDate: string;
};

export type OfferErrors = {
  image?: "required" | "imageType" | "imageTooLarge";
  titleEn?: "tooLong";
  titleAr?: "tooLong";
  endDate?: "endDate";
};
