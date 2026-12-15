import { afterEach, describe, expect, it, vi } from "vitest";
import { DefinitionsAnswerError } from "./definitions";
import { fetchDepartments, toDepartments } from "./departments";
import { fetchServiceCatalog, SERVICE_CATALOG_PAGE_SIZE, toServicePage } from "./serviceCatalog";
import { fetchUnitTypes, toUnitTypes } from "./unitTypes";

// Answers shaped like ability-crm-api's libs/domain/src/definitions/definitions.service.ts
// (searchDepartments, getServices, getAllDropDowns).

describe("toDepartments", () => {
  it("adapts the departments, keeping an unknown status unknown", () => {
    expect(
      toDepartments([
        { id: 7, name: "Maintenance", en_name: "Maintenance", ar_name: "الصيانة", show_in_mobile: 1, is_active: 1 },
        { id: 8, name: "Security", en_name: "Security", ar_name: null, show_in_mobile: 0, is_active: 0 },
        { id: 9, name: null, en_name: "Gardens", ar_name: "", is_active: null },
      ]),
    ).toEqual([
      { id: 7, nameEn: "Maintenance", nameAr: "الصيانة", active: true },
      { id: 8, nameEn: "Security", nameAr: null, active: false },
      { id: 9, nameEn: "Gardens", nameAr: null, active: null },
    ]);
  });

  it("rejects an answer that isn't a list of departments", () => {
    expect(() => toDepartments({ departments: [] })).toThrow(DefinitionsAnswerError);
    expect(() => toDepartments([{ id: "7" }])).toThrow(DefinitionsAnswerError);
  });
});

describe("toServicePage", () => {
  it("reads the price Prisma sends as a string, and the department's name", () => {
    expect(
      toServicePage({
        totalCount: 1,
        totalPages: 1,
        services: [
          {
            id: 5,
            service_name: "AC repair",
            en_name: "AC repair",
            ar_name: "إصلاح التكييف",
            department_id: 7,
            department_name: "Maintenance",
            description: null,
            price: "150.50",
            is_active: 1,
            service_config: null,
          },
        ],
      }),
    ).toEqual({
      totalPages: 1,
      services: [
        { id: 5, name: "AC repair", departmentId: 7, department: "Maintenance", description: null, baseCost: 150.5, active: true },
      ],
    });
  });

  it("rejects an answer without the page's fields", () => {
    expect(() => toServicePage({ services: [] })).toThrow(DefinitionsAnswerError);
  });
});

describe("toUnitTypes", () => {
  it("adapts the unit_types list of all-dropdowns and ignores the rest", () => {
    expect(
      toUnitTypes({
        unit_types: [
          { id: 3, name: "Villa", en_name: "Villa", ar_name: "فيلا" },
          { id: 4, name: "Studio", en_name: "Studio", ar_name: null },
        ],
        departments: [{ id: 1 }],
      }),
    ).toEqual([
      { id: 3, nameEn: "Villa", nameAr: "فيلا" },
      { id: 4, nameEn: "Studio", nameAr: null },
    ]);
  });

  it("rejects an answer without the list", () => {
    expect(() => toUnitTypes({ departments: [] })).toThrow(DefinitionsAnswerError);
  });
});

describe("requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubFetch(answer: (url: string) => unknown) {
    const fetchImpl = vi.fn(async (url: string) =>
      new Response(JSON.stringify({ result: answer(url), success: true, statusCode: 200 }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchImpl);
    return fetchImpl;
  }

  it("asks for the chosen project's departments, or every project's (1) without one", async () => {
    const fetchImpl = stubFetch(() => []);
    await fetchDepartments("https://api.test/admin", 2, "en");
    await fetchDepartments("https://api.test/admin", null, "en");
    expect(fetchImpl).toHaveBeenNthCalledWith(1, "https://api.test/admin/definitions/search/departments?project_id=2", expect.objectContaining({ method: "GET" }));
    expect(fetchImpl).toHaveBeenNthCalledWith(2, "https://api.test/admin/definitions/search/departments?project_id=1", expect.objectContaining({ method: "GET" }));
  });

  it("reads the unit types from all-dropdowns", async () => {
    const fetchImpl = stubFetch(() => ({ unit_types: [] }));
    await fetchUnitTypes("https://api.test/admin", null, "en");
    expect(fetchImpl).toHaveBeenCalledWith("https://api.test/admin/definitions/all-dropdowns?project_id=1", expect.objectContaining({ method: "GET" }));
  });

  it("reads every page of the service catalog, each service once", async () => {
    const service = (id: number) => ({ id, service_name: `S${id}`, department_id: 7, department_name: "Maintenance", price: 10, is_active: 1 });
    const fetchImpl = stubFetch((url) => {
      const page = Number(new URL(url).searchParams.get("page"));
      // Page 2 repeats service 2, as when a service is added between the two requests.
      const services = { 1: [service(3), service(2)], 2: [service(2), service(1)], 3: [] as unknown[] }[page];
      return { totalCount: 4, totalPages: 3, services };
    });

    const services = await fetchServiceCatalog("https://api.test/admin", 2, "en");

    expect(services.map((item) => item.id)).toEqual([3, 2, 1]);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      `https://api.test/admin/definitions/services?project_id=2&page=1&limit=${SERVICE_CATALOG_PAGE_SIZE}`,
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("asks once when the catalog has a single page or none", async () => {
    const fetchImpl = stubFetch(() => ({ totalCount: 0, totalPages: 0, services: [] }));
    expect(await fetchServiceCatalog("https://api.test/admin", null, "en")).toEqual([]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
