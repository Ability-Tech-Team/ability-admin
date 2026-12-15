import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createUser,
  fetchRoleOptions,
  fetchUsers,
  toRoleOptions,
  toUsersPage,
  updateUser,
  userStatusBody,
  UsersAnswerError,
  usersQuery,
  type User,
} from "./users";
import {
  badgeColor,
  buildCreateUserBody,
  buildUpdateUserBody,
  checkUserForm,
  emptyUserForm,
  formatLastLogin,
  hasChanges,
  initials,
  userForm,
} from "@/src/app/[locale]/(app)/users-permissions/users/utils";

// Answers shaped like libs/domain/src/employees/employees.service.ts (`getAllEmployees`,
// `createEmployee`) and libs/domain/src/roles/roles.service.ts (`getRoles`).

const BASE = "http://localhost:9993/api/dev-proxy/admin/0";

function employee(overrides: Record<string, unknown> = {}) {
  return {
    id: "6b1f0c2e-1111-4a3b-9c1d-000000000001",
    user_name: "mona.adel",
    full_name: "Mona Adel",
    email: "mona@example.com",
    phone_number: "01012345678",
    is_male: 0,
    is_locked: 0,
    is_deleted: 0,
    last_login_date: "2026-12-09T14:05:00.000Z",
    must_change_password: 0,
    department_id: 7,
    position_id: 5,
    employee_type_id: 2,
    role_id: "role-1",
    safe_id: 1,
    manager_id: null,
    created_at: "2026-11-01T10:00:00.000Z",
    role_name: "Front Desk",
    project_id: 4,
    project_name: "Marina Heights",
    manager: null,
    department_name: "Maintenance",
    position_name: "Supervisor",
    safe_name: "Main",
    ...overrides,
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

const user: User = toUsersPage({ totalCount: 1, totalPages: 1, employees: [employee()] }).users[0];

describe("toUsersPage", () => {
  it("adapts the list answer", () => {
    const page = toUsersPage({ totalCount: 41, totalPages: 3, employees: [employee()] });
    expect(page.totalCount).toBe(41);
    expect(page.totalPages).toBe(3);
    expect(page.users[0]).toEqual({
      id: "6b1f0c2e-1111-4a3b-9c1d-000000000001",
      userName: "mona.adel",
      fullName: "Mona Adel",
      email: "mona@example.com",
      phone: "01012345678",
      isMale: false,
      active: true,
      lastLogin: "2026-12-09T14:05:00.000Z",
      roleId: "role-1",
      roleName: "Front Desk",
      projectId: 4,
      projectName: "Marina Heights",
      departmentId: 7,
      departmentName: "Maintenance",
      positionId: 5,
      positionName: "Supervisor",
      employeeTypeId: 2,
    });
  });

  it("reads a locked user as inactive, and missing optional fields as null", () => {
    const [locked] = toUsersPage({
      totalCount: 1,
      totalPages: 1,
      employees: [employee({ is_locked: 1, email: null, last_login_date: null, role_id: null, role_name: null, project_id: null })],
    }).users;
    expect(locked).toMatchObject({ active: false, email: null, lastLogin: null, roleId: null, projectId: null });
  });

  it("rejects an answer of another shape", () => {
    expect(() => toUsersPage({ total_count: 1, employees: [] })).toThrow(UsersAnswerError);
    expect(() => toUsersPage({ totalCount: 1, totalPages: 1, employees: [{ id: 3 }] })).toThrow(UsersAnswerError);
  });
});

describe("usersQuery", () => {
  it("sends every project, and only the filters that are set", () => {
    expect(usersQuery({ search: "  ", roleId: null, active: null, projectId: null })).toEqual({ project_id: 1 });
  });

  it("maps the filters to the CRM's parameters", () => {
    expect(usersQuery({ search: " mona ", roleId: "role-1", active: false, projectId: 4 })).toEqual({
      project_id: 4,
      name: "mona",
      role_id: "role-1",
      is_locked: 1,
    });
    expect(usersQuery({ search: "", roleId: null, active: true, projectId: 4 })).toMatchObject({ is_locked: 0 });
  });
});

describe("fetchUsers", () => {
  it("asks for one page of the filtered list", async () => {
    const call = stubFetch({ totalCount: 0, totalPages: 0, employees: [] });
    await fetchUsers(BASE, { search: "", roleId: null, active: true, projectId: null }, 2, "en");
    const url = new URL(call()[0]);
    expect(url.pathname).toBe("/api/dev-proxy/admin/0/employees");
    expect(Object.fromEntries(url.searchParams)).toEqual({ project_id: "1", is_locked: "0", page: "2", limit: "20" });
  });
});

describe("roles", () => {
  it("lists one project's roles by name", async () => {
    const call = stubFetch({
      totalCount: 2,
      totalPages: 1,
      roles: [
        { id: "role-1", name: "Front Desk", en_name: "Front Desk", ar_name: "الاستقبال", is_deleted: 0, project_id: 4 },
        { id: "role-2", name: null, en_name: "Agent", ar_name: null, is_deleted: 0, project_id: 4 },
      ],
    });
    await expect(fetchRoleOptions(BASE, 4, "en")).resolves.toEqual([
      { id: "role-1", name: "Front Desk", projectId: 4 },
      { id: "role-2", name: "Agent", projectId: 4 },
    ]);
    const url = new URL(call()[0]);
    expect(url.pathname).toBe("/api/dev-proxy/admin/0/roles");
    expect(url.searchParams.get("project_id")).toBe("4");
  });

  it("rejects an answer without roles", () => {
    expect(() => toRoleOptions({ totalCount: 0 })).toThrow(UsersAnswerError);
  });
});

describe("saving a user", () => {
  it("creates the user and resolves with their id", async () => {
    const call = stubFetch({ ...employee(), id: "new-id" });
    const values = {
      ...emptyUserForm("4"),
      fullName: " Mona Adel ",
      userName: "mona.adel",
      email: "mona@example.com",
      phone: "01012345678",
      isMale: "0" as const,
      roleId: "role-1",
      departmentId: "7",
      positionId: "5",
      employeeTypeId: "2",
    };
    await expect(createUser(BASE, buildCreateUserBody(values), "en")).resolves.toBe("new-id");
    const [url, init] = call();
    expect(url).toBe(`${BASE}/employees`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      project_id: 4,
      user_name: "mona.adel",
      full_name: "Mona Adel",
      email: "mona@example.com",
      phone_number: "01012345678",
      is_male: 0,
      role_id: "role-1",
      department_id: 7,
      position_id: 5,
      employee_type_id: 2,
    });
  });

  it("updates through the CRM's update route", async () => {
    const call = stubFetch({});
    await updateUser(BASE, user.id, userStatusBody(4, false), "en");
    const [url, init] = call();
    expect(url).toBe(`${BASE}/employees/update/${user.id}`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ project_id: 4, is_locked: 1 });
  });

  it("sends only what an edit changed", () => {
    const unchanged = buildUpdateUserBody(user, userForm(user), 4);
    expect(unchanged).toEqual({ project_id: 4 });
    expect(hasChanges(unchanged)).toBe(false);

    const body = buildUpdateUserBody(user, { ...userForm(user), fullName: "Mona A.", roleId: "role-2", positionId: "6" }, 4);
    expect(body).toEqual({ project_id: 4, full_name: "Mona A.", role_id: "role-2", position_id: 6 });
    expect(hasChanges(body)).toBe(true);
  });
});

describe("checkUserForm", () => {
  it("names every empty required field of an invitation", () => {
    expect(Object.keys(checkUserForm(emptyUserForm(""), "invite")).sort()).toEqual(
      ["departmentId", "email", "employeeTypeId", "fullName", "isMale", "phone", "positionId", "projectId", "roleId", "userName"].sort(),
    );
  });

  it("holds the API's phone and email rules", () => {
    const filled = { ...userForm(user), projectId: "4" };
    expect(checkUserForm(filled, "invite")).toEqual({});
    expect(checkUserForm({ ...filled, phone: "0101234567" }, "invite")).toEqual({ phone: "invalid" });
    expect(checkUserForm({ ...filled, phone: "0101234567" }, "edit")).toEqual({});
    expect(checkUserForm({ ...filled, email: "mona@" }, "edit")).toEqual({ email: "invalid" });
  });

  it("doesn't ask an edit for the username or project, which it can't change", () => {
    expect(checkUserForm({ ...userForm(user), userName: "", projectId: "" }, "edit")).toEqual({});
  });
});

describe("display helpers", () => {
  it("shows the Cairo wall-clock time the API gave", () => {
    expect(formatLastLogin("2026-12-09T14:05:00.000Z", "en")).toBe("Dec 9, 2026, 2:05 PM");
    expect(formatLastLogin("yesterday", "en")).toBe("yesterday");
  });

  it("draws a badge from the name, the same color every time", () => {
    expect(initials("Mona Adel")).toBe("MA");
    expect(initials("mona")).toBe("MO");
    expect(badgeColor(user.id)).toBe(badgeColor(user.id));
  });
});
