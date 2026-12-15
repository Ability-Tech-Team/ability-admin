"use client";

import { useTranslations } from "next-intl";
import FormField from "@/src/components/FormField";
import SelectWrapper from "@/src/components/SelectWrapper";
import type { Dropdowns } from "@/src/services/definitions";
import type { RoleOption, UserFormField, UserFormMode, UserFormProblems, UserFormValues } from "../types";

type Props = {
  mode: UserFormMode;
  values: UserFormValues;
  onChange: (field: UserFormField, value: string) => void;
  problems: UserFormProblems;
  disabled: boolean;
  /** The projects to pick from (Invite User); null while they load. */
  projects: { options: { id: number; name: string | null }[] | null };
  /** The chosen project's roles and lists; null while they load or before a project is chosen. */
  roles: RoleOption[] | null;
  lookups: Dropdowns | null;
};

const inputClass =
  "h-9 w-full rounded-lg border border-gray-200 px-3 text-[11px] text-gray-700 outline-none placeholder:text-gray-400 focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:bg-gray-50 disabled:text-gray-500 aria-[invalid=true]:border-red-400";
const selectClass =
  "h-9 w-full appearance-none rounded-lg border border-gray-200 ps-3 pe-10 text-[11px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:bg-gray-50 disabled:text-gray-500 aria-[invalid=true]:border-red-400";

/** The fields of Invite User and Edit User. */
export default function UserFormFields({ mode, values, onChange, problems, disabled, projects, roles, lookups }: Props) {
  const t = useTranslations("UsersPermissions.userForm");
  const editing = mode === "edit";
  const noProject = !values.projectId;

  function problem(field: UserFormField) {
    const found = problems[field];
    if (!found) return null;
    let message = t("missing");
    if (found === "invalid" && field === "email") message = t("emailInvalid");
    if (found === "invalid" && field === "phone") message = editing ? t("phoneInvalidEdit") : t("phoneInvalidInvite");
    return (
      <p id={`user-${field}-problem`} className="mt-0.5 text-[10px] text-red-600">
        {message}
      </p>
    );
  }

  const aria = (field: UserFormField) => ({
    "aria-invalid": problems[field] ? true : undefined,
    "aria-describedby": problems[field] ? `user-${field}-problem` : undefined,
  });

  function text(field: "fullName" | "userName" | "email" | "phone", type: string, placeholder?: string, fixed = false) {
    return (
      <>
        <input
          type={type}
          value={values[field]}
          onChange={(e) => onChange(field, e.target.value)}
          placeholder={placeholder}
          disabled={disabled || fixed}
          {...aria(field)}
          className={inputClass}
        />
        {problem(field)}
      </>
    );
  }

  /** A select of one project's list: empty until the project is chosen. */
  function choice(field: "roleId" | "departmentId" | "positionId", options: { id: number | string; name: string }[] | null) {
    return (
      <>
        <SelectWrapper>
          <select
            value={values[field]}
            onChange={(e) => onChange(field, e.target.value)}
            disabled={disabled || noProject || !options}
            {...aria(field)}
            className={selectClass}
          >
            <option value="">{noProject ? t("chooseProjectFirst") : options ? t("choose") : t("loading")}</option>
            {options?.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </SelectWrapper>
        {problem(field)}
      </>
    );
  }

  const employeeTypes = lookups?.employeeTypes ?? null;

  return (
    <div className="flex flex-col gap-4">
      {/* Full Name + Email */}
      <div className="grid grid-cols-2 gap-3">
        <FormField label={t("fullName")} required>
          {text("fullName", "text", t("fullNamePlaceholder"))}
        </FormField>
        <FormField label={t("email")} required>
          {text("email", "email", t("emailPlaceholder"))}
        </FormField>
      </div>

      {/* Username + Phone */}
      <div className="grid grid-cols-2 gap-3">
        <FormField label={t("userName")} required={!editing}>
          {text("userName", "text", t("userNamePlaceholder"), editing)}
        </FormField>
        <FormField label={t("phone")} required>
          {text("phone", "tel", t("phonePlaceholder"))}
        </FormField>
      </div>

      {/* Gender + Employee Type */}
      <div className="grid grid-cols-2 gap-3">
        <FormField label={t("gender")} required>
          <SelectWrapper>
            <select
              value={values.isMale}
              onChange={(e) => onChange("isMale", e.target.value)}
              disabled={disabled}
              {...aria("isMale")}
              className={selectClass}
            >
              <option value="">{t("choose")}</option>
              <option value="1">{t("male")}</option>
              <option value="0">{t("female")}</option>
            </select>
          </SelectWrapper>
          {problem("isMale")}
        </FormField>
        <FormField label={t("employeeType")} required>
          <SelectWrapper>
            <select
              value={values.employeeTypeId}
              onChange={(e) => onChange("employeeTypeId", e.target.value)}
              disabled={disabled || noProject || !employeeTypes}
              {...aria("employeeTypeId")}
              className={selectClass}
            >
              <option value="">{noProject ? t("chooseProjectFirst") : employeeTypes ? t("choose") : t("loading")}</option>
              {employeeTypes?.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </SelectWrapper>
          {problem("employeeTypeId")}
        </FormField>
      </div>

      {/* Role */}
      <FormField label={t("role")} required>
        {choice("roleId", roles)}
      </FormField>

      {/* Project Access: a user works in one project, which an edit doesn't change */}
      <FormField label={t("projectAccess")} required={!editing}>
        <SelectWrapper>
          <select
            value={values.projectId}
            onChange={(e) => onChange("projectId", e.target.value)}
            disabled={disabled || editing || !projects.options}
            {...aria("projectId")}
            className={selectClass}
          >
            <option value="">{t("chooseProject")}</option>
            {projects.options?.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name ?? `#${project.id}`}
              </option>
            ))}
          </select>
        </SelectWrapper>
        {problem("projectId")}
      </FormField>

      {/* Department + Position */}
      <div className="grid grid-cols-2 gap-3">
        <FormField label={t("department")} required>
          {choice("departmentId", lookups?.departments ?? null)}
        </FormField>
        <FormField label={t("position")} required>
          {choice("positionId", lookups?.positions ?? null)}
        </FormField>
      </div>
    </div>
  );
}
