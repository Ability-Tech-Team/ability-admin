import { z } from "zod";
import { apiGet } from "@/src/lib/apiClient";
import { readProjectId } from "@/src/lib/projectQuery";
import { DefinitionsAnswerError } from "./definitions";

/**
 * Settings → Unit Types: the `unit_types` list of `GET /admin/definitions/all-dropdowns`
 * (libs/domain/src/definitions/definitions.service.ts `getAllDropDowns`), the only admin route
 * that lists them. Read-only: the admin API has no route to add or change one. The API reads every
 * unit type whatever the project, and keeps no default rent or status for them.
 */

export type UnitType = {
  id: number;
  nameEn: string;
  nameAr: string | null;
};

const unitTypesSchema = z.object({
  unit_types: z.array(
    z.object({
      id: z.number().int(),
      name: z.string().nullable().optional(),
      en_name: z.string().nullable().optional(),
      ar_name: z.string().nullable().optional(),
    }),
  ),
});

export function toUnitTypes(result: unknown): UnitType[] {
  const parsed = unitTypesSchema.safeParse(result);
  if (!parsed.success) throw new DefinitionsAnswerError("definitions/all-dropdowns (unit_types)");
  return parsed.data.unit_types.map((unitType) => ({
    id: unitType.id,
    nameEn: unitType.en_name || unitType.name || String(unitType.id),
    nameAr: unitType.ar_name || null,
  }));
}

/** `projectId` only satisfies the route (the Super Admin must name a project); the list is the same for every project. */
export async function fetchUnitTypes(apiBaseUrl: string, projectId: number | null, locale: string): Promise<UnitType[]> {
  const result = await apiGet(
    apiBaseUrl,
    "/definitions/all-dropdowns",
    { project_id: readProjectId(projectId) },
    { locale },
  );
  return toUnitTypes(result);
}
