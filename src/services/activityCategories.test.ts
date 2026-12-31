import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/src/lib/apiClient";
import {
  ActivityCategoriesAnswerError,
  activityCategoriesQuery,
  buildCreateActivityCategoryForm,
  buildUpdateActivityCategoryForm,
  createActivityCategory,
  deleteActivityCategory,
  fetchActivityCategories,
  fetchActivityCategory,
  fetchAllActivityCategories,
  orderActivityCategories,
  toActivityCategoriesPage,
  updateActivityCategory,
} from "./activityCategories";

const image = new File(["x"], "restaurant.jpeg", { type: "image/jpeg" });
const input = { projectId: 2, nameEn: " Restaurant ", nameAr: " مطاعم ", published: true, image };

function stubFetch(body: unknown) {
  const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body)));
  vi.stubGlobal("fetch", fetchImpl);
  return fetchImpl;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createActivityCategory", () => {
  it("sends CreateActivityCategoryDto's fields and the image, with trimmed names", () => {
    expect([...buildCreateActivityCategoryForm(input).entries()]).toEqual([
      ["project_id", "2"],
      ["en_name", "Restaurant"],
      ["ar_name", "مطاعم"],
      ["is_published", "1"],
      ["image", image],
    ]);
  });

  it("sends a hidden category as not published", () => {
    expect(buildCreateActivityCategoryForm({ ...input, published: false }).get("is_published")).toBe("0");
  });

  it("posts form-data with the session cookie and the page's language", async () => {
    const fetchImpl = stubFetch({ result: { id: 1 }, success: true, statusCode: 201 });
    await createActivityCategory("https://api.test/admin", input, "ar");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.test/admin/content/activity-categories");
    expect(init).toMatchObject({ method: "POST", credentials: "include", headers: { lang: "ar" } });
    expect(init?.body).toBeInstanceOf(FormData);
    // The browser adds the form-data boundary itself.
    expect(init?.headers).not.toHaveProperty("Content-Type");
  });

  it("throws the API's refusal, which comes with HTTP 200", async () => {
    stubFetch({ result: { message: "Name already used", message_code: "DUPLICATE" }, success: false, statusCode: 409 });
    const failure = createActivityCategory("https://api.test/admin", input, "en");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 409, serverMessage: "Name already used" });
  });
});

describe("activity categories list", () => {
  const filter = { projectId: 2, search: "", exact: false, page: 1, limit: 20 };
  // `formatActivityCategory` in the backend's content.service.ts.
  const row = {
    id: 5,
    project: { id: 2, name: "Marassi" },
    en_name: "Restaurant",
    ar_name: "مطاعم",
    image: { file_path: "https://media.test/5.jpg" },
    places_count: 3,
    sort_order: 1,
    is_published: 1,
    created_at: "2026-12-30 10:00:00",
  };
  const answer = { total_count: 1, total_pages: 1, activity_categories: [row] };

  it("sends GetActivityCategoriesDto's query", async () => {
    const fetchImpl = stubFetch({ result: answer, success: true, statusCode: 200 });
    await fetchActivityCategories("https://api.test/admin", { ...filter, search: " Restaurant ", exact: true, published: true }, "en");
    expect(fetchImpl.mock.calls[0][0]).toBe(
      "https://api.test/admin/content/activity-categories?project_id=2&search=Restaurant&is_exact=1&is_published=1&page=1&limit=20",
    );
  });

  it("leaves is_exact out without a search, and sends hidden as 0", () => {
    expect(activityCategoriesQuery({ ...filter, search: "  ", exact: true, published: false })).toMatchObject({
      is_exact: undefined,
      is_published: 0,
    });
    expect(activityCategoriesQuery(filter).is_published).toBeUndefined();
    expect(activityCategoriesQuery(filter).search).toBeUndefined();
  });

  it("asks for one app tab's categories with its placement", () => {
    expect(activityCategoriesQuery({ ...filter, placement: "internal" }).placement).toBe("INTERNAL");
    expect(activityCategoriesQuery({ ...filter, placement: "external" }).placement).toBe("EXTERNAL");
    expect(activityCategoriesQuery(filter).placement).toBeUndefined();
  });

  it("adapts the rows, with or without an image", () => {
    const hidden = { ...row, id: 6, project: { id: 1, name: null }, image: { file_path: null }, is_published: 0, places_count: 0 };
    expect(toActivityCategoriesPage({ ...answer, activity_categories: [row, hidden] })).toEqual({
      totalCount: 1,
      totalPages: 1,
      categories: [
        {
          id: 5,
          projectId: 2,
          projectName: "Marassi",
          nameEn: "Restaurant",
          nameAr: "مطاعم",
          imageUrl: "https://media.test/5.jpg",
          placesCount: 3,
          active: true,
        },
        { id: 6, projectId: 1, projectName: null, nameEn: "Restaurant", nameAr: "مطاعم", imageUrl: null, placesCount: 0, active: false },
      ],
    });
  });

  it("gets every page of a project's categories", async () => {
    const page = (n: number) => ({ total_count: 501, total_pages: 2, activity_categories: [{ ...row, id: n }] });
    const fetchImpl = vi.fn<typeof fetch>(async (url) =>
      new Response(JSON.stringify({ result: page(String(url).includes("page=2") ? 6 : 5), success: true, statusCode: 200 })),
    );
    vi.stubGlobal("fetch", fetchImpl);
    const all = await fetchAllActivityCategories("https://api.test/admin", { projectId: 2, placement: "external" }, "en");
    expect(all.map(({ id }) => id)).toEqual([5, 6]);
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      "https://api.test/admin/content/activity-categories?project_id=2&placement=EXTERNAL&page=1&limit=500",
      "https://api.test/admin/content/activity-categories?project_id=2&placement=EXTERNAL&page=2&limit=500",
    ]);
  });

  it("gets one category, as every project's record", async () => {
    const fetchImpl = stubFetch({ result: { ...row, activity_places: [] }, success: true, statusCode: 200 });
    await expect(fetchActivityCategory("https://api.test/admin", 5, "en")).resolves.toMatchObject({ id: 5, nameEn: "Restaurant" });
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.test/admin/content/activity-categories/5?project_id=1");
  });

  it("refuses one category with another shape", async () => {
    stubFetch({ result: { id: 5 }, success: true, statusCode: 200 });
    await expect(fetchActivityCategory("https://api.test/admin", 5, "en")).rejects.toBeInstanceOf(ActivityCategoriesAnswerError);
  });

  it("refuses an answer with another shape instead of showing an empty list", () => {
    for (const result of [
      null,
      [row],
      { total_count: 0, total_pages: 0 },
      { total_count: 1, total_pages: 1, categories: [row] },
      { ...answer, activity_categories: [{ id: 5 }] },
    ]) {
      expect(() => toActivityCategoriesPage(result)).toThrow(ActivityCategoriesAnswerError);
    }
  });
});

describe("updateActivityCategory", () => {
  it("puts UpdateActivityCategoryDto's fields as form-data", async () => {
    const fetchImpl = stubFetch({ result: {}, success: true, statusCode: 200 });
    await updateActivityCategory("https://api.test/admin", 1, 2, { nameEn: " Restaurants ", nameAr: "مطاعم", published: true, image }, "en");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.test/admin/content/activity-categories/1");
    expect(init?.method).toBe("PUT");
    expect([...(init?.body as FormData).entries()]).toEqual([
      ["project_id", "2"],
      ["en_name", "Restaurants"],
      ["ar_name", "مطاعم"],
      ["is_published", "1"],
      ["image", image],
    ]);
  });

  it("sends only what changes, with the project", () => {
    expect([...buildUpdateActivityCategoryForm(2, { published: false }).entries()]).toEqual([
      ["project_id", "2"],
      ["is_published", "0"],
    ]);
  });
});

describe("deleteActivityCategory", () => {
  it("names the category's project in a JSON body", async () => {
    const fetchImpl = stubFetch({ result: {}, success: true, statusCode: 200 });
    await deleteActivityCategory("https://api.test/admin", 1, 2, "en");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.test/admin/content/activity-categories/1");
    expect(init).toMatchObject({ method: "DELETE", body: '{"project_id":2}' });
  });
});

describe("orderActivityCategories", () => {
  it("puts the ids top first, with the project, as JSON", async () => {
    const fetchImpl = stubFetch({ result: { message_code: "ACTIVITY_ORDER_SAVED_SUCCESSFULLY" }, success: true, statusCode: 200 });
    await orderActivityCategories("https://api.test/admin", 2, [7, 5, 6], "en");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.test/admin/content/activity-categories/order");
    expect(init).toMatchObject({ method: "PUT", body: '{"project_id":2,"ids":[7,5,6]}' });
  });
});
