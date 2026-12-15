/**
 * The admin API's `project_id` (ability-crm-api `libs/domain/src/project/project.service.ts`).
 *
 * - Reads (`readProjectIds`): the Super Admin must name a project, and 1 means every active
 *   project; without one the API answers 400 PROJECT_ID_REQUIRED. Anyone else always reads their
 *   sign-in project, whatever is sent.
 * - Writes (`writeProjectId`): the Super Admin names the record's own project, never 1 (except
 *   content, where 1 is the "All projects" content); anyone else always writes to their sign-in
 *   project.
 */

/** `project_id` 1: every project on a read. */
export const ALL_PROJECTS_ID = 1;

/** A list's or count's `project_id`: the top bar's project, or every project (null). */
export function readProjectId(projectId: number | null | undefined): number {
  return projectId ?? ALL_PROJECTS_ID;
}
