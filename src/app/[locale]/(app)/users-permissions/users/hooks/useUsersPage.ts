"use client";

import { useCallback, useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { useDebouncedValue } from "@/src/hooks/useDebouncedValue";
import { useDropdowns } from "@/src/hooks/useDropdowns";
import { useProjectOptions } from "@/src/hooks/useProjectOptions";
import { createUser, fetchRoleOptions, fetchUsers, updateUser, userStatusBody } from "@/src/services/users";
import type { User, UserFilters, UserFormValues } from "../types";
import { buildCreateUserBody, buildUpdateUserBody, hasChanges, singleChoice } from "../utils";

type Options = {
  /** Where the browser calls the API (`browserApiBaseUrl`), or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  /** Ability Portal, for signing in again when the session has ended. */
  portalBaseUrl: string | null;
};

const toId = (value: string | null) => (value === null ? null : Number(value));

/** One project's roles (a user's role must be in their project), or every project's for null. */
export function useRoleOptions({ apiBaseUrl, portalBaseUrl }: Options, projectId: number | null, enabled = true) {
  return useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `roles|${projectId ?? ""}`,
    enabled,
    load: ({ apiBaseUrl: base, locale }) => fetchRoleOptions(base, projectId, locale),
  });
}

/**
 * The lists a user form picks from for its project: the roles, and the departments, positions
 * and employee types (`all-dropdowns`). Nothing loads until a project is chosen.
 */
export function useUserFormOptions(options: Options, projectId: number | null) {
  const enabled = projectId !== null;
  const roles = useRoleOptions(options, projectId, enabled);
  const lookups = useDropdowns({ ...options, projectId, enabled });
  return { roles, lookups };
}

/**
 * The users list: the search and filters (applied by the API, the search box debounced), the page,
 * and the saves (status switch, invite, edit), each of which reloads the list.
 */
export function useUsersPage(options: Options) {
  const { apiBaseUrl, portalBaseUrl } = options;
  const scopeProjectId = useScopeProjectId();
  const [search, setSearchValue] = useState("");
  const [roleChoice, setRoleChoice] = useState<ReadonlySet<string>>(new Set());
  const [statusChoice, setStatusChoice] = useState<ReadonlySet<string>>(new Set());
  const [projectChoice, setProjectChoice] = useState<ReadonlySet<string>>(new Set());
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search);
  const status = singleChoice(statusChoice);
  const filters: UserFilters = {
    search: debouncedSearch,
    roleId: singleChoice(roleChoice),
    active: status === null ? null : status === "active",
    projectId: scopeProjectId ?? toId(singleChoice(projectChoice)),
  };
  const filtersKey = JSON.stringify(filters);

  const list = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `users|${filtersKey}|${page}`,
    load: ({ apiBaseUrl, locale }) => fetchUsers(apiBaseUrl, filters, page, locale),
  });

  // The roles filter offers the roles of the projects the list shows.
  const roles = useRoleOptions(options, filters.projectId);
  const projectsQuery = useProjectOptions({ apiBaseUrl, portalBaseUrl, activeOnly: true });
  const projects = {
    options: projectsQuery.data,
    ownProject: projectsQuery.ownProject,
    failure: projectsQuery.failure,
  };

  // A new filter starts again from the first page.
  const setSearch = useCallback((value: string) => {
    setSearchValue(value);
    setPage(1);
  }, []);
  const setRoles = useCallback((value: ReadonlySet<string>) => {
    setRoleChoice(value);
    setPage(1);
  }, []);
  const setStatuses = useCallback((value: ReadonlySet<string>) => {
    setStatusChoice(value);
    setPage(1);
  }, []);
  const setProjects = useCallback((value: ReadonlySet<string>) => {
    setProjectChoice(value);
    setPage(1);
  }, []);

  const rowAction = useApiMutation(options);
  const formAction = useApiMutation(options);
  const { reload } = list;
  const { run: runRow } = rowAction;
  const { run: runForm } = formAction;

  /**
   * The project that finds a user on a save: theirs (their role's), else the list's, else the
   * sign-in one. The API takes the sign-in project from anyone but the Super Admin anyway.
   */
  const ownProjectId = projects.ownProject?.id ?? null;
  const listProjectId = filters.projectId;
  const projectOf = useCallback(
    (user: User) => user.projectId ?? listProjectId ?? ownProjectId,
    [listProjectId, ownProjectId],
  );

  /** The row's status switch: off locks the user out. */
  const setActive = useCallback(
    async (user: User, active: boolean) => {
      const projectId = projectOf(user);
      if (projectId === null) return;
      const done = await runRow(async ({ apiBaseUrl, locale }) => {
        await updateUser(apiBaseUrl, user.id, userStatusBody(projectId, active), locale);
        return true;
      });
      if (done) reload();
    },
    [runRow, reload, projectOf],
  );

  /** Saves the new user; the API mails them a password. Resolves true once saved. */
  const invite = useCallback(
    async (values: UserFormValues) => {
      const userId = await runForm(({ apiBaseUrl, locale }) => createUser(apiBaseUrl, buildCreateUserBody(values), locale));
      if (userId === undefined) return false;
      reload();
      return true;
    },
    [runForm, reload],
  );

  /** Saves what changed. Resolves true once saved, or at once when nothing changed. */
  const update = useCallback(
    async (user: User, values: UserFormValues) => {
      const projectId = projectOf(user);
      if (projectId === null) return false;
      const body = buildUpdateUserBody(user, values, projectId);
      if (!hasChanges(body)) return true;
      const done = await runForm(async ({ apiBaseUrl, locale }) => {
        await updateUser(apiBaseUrl, user.id, body, locale);
        return true;
      });
      if (!done) return false;
      reload();
      return true;
    },
    [runForm, reload, projectOf],
  );

  return {
    setSearch,
    setRoles,
    setStatuses,
    setProjects,
    /** A filter with several ticked is ignored: the API takes one value. */
    severalTicked: roleChoice.size > 1 || statusChoice.size > 1 || projectChoice.size > 1,
    /** The top bar's project, when one is chosen: the project filter then has no say. */
    scopeProjectId,
    page,
    setPage,
    list,
    roles,
    projects,
    setActive,
    rowAction,
    invite,
    update,
    formAction,
  };
}
