import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkSystemConfigValue,
  fetchSystemConfigs,
  SystemConfigsAnswerError,
  toSystemConfigs,
  updateSystemConfigs,
  type SystemConfig,
} from "./systemConfigs";

// Answers shaped like libs/domain/src/definitions/definitions.service.ts (`getAllDropDowns`,
// `system_config`).

const BASE = "http://localhost:9993/api/dev-proxy/admin/0";

function setting(id: number, systemConfigId: number, variableName: string, value: string, list: unknown = null) {
  return {
    id,
    name: variableName.replace(/_/g, " "),
    variable_name: variableName,
    system_config_id: systemConfigId,
    config_list: list,
    config_value: value,
    is_active: 1,
  };
}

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

describe("toSystemConfigs", () => {
  it("orders the settings and types each by its variable", () => {
    const configs = toSystemConfigs({
      departments: [],
      system_config: [
        setting(12, 9, "checkout_end_time", "12:00"),
        setting(10, 1, "tickets_sla", "24"),
        setting(11, 7, "max_tenants_per_unit", "0"),
        setting(13, 4, "invoice_footer", "Thank you"),
        setting(14, 5, "priority", "high", ["low", "high"]),
      ],
    });
    expect(configs.map((config) => [config.id, config.kind])).toEqual([
      [10, "integer"],
      [13, "text"],
      [14, "list"],
      [11, "count"],
      [12, "time"],
    ]);
    expect(configs[0]).toEqual({ id: 10, name: "tickets sla", variableName: "tickets_sla", kind: "integer", value: "24", choices: [] });
    expect(configs[2].choices).toEqual(["low", "high"]);
  });

  it("reads a missing list as no settings, and rejects a broken one", () => {
    expect(toSystemConfigs({ departments: [] })).toEqual([]);
    expect(() => toSystemConfigs({ system_config: [{ id: "1" }] })).toThrow(SystemConfigsAnswerError);
  });
});

describe("checkSystemConfigValue", () => {
  const [integer, count, time, list, text] = toSystemConfigs({
    system_config: [
      setting(1, 1, "tickets_sla", "24"),
      setting(2, 2, "max_tenants_per_unit", "3"),
      setting(3, 3, "check-in_start_time", "14:00"),
      setting(4, 4, "priority", "high", ["low", "high"]),
      setting(5, 5, "invoice_footer", ""),
    ],
  }) as SystemConfig[];

  it("holds the CRM's limits", () => {
    expect(checkSystemConfigValue(integer, "12")).toBeNull();
    expect(checkSystemConfigValue(integer, "0")).toBe("positive");
    expect(checkSystemConfigValue(integer, "")).toBe("required");
    expect(checkSystemConfigValue(count, "0")).toBeNull();
    expect(checkSystemConfigValue(count, "-1")).toBe("notNegative");
    expect(checkSystemConfigValue(time, "09:30")).toBeNull();
    expect(checkSystemConfigValue(time, "")).toBe("required");
    expect(checkSystemConfigValue(list, "low")).toBeNull();
    expect(checkSystemConfigValue(list, "urgent")).toBe("notInList");
    expect(checkSystemConfigValue(text, "")).toBeNull();
  });
});

describe("the routes", () => {
  it("reads one project's settings", async () => {
    const call = stubFetch({ system_config: [] });
    await fetchSystemConfigs(BASE, 4, "en");
    const url = new URL(call()[0]);
    expect(url.pathname).toBe("/api/dev-proxy/admin/0/definitions/all-dropdowns");
    expect(url.searchParams.get("project_id")).toBe("4");
  });

  it("saves the changed settings to their project", async () => {
    const call = stubFetch({ message: "PROJECT_SYSTEM_CONFIGS_UPDATED_SUCCESSFULLY" });
    await updateSystemConfigs(BASE, 4, [{ id: 10, value: " 48 " }, { id: 12, value: "11:00" }], "en");
    const [url, init] = call();
    expect(url).toBe(`${BASE}/definitions/project-system-configs/update`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      project_id: 4,
      project_system_configs: [
        { project_system_config_id: 10, config_value: "48" },
        { project_system_config_id: 12, config_value: "11:00" },
      ],
    });
  });
});
