import { z } from "zod";
import { apiGet, apiPost } from "@/src/lib/apiClient";
import { readProjectId } from "@/src/lib/projectQuery";

/**
 * The admin users (`/admin/employees`, ability-crm-api/apps/community-admin/src/employees, answers
 * built by the CRM's shared libs/domain/src/employees/employees.service.ts) and the roles they can
 * be given (`GET /admin/roles`, libs/domain/src/roles). The answers are the CRM's. Each call resolves
 * with the adapted answer or throws: `ApiError` (src/lib/apiClient.ts) when the API refuses or can't
 * be reached, `UsersAnswerError` when an answer doesn't have the expected shape.
 */

export class UsersAnswerError extends Error {
  constructor(route: string) {
    super(`The ${route} answer doesn't have the expected shape`);
    this.name = "UsersAnswerError";
  }
}

function parse<S extends z.ZodType>(schema: S, result: unknown, route: string): z.infer<S> {
  const parsed = schema.safeParse(result);
  if (!parsed.success) throw new UsersAnswerError(route);
  return parsed.data;
}

/** Rows per page on the users list. */
export const USERS_PAGE_SIZE = 20;

/** Enough for every role of a project in the role picker. */
export const ROLE_OPTIONS_LIMIT = 500;

/** `is_locked`: 1 keeps the user from signing in (the list's Inactive). */
const LOCKED = 1;

const id = z.number().int();
const text = z.string().nullable().optional();

// ---- Answers

const employeeSchema = z.object({
  id: z.string(),
  user_name: z.string(),
  full_name: z.string(),
  email: text,
  phone_number: text,
  is_male: z.number().int(),
  is_locked: z.number().int().nullable().optional(),
  // A database timestamp holding Cairo clock time, serialized as ISO.
  last_login_date: text,
  role_id: z.string().nullable().optional(),
  role_name: text,
  // The role's project: a user works in their role's project.
  project_id: id.nullable().optional(),
  project_name: text,
  department_id: id.nullable().optional(),
  department_name: text,
  position_id: id.nullable().optional(),
  position_name: text,
  employee_type_id: id.nullable().optional(),
});

const employeesSchema = z.object({
  totalCount: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  employees: z.array(employeeSchema),
});

const rolesSchema = z.object({
  roles: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable().optional(),
      en_name: z.string().nullable().optional(),
      project_id: id.nullable().optional(),
    }),
  ),
});

const createdSchema = z.object({ id: z.string() });

export type User = {
  id: string;
  userName: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  isMale: boolean;
  /** False when the user is locked out (`is_locked` 1). */
  active: boolean;
  /** `YYYY-MM-DDTHH:mm...`, Cairo clock time, or null when they never signed in. */
  lastLogin: string | null;
  roleId: string | null;
  /** In the request's language. */
  roleName: string | null;
  projectId: number | null;
  projectName: string | null;
  departmentId: number | null;
  departmentName: string | null;
  positionId: number | null;
  positionName: string | null;
  employeeTypeId: number | null;
};

export type UsersPage = { users: User[]; totalCount: number; totalPages: number };

export type RoleOption = { id: string; name: string; projectId: number | null };

function toUser(employee: z.infer<typeof employeeSchema>): User {
  return {
    id: employee.id,
    userName: employee.user_name,
    fullName: employee.full_name,
    email: employee.email ?? null,
    phone: employee.phone_number ?? null,
    isMale: employee.is_male === 1,
    active: employee.is_locked !== LOCKED,
    lastLogin: employee.last_login_date ?? null,
    roleId: employee.role_id ?? null,
    roleName: employee.role_name ?? null,
    projectId: employee.project_id ?? null,
    projectName: employee.project_name ?? null,
    departmentId: employee.department_id ?? null,
    departmentName: employee.department_name ?? null,
    positionId: employee.position_id ?? null,
    positionName: employee.position_name ?? null,
    employeeTypeId: employee.employee_type_id ?? null,
  };
}

export function toUsersPage(result: unknown): UsersPage {
  const answer = parse(employeesSchema, result, "employees");
  return { users: answer.employees.map(toUser), totalCount: answer.totalCount, totalPages: answer.totalPages };
}

export function toRoleOptions(result: unknown): RoleOption[] {
  return parse(rolesSchema, result, "roles").roles.map((role) => ({
    id: role.id,
    name: role.name || role.en_name || role.id,
    projectId: role.project_id ?? null,
  }));
}

// ---- GET /employees

export type UserFilters = {
  /** Part of the username. */
  search: string;
  roleId: string | null;
  /** True for active users only, false for locked ones, null for both. */
  active: boolean | null;
  /** One project, or null for every project the user may read. */
  projectId: number | null;
};

export function usersQuery(filters: UserFilters) {
  const search = filters.search.trim();
  return {
    project_id: readProjectId(filters.projectId),
    ...(search ? { name: search } : {}),
    ...(filters.roleId ? { role_id: filters.roleId } : {}),
    ...(filters.active === null ? {} : { is_locked: filters.active ? 0 : LOCKED }),
  };
}

export async function fetchUsers(apiBaseUrl: string, filters: UserFilters, page: number, locale: string): Promise<UsersPage> {
  const result = await apiGet(apiBaseUrl, "/employees", { ...usersQuery(filters), page, limit: USERS_PAGE_SIZE }, { locale });
  return toUsersPage(result);
}

// ---- GET /roles

/** The roles of one project (a user's role must be in their project), or of every project for null. */
export async function fetchRoleOptions(apiBaseUrl: string, projectId: number | null, locale: string): Promise<RoleOption[]> {
  const result = await apiGet(
    apiBaseUrl,
    "/roles",
    { project_id: readProjectId(projectId), page: 1, limit: ROLE_OPTIONS_LIMIT },
    { locale },
  );
  return toRoleOptions(result);
}

// ---- POST /employees, POST /employees/update/:id

/** `CreateEmployeeDto`, the fields this app sends. The API mails the user a password to replace. */
export type CreateUserBody = {
  project_id: number;
  user_name: string;
  full_name: string;
  email: string;
  phone_number: string;
  is_male: number;
  role_id: string;
  department_id: number;
  position_id: number;
  employee_type_id: number;
};

/** `UpdateEmployeeDto`, the fields this app sends. `project_id` finds the user; it doesn't move them. */
export type UpdateUserBody = {
  project_id: number;
  full_name?: string;
  email?: string;
  phone_number?: string;
  is_male?: number;
  role_id?: string;
  department_id?: number;
  position_id?: number;
  employee_type_id?: number;
  is_locked?: number;
};

/** Resolves with the new user's id. */
export async function createUser(apiBaseUrl: string, body: CreateUserBody, locale: string): Promise<string> {
  const result = await apiPost(apiBaseUrl, "/employees", body, { locale });
  return parse(createdSchema, result, "create employee").id;
}

export async function updateUser(apiBaseUrl: string, userId: string, body: UpdateUserBody, locale: string): Promise<void> {
  await apiPost(apiBaseUrl, `/employees/update/${encodeURIComponent(userId)}`, body, { locale });
}

/** The body that locks a user out (`active` false) or lets them back in. */
export function userStatusBody(projectId: number, active: boolean): UpdateUserBody {
  return { project_id: projectId, is_locked: active ? 0 : LOCKED };
}
