export type { RoleOption, User, UserFilters } from "@/src/services/users";

/** The Invite User and Edit User forms, as typed (ids as strings, "" for none). */
export type UserFormValues = {
  projectId: string;
  fullName: string;
  userName: string;
  email: string;
  phone: string;
  /** "1" male, "0" female. */
  isMale: "" | "1" | "0";
  roleId: string;
  departmentId: string;
  positionId: string;
  employeeTypeId: string;
};

export type UserFormField = keyof UserFormValues;

/** Why a field can't be saved as it is. */
export type UserFieldProblem = "missing" | "invalid";

export type UserFormProblems = Partial<Record<UserFormField, UserFieldProblem>>;

export type UserFormMode = "invite" | "edit";
