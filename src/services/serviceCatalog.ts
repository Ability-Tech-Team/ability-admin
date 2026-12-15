import { z } from "zod";
import { apiGet } from "@/src/lib/apiClient";
import { readProjectId } from "@/src/lib/projectQuery";
import { DefinitionsAnswerError } from "./definitions";

/**
 * Settings → Service Catalog: `GET /admin/definitions/services`
 * (libs/domain/src/definitions/definitions.service.ts `getServices`), read-only: the admin API has
 * no route to add a service or switch one on or off. The screen filters on its own, so this reads
 * every page of the chosen project's services. Prices come without a currency.
 */

export type ServiceItem = {
  id: number;
  /** In the request's language. */
  name: string;
  departmentId: number | null;
  department: string | null;
  description: string | null;
  baseCost: number;
  /** Null when the API sends no status. */
  active: boolean | null;
};

export type ServicePage = { totalPages: number; services: ServiceItem[] };

const servicePageSchema = z.object({
  totalCount: z.number().int(),
  totalPages: z.number().int(),
  services: z.array(
    z.object({
      id: z.number().int(),
      service_name: z.string().nullable().optional(),
      en_name: z.string().nullable().optional(),
      department_id: z.number().int().nullable().optional(),
      department_name: z.string().nullable().optional(),
      description: z.string().nullable().optional(),
      // Prisma's Decimal arrives as a string.
      price: z.union([z.number(), z.string()]).nullable().optional(),
      is_active: z.number().int().nullable().optional(),
    }),
  ),
});

export function toServicePage(result: unknown): ServicePage {
  const parsed = servicePageSchema.safeParse(result);
  if (!parsed.success) throw new DefinitionsAnswerError("definitions/services");
  return {
    totalPages: parsed.data.totalPages,
    services: parsed.data.services.map((service) => {
      const price = Number(service.price ?? 0);
      return {
        id: service.id,
        name: service.service_name || service.en_name || String(service.id),
        departmentId: service.department_id ?? null,
        department: service.department_name || null,
        description: service.description || null,
        baseCost: Number.isFinite(price) ? price : 0,
        active: service.is_active == null ? null : service.is_active === 1,
      };
    }),
  };
}

/** Services per request while reading the whole catalog. */
export const SERVICE_CATALOG_PAGE_SIZE = 200;

/** Every service of the chosen project, or of every project (`projectId` null), newest first. */
export async function fetchServiceCatalog(apiBaseUrl: string, projectId: number | null, locale: string): Promise<ServiceItem[]> {
  const readPage = async (page: number) =>
    toServicePage(
      await apiGet(
        apiBaseUrl,
        "/definitions/services",
        { project_id: readProjectId(projectId), page, limit: SERVICE_CATALOG_PAGE_SIZE },
        { locale },
      ),
    );

  const first = await readPage(1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(first.totalPages - 1, 0) }, (_, index) => readPage(index + 2)),
  );

  // A service added between two pages shifts the later ones: keep each service once.
  const byId = new Map<number, ServiceItem>();
  for (const service of [first, ...rest].flatMap((page) => page.services)) {
    if (!byId.has(service.id)) byId.set(service.id, service);
  }
  return [...byId.values()];
}
