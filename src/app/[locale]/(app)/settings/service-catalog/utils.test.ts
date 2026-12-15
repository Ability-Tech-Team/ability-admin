import { describe, expect, it } from "vitest";
import type { ServiceItem } from "@/src/services/serviceCatalog";
import { filterServices, formatPrice, serviceDepartmentOptions, type ServiceFilter } from "./utils";

const service = (id: number, fields: Partial<ServiceItem>): ServiceItem => ({
  id,
  name: `Service ${id}`,
  departmentId: 7,
  department: "Maintenance",
  description: null,
  baseCost: 0,
  active: true,
  ...fields,
});

const services = [
  service(1, { name: "AC repair", description: "Air conditioning" }),
  service(2, { name: "AC", active: false }),
  service(3, { name: "Gate pass", departmentId: 9, department: "Security" }),
  service(4, { name: "Unknown status", active: null }),
];

const noFilter: ServiceFilter = { search: "", exact: false, departmentIds: new Set(), statuses: new Set() };
const ids = (filter: Partial<ServiceFilter>) => filterServices(services, { ...noFilter, ...filter }).map((item) => item.id);

describe("filterServices", () => {
  it("keeps everything without a filter", () => {
    expect(ids({})).toEqual([1, 2, 3, 4]);
  });

  it("matches part of the name, department or description, ignoring case", () => {
    expect(ids({ search: " ac " })).toEqual([1, 2]);
    expect(ids({ search: "security" })).toEqual([3]);
    expect(ids({ search: "conditioning" })).toEqual([1]);
  });

  it("matches the whole name or department with exact search", () => {
    expect(ids({ search: "ac", exact: true })).toEqual([2]);
    expect(ids({ search: "Maintenance", exact: true })).toEqual([1, 2, 4]);
  });

  it("filters by departments and statuses, leaving out an unknown status once one is picked", () => {
    expect(ids({ departmentIds: new Set(["9"]) })).toEqual([3]);
    expect(ids({ statuses: new Set(["inactive"]) })).toEqual([2]);
    expect(ids({ statuses: new Set(["active", "inactive"]) })).toEqual([1, 2, 3]);
  });
});

describe("serviceDepartmentOptions", () => {
  it("lists each department of the services once, by name", () => {
    expect(serviceDepartmentOptions([...services, service(5, { departmentId: null, department: null })])).toEqual([
      { value: "7", label: "Maintenance" },
      { value: "9", label: "Security" },
    ]);
  });
});

describe("formatPrice", () => {
  it("shows plain numbers with up to two decimals", () => {
    expect(formatPrice(1250.5)).toBe("1,250.5");
    expect(formatPrice(85000)).toBe("85,000");
  });
});
