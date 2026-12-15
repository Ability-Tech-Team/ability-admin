import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchServiceSlots, SlotsAnswerError, toServiceSlots } from "./slotsManagement";

// Answers shaped like libs/domain/src/definitions/definitions.service.ts (`getServices`, `formatService`).

const BASE = "http://localhost:9993/api/dev-proxy/admin/0";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(result: unknown) {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ result, success: true, statusCode: 200 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return () => fetchMock.mock.calls[0] as unknown as [string, RequestInit];
}

describe("toServiceSlots", () => {
  it("reads each service's slot window, or none", () => {
    expect(
      toServiceSlots({
        totalCount: 2,
        totalPages: 1,
        services: [
          {
            id: 7,
            service_name: "AC Maintenance",
            en_name: "AC Maintenance",
            department_id: 3,
            price: "150.00",
            service_config: { id: 2, slot_from_time: "08:00", slot_to_time: "17:00", slot_time: 60, concurrent_slots: 3 },
          },
          { id: 8, service_name: null, en_name: "Plumbing", department_id: 3, service_config: null },
        ],
      }),
    ).toEqual([
      { id: 7, name: "AC Maintenance", departmentId: 3, slots: { from: "08:00", to: "17:00", minutes: 60, concurrent: 3 } },
      { id: 8, name: "Plumbing", departmentId: 3, slots: null },
    ]);
  });

  it("rejects an answer without services", () => {
    expect(() => toServiceSlots({ totalCount: 0 })).toThrow(SlotsAnswerError);
  });
});

describe("fetchServiceSlots", () => {
  it("asks for a department's active services, in every project when none is chosen", async () => {
    const call = stubFetch({ totalCount: 0, totalPages: 0, services: [] });
    await fetchServiceSlots(BASE, { projectId: null, departmentId: 3 }, "ar");
    const url = new URL(call()[0]);
    expect(url.pathname).toBe("/api/dev-proxy/admin/0/definitions/services");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      project_id: "1",
      department_id: "3",
      is_active: "1",
      page: "1",
      limit: "500",
    });
  });
});
