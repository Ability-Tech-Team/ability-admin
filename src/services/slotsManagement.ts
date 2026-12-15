import { z } from "zod";
import { apiGet } from "@/src/lib/apiClient";
import { readProjectId } from "@/src/lib/projectQuery";

/**
 * The booking slots of each service (Settings → Slots Management), as Ability CRM has them: a
 * service points to a service config holding its slot window, the length of a slot and how many
 * bookings one slot takes. Read from `GET /admin/definitions/services` (`service_config`, built by
 * the CRM's shared libs/domain/src/definitions/definitions.service.ts). Read-only: neither app
 * edits a service's slots yet. Each call resolves with the adapted answer or throws: `ApiError`
 * (src/lib/apiClient.ts) when the API refuses or can't be reached, `SlotsAnswerError` when an
 * answer doesn't have the expected shape.
 */

export class SlotsAnswerError extends Error {
  constructor(route: string) {
    super(`The ${route} answer doesn't have the expected shape`);
    this.name = "SlotsAnswerError";
  }
}

export type ServiceSlotWindow = {
  /** `HH:mm`, Cairo time. */
  from: string | null;
  to: string | null;
  /** The length of one slot, in minutes. */
  minutes: number | null;
  /** The bookings one slot takes at once. */
  concurrent: number | null;
};

export type ServiceSlots = {
  id: number;
  /** In the request's language. */
  name: string;
  departmentId: number | null;
  /** Null when the service has no slots set up. */
  slots: ServiceSlotWindow | null;
};

const servicesSchema = z.object({
  services: z.array(
    z.object({
      id: z.number().int(),
      service_name: z.string().nullable().optional(),
      en_name: z.string().nullable().optional(),
      department_id: z.number().int().nullable().optional(),
      service_config: z
        .object({
          slot_from_time: z.string().nullable().optional(),
          slot_to_time: z.string().nullable().optional(),
          slot_time: z.number().int().nullable().optional(),
          concurrent_slots: z.number().int().nullable().optional(),
        })
        .nullable()
        .optional(),
    }),
  ),
});

export function toServiceSlots(result: unknown): ServiceSlots[] {
  const parsed = servicesSchema.safeParse(result);
  if (!parsed.success) throw new SlotsAnswerError("definitions/services");
  return parsed.data.services.map((service) => {
    const config = service.service_config;
    return {
      id: service.id,
      name: service.service_name || service.en_name || String(service.id),
      departmentId: service.department_id ?? null,
      slots: config
        ? {
            from: config.slot_from_time || null,
            to: config.slot_to_time || null,
            minutes: config.slot_time ?? null,
            concurrent: config.concurrent_slots ?? null,
          }
        : null,
    };
  });
}

/** The most services one department offers that the page lists at once. */
export const SLOT_SERVICES_LIMIT = 500;

/** GET /definitions/services: a department's active services with their slots, in one project or every project (null). */
export async function fetchServiceSlots(
  apiBaseUrl: string,
  { projectId, departmentId }: { projectId: number | null; departmentId: number },
  locale: string,
): Promise<ServiceSlots[]> {
  const result = await apiGet(
    apiBaseUrl,
    "/definitions/services",
    { project_id: readProjectId(projectId), department_id: departmentId, is_active: 1, page: 1, limit: SLOT_SERVICES_LIMIT },
    { locale },
  );
  return toServiceSlots(result);
}
