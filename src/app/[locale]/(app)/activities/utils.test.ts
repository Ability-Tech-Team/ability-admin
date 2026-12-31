import { describe, expect, it } from "vitest";
import { emptyWeek } from "./openingHours";
import type {
  ActivityCategory,
  ActivityOffer,
  ActivityPlace,
  ActivityPlaceDetails,
  CategoryFormValues,
  PlaceFormValues,
  PlacePhoto,
} from "./types";
import {
  CATEGORY_IMAGE_MAX_MB,
  DESCRIPTION_MAX,
  MAP_LINK_MAX,
  NAME_MAX,
  PHOTOS_MAX,
  PHOTO_MAX_MB,
  PLACE_LOGO_MAX_MB,
  categoriesFor,
  categoryToForm,
  checkImage,
  defaultProject,
  emptyCategoryForm,
  emptyOffer,
  emptyPlaceForm,
  filterPlaces,
  isCallNumber,
  isMapLink,
  isShownIn,
  nameIn,
  offerToForm,
  placeCategories,
  placeChanges,
  placeToForm,
  projectChoices,
  publishedFilter,
  savedProject,
  sortPickedPhotos,
  validateCategoryForm,
  validateOffer,
  validatePlaceForm,
} from "./utils";

const restaurant: ActivityCategory = {
  id: 1,
  projectId: 2,
  projectName: "Marassi",
  nameEn: "Restaurant",
  nameAr: "مطاعم",
  imageUrl: "https://media.example.com/1.jpg",
  placesCount: 6,
  active: true,
};
const spa: ActivityCategory = { ...restaurant, id: 2, nameEn: "SPA", nameAr: "سبا", active: false };

describe("publishedFilter", () => {
  it("asks for one status; none or both list everything", () => {
    expect(publishedFilter(new Set(["active"]))).toBe(true);
    expect(publishedFilter(new Set(["hidden"]))).toBe(false);
    expect(publishedFilter(new Set())).toBeUndefined();
    expect(publishedFilter(new Set(["active", "hidden"]))).toBeUndefined();
  });
});

const cookDoor: ActivityPlace = {
  id: 1,
  projectId: 2,
  projectName: "Marassi",
  nameEn: "Cook Door",
  nameAr: "كوك دور",
  logoUrl: null,
  category: { id: 1, nameEn: "Restaurant", nameAr: "مطاعم" },
  placement: "external",
  callNumber: "19914",
  description: null,
  mapUrl: "https://maps.app.goo.gl/abc",
  active: true,
};
const cookDoorDetails: ActivityPlaceDetails = { ...cookDoor, hours: null, offers: [], photos: [] };

describe("filterPlaces", () => {
  const breadfast: ActivityPlace = { ...cookDoor, id: 2, nameEn: "Breadfast", nameAr: "بريدفاست", placement: "internal", active: false };
  const pool: ActivityPlace = {
    ...cookDoor,
    id: 3,
    nameEn: "Pool",
    nameAr: "حمام السباحة",
    category: { id: 2, nameEn: "SPA", nameAr: "سبا" },
    placement: "internal",
  };
  const unplaced: ActivityPlace = { ...cookDoor, id: 4, nameEn: "Kiosk", nameAr: "كشك", placement: null };

  const placeIds = (filter: Partial<Parameters<typeof filterPlaces>[1]>) =>
    filterPlaces([cookDoor, breadfast, pool, unplaced], {
      search: "",
      exact: false,
      statuses: new Set(),
      categoryIds: new Set(),
      placements: new Set(),
      ...filter,
    }).map(({ id }) => id);

  it("lists everything, in order, without a filter", () => {
    expect(placeIds({})).toEqual([1, 2, 3, 4]);
  });

  it("searches both names, in part or exactly", () => {
    expect(placeIds({ search: "cook" })).toEqual([1]);
    expect(placeIds({ search: "cook", exact: true })).toEqual([]);
    expect(placeIds({ search: "بريدفاست", exact: true })).toEqual([2]);
  });

  it("filters by any of the ticked categories", () => {
    expect(placeIds({ categoryIds: new Set(["2"]) })).toEqual([3]);
    expect(placeIds({ categoryIds: new Set(["1", "2"]) })).toEqual([1, 2, 3, 4]);
    expect(placeIds({ categoryIds: new Set(["9"]) })).toEqual([]);
  });

  it("filters by the ticked tabs; a placement this app doesn't know only shows without the filter", () => {
    expect(placeIds({ placements: new Set(["external"]) })).toEqual([1]);
    expect(placeIds({ placements: new Set(["internal"]) })).toEqual([2, 3]);
    expect(placeIds({ placements: new Set(["external", "internal"]) })).toEqual([1, 2, 3]);
  });

  it("applies every filter together", () => {
    const filter = { categoryIds: new Set(["1"]), placements: new Set(["internal"]) };
    expect(placeIds({ ...filter, statuses: new Set(["hidden"]) })).toEqual([2]);
    expect(placeIds({ ...filter, statuses: new Set(["active"]) })).toEqual([]);
  });

  it("offers the places' categories once each, for the filter", () => {
    expect(placeCategories([cookDoor, breadfast, pool]).map(({ id }) => id)).toEqual([1, 2]);
  });
});

describe("nameIn", () => {
  it("uses the page's language, else the other name", () => {
    expect(nameIn(restaurant, "en")).toBe("Restaurant");
    expect(nameIn(restaurant, "ar")).toBe("مطاعم");
    expect(nameIn({ nameEn: "SPA", nameAr: "" }, "ar")).toBe("SPA");
    expect(nameIn({ nameEn: "", nameAr: "سبا" }, "en")).toBe("سبا");
  });
});

describe("projects", () => {
  const projects = [
    { id: 4, name: "Marassi" },
    { id: 7, name: "Mivida" },
  ];

  it("offers the Super Admin \"All projects\" and each project, and anyone else their own", () => {
    expect(projectChoices(projects, null, "All projects")).toEqual([{ id: 1, name: "All projects" }, ...projects]);
    expect(projectChoices(null, null, "All projects")).toEqual([{ id: 1, name: "All projects" }]);
    expect(projectChoices(projects, { id: 7, name: "Mivida" }, "All projects")).toEqual([{ id: 7, name: "Mivida" }]);
  });

  it("starts with the only choice, else the top bar's project, else \"All projects\"", () => {
    const choices = projectChoices(projects, null, "All projects");
    expect(defaultProject(choices, 7)).toBe("7");
    expect(defaultProject(choices, null)).toBe("1");
    expect(defaultProject(choices, 99)).toBe("1");
    expect(defaultProject([{ id: 7, name: "Mivida" }], null)).toBe("7");
  });

  it("names a saved item's project, \"All projects\" for 1", () => {
    expect(savedProject(restaurant, "All projects")).toEqual({ id: 2, name: "Marassi" });
    expect(savedProject({ projectId: 1, projectName: "All Projects" }, "كل المشاريع")).toEqual({ id: 1, name: "كل المشاريع" });
  });

  it("gives a place the categories of its project and the \"All projects\" ones", () => {
    const everywhere = { ...restaurant, id: 3, projectId: 1 };
    const elsewhere = { ...restaurant, id: 4, projectId: 9 };
    expect(categoriesFor([restaurant, everywhere, elsewhere], 2).map(({ id }) => id)).toEqual([1, 3]);
    expect(categoriesFor([restaurant, everywhere, elsewhere], 1).map(({ id }) => id)).toEqual([3]);
  });
});

describe("categoryToForm", () => {
  it("fills in the saved project, names and status, with no new image", () => {
    expect(categoryToForm(spa)).toEqual({ project: "2", nameEn: "SPA", nameAr: "سبا", active: false, image: null });
    expect(categoryToForm(restaurant).active).toBe(true);
  });
});

describe("checkImage", () => {
  const max = CATEGORY_IMAGE_MAX_MB * 1024 * 1024;

  it("takes JPG, PNG and WebP in any case, up to the size limit", () => {
    expect(checkImage({ name: "photo.JPG", size: max }, CATEGORY_IMAGE_MAX_MB)).toBeNull();
    expect(checkImage({ name: "photo.jpeg", size: 1 }, CATEGORY_IMAGE_MAX_MB)).toBeNull();
    expect(checkImage({ name: "photo.webp", size: 1 }, CATEGORY_IMAGE_MAX_MB)).toBeNull();
  });

  it("refuses other types, names without an extension, and large files", () => {
    expect(checkImage({ name: "photo.gif", size: 1 }, CATEGORY_IMAGE_MAX_MB)).toBe("imageType");
    expect(checkImage({ name: "photo", size: 1 }, CATEGORY_IMAGE_MAX_MB)).toBe("imageType");
    expect(checkImage({ name: "photo.png", size: max + 1 }, CATEGORY_IMAGE_MAX_MB)).toBe("imageTooLarge");
  });
});

describe("validateCategoryForm", () => {
  const valid: CategoryFormValues = {
    project: "2",
    nameEn: "Restaurant",
    nameAr: "مطاعم",
    active: true,
    image: new File(["x"], "photo.png"),
  };

  it("accepts a complete new category", () => {
    expect(validateCategoryForm(valid, null)).toEqual({});
  });

  it("requires a project, both names and an image for a new category", () => {
    const required = { project: "required", nameEn: "required", nameAr: "required", image: "required" };
    expect(validateCategoryForm(emptyCategoryForm(), null)).toEqual(required);
    expect(validateCategoryForm({ ...valid, nameEn: "  " }, null)).toEqual({ nameEn: "required" });
  });

  it("limits the names to the API's 100 characters", () => {
    expect(NAME_MAX).toBe(100);
    expect(validateCategoryForm({ ...valid, nameAr: "س".repeat(NAME_MAX) }, null)).toEqual({});
    expect(validateCategoryForm({ ...valid, nameAr: "س".repeat(NAME_MAX + 1) }, null)).toEqual({ nameAr: "tooLong" });
  });

  it("keeps the saved image when editing, and requires one when none is saved", () => {
    expect(validateCategoryForm(categoryToForm(restaurant), restaurant)).toEqual({});
    const withoutImage = { ...restaurant, imageUrl: null };
    expect(validateCategoryForm(categoryToForm(withoutImage), withoutImage)).toEqual({ image: "required" });
  });

  it("checks a replacement image", () => {
    const values = { ...categoryToForm(restaurant), image: new File(["x"], "photo.pdf") };
    expect(validateCategoryForm(values, restaurant)).toEqual({ image: "imageType" });
  });
});

describe("placeToForm", () => {
  it("fills in what is saved, with empty text for what isn't", () => {
    expect(placeToForm({ ...cookDoorDetails, callNumber: null })).toEqual({
      project: "2",
      nameEn: "Cook Door",
      nameAr: "كوك دور",
      logo: null,
      categoryId: "1",
      placement: "external",
      description: "",
      active: true,
      callNumber: "",
      mapUrl: "https://maps.app.goo.gl/abc",
      hours: emptyWeek(),
    });
  });
});

describe("isShownIn", () => {
  it("needs the place to be active and under that tab", () => {
    expect(isShownIn({ active: true, placement: "external" }, "external")).toBe(true);
    expect(isShownIn({ active: true, placement: "external" }, "internal")).toBe(false);
    expect(isShownIn({ active: false, placement: "external" }, "external")).toBe(false);
    expect(isShownIn({ active: true, placement: "" }, "external")).toBe(false);
  });
});

describe("isCallNumber", () => {
  it("takes short and full numbers, with spaces and dashes, which the API drops", () => {
    for (const number of ["19914", " 010 1234 5678 ", "+20 10-1234-5678"]) expect(isCallNumber(number)).toBe(true);
  });

  it("refuses letters, brackets the API keeps, too few or too many digits, and a misplaced +", () => {
    for (const number of ["", "12", "19914a", "+20 (10) 1234", "1".repeat(16), "20+10123"]) {
      expect(isCallNumber(number)).toBe(false);
    }
  });
});

describe("isMapLink", () => {
  it("takes only full http(s) links", () => {
    expect(isMapLink(" https://maps.app.goo.gl/abc ")).toBe(true);
    for (const link of ["", "https://", "maps.google.com", "javascript:alert(1)", "https://localhost"]) {
      expect(isMapLink(link)).toBe(false);
    }
  });
});

describe("placeChanges", () => {
  const savedOffer: ActivityOffer = {
    id: 41,
    imageUrl: "https://media.example.com/41.png",
    titleEn: "20% off",
    titleAr: null,
    startDate: "2026-12-01",
    endDate: null,
  };
  const otherOffer: ActivityOffer = { ...savedOffer, id: 42, titleEn: "Kids eat free" };
  const saved: ActivityPlaceDetails = {
    ...cookDoorDetails,
    callNumber: "19914",
    description: "Burgers",
    offers: [savedOffer, otherOffer],
    photos: [
      { id: 50, url: "https://media.example.com/50.png" },
      { id: 51, url: "https://media.example.com/51.png" },
    ],
  };
  const savedPhotos: PlacePhoto[] = saved.photos.map(({ id, url }) => ({ key: `saved-${id}`, url, savedId: id, file: null }));
  const unchanged = (values: PlaceFormValues = placeToForm(saved)) =>
    placeChanges(values, saved, saved.offers.map(offerToForm), savedPhotos);

  it("leaves out an unchanged category, no new logo, and the offers and photos left as they were", () => {
    const changes = unchanged();
    expect(changes).toMatchObject({ nameEn: saved.nameEn, phoneNumber: "19914", description: "Burgers", published: true });
    for (const key of ["categoryId", "logo", "editedOffers", "newOffers", "newPhotos", "deletedMediaIds"]) {
      expect(changes).not.toHaveProperty(key);
    }
  });

  it("always sends the week, so emptying it clears the saved hours", () => {
    expect(unchanged().hours).toEqual(emptyWeek());
  });

  it("sends a new category and logo", () => {
    const logo = new File(["x"], "logo.png");
    expect(unchanged({ ...placeToForm(saved), categoryId: "2", logo })).toMatchObject({ categoryId: 2, logo });
  });

  it("sends an empty text only to clear a saved one", () => {
    const cleared = { ...placeToForm(saved), callNumber: "", description: " " };
    expect(unchanged(cleared)).toMatchObject({ phoneNumber: "", description: " " });
    const without = placeChanges(cleared, { ...saved, callNumber: null, description: null }, [], savedPhotos);
    expect(without).not.toHaveProperty("phoneNumber");
    expect(without).not.toHaveProperty("description");
  });

  it("edits a saved offer's texts by id, adds new offers and photos, and removes what was taken out", () => {
    const image = new File(["o"], "offer.png");
    const photo = new File(["p"], "photo.png");
    const offers = [
      { ...offerToForm(savedOffer), titleEn: " 30% off ", endDate: "2027-01-31" },
      { ...emptyOffer("new-1"), image, titleAr: "جديد" },
    ];
    const photos: PlacePhoto[] = [savedPhotos[1], { key: "blob:1", url: "blob:1", savedId: null, file: photo }];
    expect(placeChanges(placeToForm(saved), saved, offers, photos)).toMatchObject({
      editedOffers: [{ id: 41, titleEn: "30% off", titleAr: "", startDate: "2026-12-01", endDate: "2027-01-31" }],
      newOffers: [{ image, titleEn: "", titleAr: "جديد", startDate: "", endDate: "" }],
      newPhotos: [photo],
      deletedMediaIds: [42, 50],
    });
  });
});

describe("validatePlaceForm", () => {
  const valid: PlaceFormValues = { ...placeToForm(cookDoorDetails), logo: new File(["x"], "logo.png") };

  it("accepts a complete new place; the description and call number are optional", () => {
    expect(validatePlaceForm(valid, null)).toEqual({});
    expect(validatePlaceForm({ ...valid, callNumber: " ", description: "" }, null)).toEqual({});
  });

  it("requires the fields the design and the API need", () => {
    expect(validatePlaceForm(emptyPlaceForm(), null)).toEqual({
      project: "required",
      nameEn: "required",
      nameAr: "required",
      logo: "required",
      categoryId: "required",
      placement: "placement",
      mapUrl: "required",
    });
  });

  it("keeps the saved logo when editing", () => {
    expect(validatePlaceForm({ ...valid, logo: null }, { ...cookDoor, logoUrl: "https://media.example.com/1.png" })).toEqual({});
    expect(validatePlaceForm({ ...valid, logo: null }, cookDoor)).toEqual({ logo: "required" });
  });

  it("limits the logo to its own size, smaller than a category's image", () => {
    const logo = new File([new Uint8Array(PLACE_LOGO_MAX_MB * 1024 * 1024 + 1)], "logo.png");
    expect(validatePlaceForm({ ...valid, logo }, null)).toEqual({ logo: "imageTooLarge" });
    expect(checkImage(logo, CATEGORY_IMAGE_MAX_MB)).toBeNull();
  });

  it("refuses a day with only one time, unless it is closed", () => {
    const hours = emptyWeek();
    hours[3] = { opens: "10:00", closes: "", closed: false };
    expect(validatePlaceForm({ ...valid, hours }, null)).toEqual({ hours: "hours" });
    hours[3] = { ...hours[3], closed: true };
    expect(validatePlaceForm({ ...valid, hours }, null)).toEqual({});
  });

  it("checks the call number, the map link and the API's lengths", () => {
    expect(validatePlaceForm({ ...valid, callNumber: "call us", mapUrl: "maps" }, null)).toEqual({
      callNumber: "callNumber",
      mapUrl: "mapUrl",
    });
    expect(DESCRIPTION_MAX).toBe(2000);
    const mapUrl = `https://maps.example.com/${"a".repeat(MAP_LINK_MAX)}`;
    expect(validatePlaceForm({ ...valid, description: "a".repeat(DESCRIPTION_MAX + 1), mapUrl }, null)).toEqual({
      description: "tooLong",
      mapUrl: "tooLong",
    });
  });
});

describe("sortPickedPhotos", () => {
  const photo = (name: string) => new File(["x"], name);

  it("takes several at once, and says why it refuses the others", () => {
    const large = new File([new Uint8Array(PHOTO_MAX_MB * 1024 * 1024 + 1)], "large.png");
    const { accepted, refused } = sortPickedPhotos([photo("a.jpg"), photo("b.gif"), large, photo("c.webp")], 0);
    expect(accepted.map(({ name }) => name)).toEqual(["a.jpg", "c.webp"]);
    expect(refused).toEqual([
      { name: "b.gif", reason: "imageType" },
      { name: "large.png", reason: "imageTooLarge" },
    ]);
  });

  it("stops at the limit, counting the photos already there but not the unusable files", () => {
    const { accepted, refused } = sortPickedPhotos([photo("a.gif"), photo("b.png"), photo("c.png")], PHOTOS_MAX - 1);
    expect(accepted.map(({ name }) => name)).toEqual(["b.png"]);
    expect(refused).toEqual([
      { name: "a.gif", reason: "imageType" },
      { name: "c.png", reason: "tooMany" },
    ]);
  });
});

describe("offers", () => {
  const saved: ActivityOffer = {
    id: 8,
    imageUrl: "https://media.example.com/8.png",
    titleEn: "20% off",
    titleAr: null,
    startDate: "2026-12-01",
    endDate: null,
  };

  it("fills in a saved offer, with empty text for what isn't set", () => {
    expect(offerToForm(saved)).toEqual({
      key: "saved-8",
      savedId: 8,
      image: null,
      savedUrl: saved.imageUrl,
      previewUrl: null,
      titleEn: "20% off",
      titleAr: "",
      startDate: "2026-12-01",
      endDate: "",
    });
  });

  it("needs an image only when new; a saved one keeps its own", () => {
    const offer = emptyOffer("new-1");
    expect(validateOffer(offer)).toEqual({ image: "required" });
    expect(validateOffer({ ...offer, image: new File(["x"], "offer.jpg") })).toEqual({});
    expect(validateOffer({ ...offer, image: new File(["x"], "offer.pdf") })).toEqual({ image: "imageType" });
    expect(validateOffer(offerToForm(saved))).toEqual({});
  });

  it("can't end before it starts, but can on the same day or with one date only", () => {
    const dates = (startDate: string, endDate: string) => validateOffer({ ...offerToForm(saved), startDate, endDate });
    expect(dates("2027-01-02", "2026-12-31")).toEqual({ endDate: "endDate" });
    expect(dates("2026-12-31", "2026-12-31")).toEqual({});
    expect(dates("", "2026-12-31")).toEqual({});
  });

  it("limits the titles' length", () => {
    expect(validateOffer({ ...offerToForm(saved), titleAr: "س".repeat(NAME_MAX + 1) })).toEqual({ titleAr: "tooLong" });
  });
});
