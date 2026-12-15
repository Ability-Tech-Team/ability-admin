import type { CreateUserBody, UpdateUserBody } from "@/src/services/users";
import type { User, UserFormField, UserFormMode, UserFormProblems, UserFormValues } from "./types";

/** Every field the Invite User form needs (`CreateEmployeeDto`). */
export const INVITE_REQUIRED: readonly UserFormField[] = [
  "projectId",
  "fullName",
  "userName",
  "email",
  "phone",
  "isMale",
  "roleId",
  "departmentId",
  "positionId",
  "employeeTypeId",
];

/** Edit User keeps the username and the project: the API changes neither. */
export const EDIT_REQUIRED: readonly UserFormField[] = INVITE_REQUIRED.filter(
  (field) => field !== "userName" && field !== "projectId",
);

/** The fields that belong to a project: a new project clears them. */
export const PROJECT_FIELDS: readonly UserFormField[] = ["roleId", "departmentId", "positionId"];

export function emptyUserForm(projectId: string): UserFormValues {
  return {
    projectId,
    fullName: "",
    userName: "",
    email: "",
    phone: "",
    isMale: "",
    roleId: "",
    departmentId: "",
    positionId: "",
    employeeTypeId: "",
  };
}

const idText = (value: number | string | null) => (value === null ? "" : String(value));

export function userForm(user: User): UserFormValues {
  return {
    projectId: idText(user.projectId),
    fullName: user.fullName,
    userName: user.userName,
    email: user.email ?? "",
    phone: user.phone ?? "",
    isMale: user.isMale ? "1" : "0",
    roleId: user.roleId ?? "",
    departmentId: idText(user.departmentId),
    positionId: idText(user.positionId),
    employeeTypeId: idText(user.employeeTypeId),
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The API's limits on a phone number: exactly 11 characters for a new user (`CreateEmployeeDto`),
 * 7 to 15 on an edit (`UpdateEmployeeDto`).
 */
export function phoneFits(phone: string, mode: UserFormMode): boolean {
  const length = phone.trim().length;
  return mode === "invite" ? length === 11 : length >= 7 && length <= 15;
}

/** The fields that stop the form from saving; empty when it can be sent. */
export function checkUserForm(values: UserFormValues, mode: UserFormMode): UserFormProblems {
  const problems: UserFormProblems = {};
  for (const field of mode === "invite" ? INVITE_REQUIRED : EDIT_REQUIRED) {
    if (!values[field].trim()) problems[field] = "missing";
  }
  if (!problems.email && !EMAIL.test(values.email.trim())) problems.email = "invalid";
  if (!problems.phone && !phoneFits(values.phone, mode)) problems.phone = "invalid";
  return problems;
}

export function buildCreateUserBody(values: UserFormValues): CreateUserBody {
  return {
    project_id: Number(values.projectId),
    user_name: values.userName.trim(),
    full_name: values.fullName.trim(),
    email: values.email.trim(),
    phone_number: values.phone.trim(),
    is_male: Number(values.isMale),
    role_id: values.roleId,
    department_id: Number(values.departmentId),
    position_id: Number(values.positionId),
    employee_type_id: Number(values.employeeTypeId),
  };
}

/** Only what changed, with the project that finds the user. */
export function buildUpdateUserBody(user: User, values: UserFormValues, projectId: number): UpdateUserBody {
  const before = userForm(user);
  const body: UpdateUserBody = { project_id: projectId };
  const text = (field: "fullName" | "email" | "phone") => values[field].trim() !== before[field].trim();
  if (text("fullName")) body.full_name = values.fullName.trim();
  if (text("email")) body.email = values.email.trim();
  if (text("phone")) body.phone_number = values.phone.trim();
  if (values.isMale !== before.isMale) body.is_male = Number(values.isMale);
  if (values.roleId !== before.roleId) body.role_id = values.roleId;
  if (values.departmentId !== before.departmentId) body.department_id = Number(values.departmentId);
  if (values.positionId !== before.positionId) body.position_id = Number(values.positionId);
  if (values.employeeTypeId !== before.employeeTypeId) body.employee_type_id = Number(values.employeeTypeId);
  return body;
}

/** True when the update body carries a change, not only the project. */
export function hasChanges(body: UpdateUserBody): boolean {
  return Object.keys(body).some((key) => key !== "project_id");
}

export function singleChoice(selected: ReadonlySet<string>): string | null {
  return selected.size === 1 ? [...selected][0] : null;
}

/** Up to two letters for the user's badge. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0][0], words[words.length - 1][0]] : [...(words[0] ?? "").slice(0, 2)];
  return letters.join("").toUpperCase() || "?";
}

const BADGE_COLORS = ["bg-blue-500", "bg-red-500", "bg-emerald-500", "bg-amber-500", "bg-violet-500", "bg-cyan-500", "bg-pink-500"];

/** The same color for a user on every visit. */
export function badgeColor(userId: string): string {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return BADGE_COLORS[hash % BADGE_COLORS.length];
}

const isoDateTime = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

/**
 * An API date-time as the date and time it shows, in the page's language with Latin digits: the
 * wall-clock time the API gave (Cairo), whatever the browser's zone. Anything else is shown as it came.
 */
export function formatLastLogin(value: string, locale: string): string {
  const match = isoDateTime.exec(value);
  if (!match) return value;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, hour, minute)));
}
