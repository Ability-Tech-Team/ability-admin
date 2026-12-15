import { z } from "zod";
import { apiGet } from "@/src/lib/apiClient";
import { readProjectId } from "@/src/lib/projectQuery";
import { DefinitionsAnswerError } from "./definitions";

/**
 * Settings → Departments: `GET /admin/definitions/search/departments`
 * (ability-crm-api/apps/community-admin/src/definitions, answered by the shared
 * libs/domain/src/definitions/definitions.service.ts `searchDepartments`). Read-only: the admin API
 * has no route to add a department or switch one on or off. A dispatcher gets only their own
 * department. The API keeps no department head or staff count.
 */

export type Department = {
  id: number;
  nameEn: string;
  nameAr: string | null;
  /** Null when the API sends no status. */
  active: boolean | null;
};

const departmentsSchema = z.array(
  z.object({
    id: z.number().int(),
    name: z.string().nullable().optional(),
    en_name: z.string().nullable().optional(),
    ar_name: z.string().nullable().optional(),
    is_active: z.number().int().nullable().optional(),
  }),
);

export function toDepartments(result: unknown): Department[] {
  const parsed = departmentsSchema.safeParse(result);
  if (!parsed.success) throw new DefinitionsAnswerError("definitions/search/departments");
  return parsed.data.map((department) => ({
    id: department.id,
    nameEn: department.en_name || department.name || String(department.id),
    nameAr: department.ar_name || null,
    active: department.is_active == null ? null : department.is_active === 1,
  }));
}

/** The departments of the chosen project, or of every project (`projectId` null). */
export async function fetchDepartments(apiBaseUrl: string, projectId: number | null, locale: string): Promise<Department[]> {
  const result = await apiGet(
    apiBaseUrl,
    "/definitions/search/departments",
    { project_id: readProjectId(projectId) },
    { locale },
  );
  return toDepartments(result);
}
