import { z } from "zod";
import { apiGet, apiPost } from "@/src/lib/apiClient";

/**
 * A project's system settings (Settings → SLA Rules): the SLAs and delays, check-in and check-out
 * times and the other values the CRM's System Configuration page edits. Read from
 * `GET /admin/definitions/all-dropdowns` (`system_config`, built by the CRM's shared
 * libs/domain/src/definitions/definitions.service.ts) and saved with
 * `POST /admin/definitions/project-system-configs/update` (ability-crm-api/apps/community-admin/src/definitions).
 * Each call resolves with the adapted answer or throws: `ApiError` (src/lib/apiClient.ts) when the
 * API refuses or can't be reached, `SystemConfigsAnswerError` when an answer doesn't have the
 * expected shape.
 */

export class SystemConfigsAnswerError extends Error {
  constructor(route: string) {
    super(`The ${route} answer doesn't have the expected shape`);
    this.name = "SystemConfigsAnswerError";
  }
}

/** How a setting is typed in: the CRM's rules (`settings/search`), by the setting's variable name. */
export type SystemConfigKind = "time" | "integer" | "count" | "text" | "list";

export type SystemConfig = {
  /** The project's setting (`project_system_config_id` on a save). */
  id: number;
  /** In the request's language. */
  name: string;
  variableName: string | null;
  kind: SystemConfigKind;
  value: string;
  /** The values a "list" setting accepts. */
  choices: string[];
};

/** Times of day, typed as `HH:mm`. */
const TIME_SETTINGS = new Set(["check-in_start_time", "checkout_end_time"]);
/** Counts that may be 0. */
const COUNT_SETTINGS = new Set(["max_tenants_per_unit"]);
/** Free text. */
const TEXT_SETTINGS = new Set(["invoice_footer"]);

const configSchema = z.object({
  id: z.number().int(),
  name: z.string().nullable().optional(),
  variable_name: z.string().nullable().optional(),
  system_config_id: z.number().int(),
  config_list: z.unknown().optional(),
  config_value: z.string().nullable().optional(),
});

const dropdownsSchema = z.object({ system_config: z.array(configSchema).optional().default([]) });

function kindOf(variableName: string | null, choices: string[]): SystemConfigKind {
  if (choices.length > 0) return "list";
  if (variableName && TIME_SETTINGS.has(variableName)) return "time";
  if (variableName && COUNT_SETTINGS.has(variableName)) return "count";
  if (variableName && TEXT_SETTINGS.has(variableName)) return "text";
  return "integer";
}

/** `config_list` is JSON in the database: only a list of strings is a list of choices. */
function choicesOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** The settings in a steady order (as the CRM shows them), so fields don't move after a save. */
export function toSystemConfigs(result: unknown): SystemConfig[] {
  const parsed = dropdownsSchema.safeParse(result);
  if (!parsed.success) throw new SystemConfigsAnswerError("definitions/all-dropdowns (system_config)");
  return [...parsed.data.system_config]
    .sort((a, b) => a.system_config_id - b.system_config_id || a.id - b.id)
    .map((config) => {
      const variableName = config.variable_name ?? null;
      const choices = choicesOf(config.config_list);
      return {
        id: config.id,
        name: config.name || variableName || `#${config.id}`,
        variableName,
        kind: kindOf(variableName, choices),
        value: config.config_value ?? "",
        choices,
      };
    });
}

/** One project's settings. The answer doesn't say whose they are, so it is never every project's. */
export async function fetchSystemConfigs(apiBaseUrl: string, projectId: number, locale: string): Promise<SystemConfig[]> {
  const result = await apiGet(apiBaseUrl, "/definitions/all-dropdowns", { project_id: projectId }, { locale });
  return toSystemConfigs(result);
}

/** Why a value can't be saved. */
export type SystemConfigProblem = "required" | "positive" | "notNegative" | "notInList";

/** The CRM's limits: whole numbers above 0 (0 allowed for counts), a time, or one of the choices. */
export function checkSystemConfigValue(config: SystemConfig, value: string): SystemConfigProblem | null {
  const trimmed = value.trim();
  switch (config.kind) {
    case "text":
      return null;
    case "time":
      return /^\d{2}:\d{2}(:\d{2})?$/.test(trimmed) ? null : "required";
    case "list":
      return config.choices.includes(value) ? null : "notInList";
    case "count":
      if (!trimmed) return "required";
      return /^\d+$/.test(trimmed) ? null : "notNegative";
    case "integer":
      if (!trimmed) return "required";
      return /^\d+$/.test(trimmed) && Number(trimmed) > 0 ? null : "positive";
  }
}

export type SystemConfigChange = { id: number; value: string };

export function systemConfigsBody(projectId: number, changes: SystemConfigChange[]) {
  return {
    project_id: projectId,
    project_system_configs: changes.map((change) => ({
      project_system_config_id: change.id,
      config_value: change.value.trim(),
    })),
  };
}

/** Saves the changed settings of one project. */
export async function updateSystemConfigs(
  apiBaseUrl: string,
  projectId: number,
  changes: SystemConfigChange[],
  locale: string,
): Promise<void> {
  await apiPost(apiBaseUrl, "/definitions/project-system-configs/update", systemConfigsBody(projectId, changes), { locale });
}
