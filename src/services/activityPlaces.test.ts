import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ActivityPlacesAnswerError,
  buildCreateActivityPlaceForm,
  buildUpdateActivityPlaceForm,
  createActivityPlace,
  deleteActivityPlace,
  fetchActivityPlace,
  fetchAllActivityPlaces,
  openingHoursPayload,
  orderActivityPlaces,
  toActivityPlaceDetails,
  toActivityPlacesPage,
  updateActivityPlace,
  type ActivityPlaceInput,
} from "./activityPlaces";

const logo = new File(["x"], "logo.jpeg", { type: "image/jpeg" });
const offerImage = new File(["o"], "offer.png");
const photoA = new File(["a"], "a.png");
const photoB = new File(["b"], "b.webp");
const week = Array.from({ length: 7 }, (_, day) =>
  day === 5 ? { opens: "12:00", closes: "02:00", closed: true } : { opens: "12:00", closes: "02:00", closed: false },
);
const input: ActivityPlaceInput = {
  projectId: 2,
  categoryId: 3,
  nameEn: " Buffalo Burger ",
  nameAr: "بافلو برجر",
  placement: "external",
  phoneNumber: "19914",
  description: "Burgers by the beach",
  mapLink: " https://maps.google.com/?q=Buffalo+Burger ",
  hours: week,
  offers: [
    { image: offerImage, titleEn: "Two for one", titleAr: "اثنين بسعر واحد", startDate: "2027-01-01", endDate: "2027-01-31" },
  ],
  photos: [photoA, photoB],
  published: true,
  logo,
};

const JSON_FIELDS = ["opening_hours", "offers", "photos", "deleted_media_ids"];
const sentFields = (form: FormData) =>
  [...form.entries()].map(([key, value]) => [key, JSON_FIELDS.includes(key) ? JSON.parse(String(value)) : value]);

function stubFetch(body: unknown) {
  const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body)));
  vi.stubGlobal("fetch", fetchImpl);
  return fetchImpl;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("openingHoursPayload", () => {
  it("sends the seven days from Sunday (0), a closed day without times", () => {
    expect(openingHoursPayload(week)).toEqual(
      week.map((_, day) =>
        day === 5
          ? { day_of_week: 5, is_closed: true }
          : { day_of_week: day, is_closed: false, opens_at: "12:00", closes_at: "02:00" },
      ),
    );
  });

  it("closes a day without both times, and sends none for an empty week", () => {
    const empty = Array.from({ length: 7 }, () => ({ opens: "", closes: "", closed: false }));
    expect(openingHoursPayload(empty)).toEqual([]);
    const oneDay = empty.map((day, index) => (index === 1 ? { ...day, opens: "09:00", closes: "17:00" } : day));
    expect(openingHoursPayload(oneDay)[0]).toEqual({ day_of_week: 0, is_closed: true });
    expect(openingHoursPayload(oneDay)[1]).toEqual({ day_of_week: 1, is_closed: false, opens_at: "09:00", closes_at: "17:00" });
  });
});

describe("createActivityPlace", () => {
  it("sends CreateActivityPlaceDto's fields, then the files in the order of their items", () => {
    expect(sentFields(buildCreateActivityPlaceForm(input))).toEqual([
      ["project_id", "2"],
      ["category_id", "3"],
      ["en_name", "Buffalo Burger"],
      ["ar_name", "بافلو برجر"],
      ["placement", "EXTERNAL"],
      ["phone_number", "19914"],
      ["description", "Burgers by the beach"],
      ["map_link", "https://maps.google.com/?q=Buffalo+Burger"],
      ["is_published", "1"],
      ["opening_hours", openingHoursPayload(week)],
      // No `file` index: the DTO refuses unknown fields, and an item without an id takes the next file.
      ["offers", [{ en_title: "Two for one", ar_title: "اثنين بسعر واحد", start_date: "2027-01-01", end_date: "2027-01-31" }]],
      ["photos", [{}, {}]],
      ["logo", logo],
      ["offer_images", offerImage],
      ["photo_images", photoA],
      ["photo_images", photoB],
    ]);
  });

  it("leaves out what is empty, and saves empty offer texts as nothing", () => {
    const empty = Array.from({ length: 7 }, () => ({ opens: "", closes: "", closed: false }));
    const form = buildCreateActivityPlaceForm({
      ...input,
      phoneNumber: " ",
      description: "",
      hours: empty,
      offers: [{ image: offerImage, titleEn: " ", titleAr: "", startDate: "", endDate: "" }],
      photos: [],
      published: false,
    });
    const keys = [...form.keys()];
    expect(keys).not.toContain("phone_number");
    expect(keys).not.toContain("description");
    expect(keys).not.toContain("opening_hours");
    expect(keys).not.toContain("photos");
    expect(form.get("is_published")).toBe("0");
    expect(JSON.parse(String(form.get("offers")))).toEqual([{ en_title: null, ar_title: null, start_date: null, end_date: null }]);
  });

  it("posts form-data to the places", async () => {
    const fetchImpl = stubFetch({ result: { id: 9 }, success: true, statusCode: 201 });
    await createActivityPlace("https://api.test/admin", input, "en");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.test/admin/content/activity-places");
    expect(init).toMatchObject({ method: "POST", credentials: "include" });
    expect(init?.body).toBeInstanceOf(FormData);
  });
});

describe("updateActivityPlace", () => {
  it("sends only what changes, with the place's project", () => {
    expect(sentFields(buildUpdateActivityPlaceForm(2, { published: false }))).toEqual([
      ["project_id", "2"],
      ["is_published", "0"],
    ]);
  });

  it("edits saved offers by id, adds new ones after them, and removes saved offers and photos", () => {
    const form = buildUpdateActivityPlaceForm(2, {
      phoneNumber: "",
      hours: Array.from({ length: 7 }, () => ({ opens: "", closes: "", closed: false })),
      editedOffers: [{ id: 41, titleEn: "Kids eat free", titleAr: "", startDate: "2027-01-01", endDate: "" }],
      newOffers: [{ image: offerImage, titleEn: "", titleAr: "", startDate: "", endDate: "2027-03-01" }],
      newPhotos: [photoA],
      deletedMediaIds: [42, 50],
    });
    expect(sentFields(form)).toEqual([
      ["project_id", "2"],
      // Empty clears the saved number, and an empty week clears the hours.
      ["phone_number", ""],
      ["opening_hours", []],
      [
        "offers",
        [
          { id: 41, en_title: "Kids eat free", ar_title: null, start_date: "2027-01-01", end_date: null },
          { en_title: null, ar_title: null, start_date: null, end_date: "2027-03-01" },
        ],
      ],
      ["photos", [{}]],
      ["deleted_media_ids", [42, 50]],
      ["offer_images", offerImage],
      ["photo_images", photoA],
    ]);
  });

  it("puts the form-data to the place", async () => {
    const fetchImpl = stubFetch({ result: {}, success: true, statusCode: 200 });
    await updateActivityPlace("https://api.test/admin", 9, 2, { nameEn: "Buffalo" }, "en");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.test/admin/content/activity-places/9");
    expect(init?.method).toBe("PUT");
  });
});

// `formatActivityPlace` and `formatActivityPlaceDetails` in the backend's content.service.ts.
const row = {
  id: 9,
  project: { id: 2, name: "Marassi" },
  category: { id: 3, en_name: "Restaurants", ar_name: "مطاعم" },
  en_name: "Buffalo Burger",
  ar_name: "بافلو برجر",
  logo: { file_path: "https://media.test/logo.png" },
  placement: "EXTERNAL",
  phone_number: "19914",
  description: null,
  map_link: "https://maps.google.com/?q=Buffalo+Burger",
  sort_order: 1,
  is_published: 1,
  published_at: "2026-12-30 10:00:00",
  created_at: "2026-12-30 10:00:00",
};
const listed = {
  id: 9,
  projectId: 2,
  projectName: "Marassi",
  nameEn: "Buffalo Burger",
  nameAr: "بافلو برجر",
  logoUrl: "https://media.test/logo.png",
  category: { id: 3, nameEn: "Restaurants", nameAr: "مطاعم" },
  placement: "external",
  callNumber: "19914",
  description: null,
  mapUrl: "https://maps.google.com/?q=Buffalo+Burger",
  active: true,
};

describe("activity places list", () => {
  it("adapts the rows, a placement this app doesn't know as none", () => {
    const other = { ...row, id: 10, placement: "ROOFTOP", phone_number: null, is_published: 0 };
    expect(toActivityPlacesPage({ total_count: 2, total_pages: 1, activity_places: [row, other] })).toEqual({
      totalCount: 2,
      totalPages: 1,
      places: [listed, { ...listed, id: 10, placement: null, callNumber: null, active: false }],
    });
  });

  it("refuses an answer with another shape instead of showing an empty list", () => {
    for (const result of [null, [row], { total_count: 0, total_pages: 0 }, { total_count: 1, total_pages: 1, places: [row] }]) {
      expect(() => toActivityPlacesPage(result)).toThrow(ActivityPlacesAnswerError);
    }
  });

  it("gets every page, filtered by category and placement", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async (url) =>
      new Response(
        JSON.stringify({
          result: { total_count: 501, total_pages: 2, activity_places: [{ ...row, id: String(url).includes("page=2") ? 10 : 9 }] },
          success: true,
          statusCode: 200,
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchImpl);
    const places = await fetchAllActivityPlaces("https://api.test/admin", { projectId: 2, categoryId: 3, placement: "internal" }, "en");
    expect(places.map(({ id }) => id)).toEqual([9, 10]);
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      "https://api.test/admin/content/activity-places?project_id=2&category_id=3&placement=INTERNAL&page=1&limit=500",
      "https://api.test/admin/content/activity-places?project_id=2&category_id=3&placement=INTERNAL&page=2&limit=500",
    ]);
  });
});

describe("one activity place", () => {
  const details = {
    ...row,
    opening_hours: [0, 1, 2, 3, 4, 5, 6].map((day) =>
      day === 5
        ? { day_of_week: 5, opens_at: null, closes_at: null, is_closed: true }
        : { day_of_week: day, opens_at: "12:00", closes_at: "02:00", is_closed: false },
    ),
    offers: [
      { id: 41, file_path: "https://media.test/o.png", en_title: "Two for one", ar_title: null, start_date: "2026-12-01", end_date: null },
    ],
    photos: [{ id: 50, file_path: "https://media.test/p.png", en_title: "Menu", ar_title: null }],
  };

  it("adapts its week, offers and photos", () => {
    expect(toActivityPlaceDetails(details)).toEqual({
      ...listed,
      hours: week.map((day, index) => (index === 5 ? { opens: "", closes: "", closed: true } : day)),
      offers: [
        { id: 41, imageUrl: "https://media.test/o.png", titleEn: "Two for one", titleAr: null, startDate: "2026-12-01", endDate: null },
      ],
      photos: [{ id: 50, url: "https://media.test/p.png" }],
    });
  });

  it("has no opening hours when the API gives none", () => {
    expect(toActivityPlaceDetails({ ...details, opening_hours: [] }).hours).toBeNull();
  });

  it("is read as every project's record, and refuses another shape", async () => {
    const fetchImpl = stubFetch({ result: details, success: true, statusCode: 200 });
    await expect(fetchActivityPlace("https://api.test/admin", 9, "en")).resolves.toMatchObject({ id: 9 });
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.test/admin/content/activity-places/9?project_id=1");
    // A list row lacks the details.
    expect(() => toActivityPlaceDetails(row)).toThrow(ActivityPlacesAnswerError);
  });
});

describe("deleteActivityPlace and orderActivityPlaces", () => {
  it("deletes with the place's project", async () => {
    const fetchImpl = stubFetch({ result: {}, success: true, statusCode: 200 });
    await deleteActivityPlace("https://api.test/admin", 9, 2, "en");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.test/admin/content/activity-places/9");
    expect(init).toMatchObject({ method: "DELETE", body: '{"project_id":2}' });
  });

  it("puts a category's places top first, with the project", async () => {
    const fetchImpl = stubFetch({ result: { message_code: "ACTIVITY_ORDER_SAVED_SUCCESSFULLY" }, success: true, statusCode: 200 });
    await orderActivityPlaces("https://api.test/admin", 2, 3, [10, 9], "en");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.test/admin/content/activity-places/order");
    expect(init).toMatchObject({ method: "PUT", body: '{"project_id":2,"category_id":3,"ids":[10,9]}' });
  });
});
