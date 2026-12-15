"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import FilterDropdown from "@/src/components/FilterDropdown";
import Pagination from "@/src/components/Pagination";
import type { ToolbarLabels } from "@/src/components/Toolbar";
import Toolbar from "@/src/components/Toolbar";
import { useUsersPage } from "../hooks/useUsersPage";
import type { User } from "../types";
import EditUserModal from "./EditUserModal";
import InviteUserModal from "./InviteUserModal";
import UsersTable from "./UsersTable";

type Props = {
  /** Where the browser calls the API, or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  labels: ToolbarLabels;
};

/** The admin users, loaded page by page from the API in the browser. */
export default function UsersPageClient({ apiBaseUrl, portalBaseUrl, labels }: Props) {
  const t = useTranslations("UsersPermissions");
  const page = useUsersPage({ apiBaseUrl, portalBaseUrl });
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const { data, loading, failure, reload } = page.list;
  const ownProject = page.projects.ownProject;
  // A user who can't pick a project invites into their own.
  const defaultProjectId = ownProject ? String(ownProject.id) : "";

  const projectOptions = (page.projects.options ?? []).map((project) => ({
    value: String(project.id),
    label: project.name ?? `#${project.id}`,
  }));

  /** The project an edit works in: the user's, else the list's, else the sign-in one. */
  function editProject(user: User) {
    const id = user.projectId ?? page.scopeProjectId ?? ownProject?.id ?? null;
    if (id === null) return null;
    const name = user.projectName ?? page.projects.options?.find((project) => project.id === id)?.name ?? null;
    return { id, name };
  }

  return (
    <div className="flex flex-col gap-4">
      <Toolbar
        labels={labels}
        hideStatus
        onSearch={page.setSearch}
        onAdd={() => {
          page.formAction.reset();
          setInviting(true);
        }}
        extraFilters={
          <>
            <FilterDropdown
              label={t("filters.roles")}
              options={(page.roles.data ?? []).map((role) => ({ value: role.id, label: role.name }))}
              onChange={page.setRoles}
            />
            <FilterDropdown
              label={t("filters.status")}
              options={[
                { value: "active", label: t("statuses.active") },
                { value: "inactive", label: t("statuses.inactive") },
              ]}
              onChange={page.setStatuses}
            />
            <FilterDropdown
              label={t("filters.projectAccess")}
              options={projectOptions}
              onChange={page.setProjects}
              // The top bar's project decides the list while one is chosen.
              disabled={page.scopeProjectId !== null || projectOptions.length === 0}
            />
          </>
        }
      />
      <div className="flex flex-col gap-3 px-5 empty:hidden">
        {page.severalTicked && (
          <p className="text-[11px] text-amber-700" role="status">{t("oneChoiceHint")}</p>
        )}
        {failure && <ApiFailureNotice failure={failure} onRetry={reload} />}
        {page.roles.failure && <ApiFailureNotice failure={page.roles.failure} onRetry={page.roles.reload} />}
        {page.rowAction.failure && <ApiFailureNotice failure={page.rowAction.failure} />}
      </div>
      <div aria-busy={loading || undefined} className={loading && data ? "opacity-60 transition-opacity" : undefined}>
        <UsersTable
          users={data?.users ?? []}
          loading={loading}
          savingStatus={page.rowAction.pending}
          onEdit={(user) => {
            page.formAction.reset();
            setEditing(user);
          }}
          onSetActive={(user, active) => void page.setActive(user, active)}
          footer={
            data && (
              <Pagination
                page={page.page}
                totalPages={data.totalPages}
                totalCount={data.totalCount}
                onPageChange={page.setPage}
                disabled={loading}
              />
            )
          }
        />
      </div>

      {inviting && (
        <InviteUserModal
          apiBaseUrl={apiBaseUrl}
          portalBaseUrl={portalBaseUrl}
          projects={page.projects}
          defaultProjectId={defaultProjectId}
          onSave={page.invite}
          saving={page.formAction.pending}
          failure={page.formAction.failure}
          onClose={() => setInviting(false)}
        />
      )}

      {editing && (
        <EditUserModal
          apiBaseUrl={apiBaseUrl}
          portalBaseUrl={portalBaseUrl}
          user={editing}
          project={editProject(editing)}
          onSave={(values) => page.update(editing, values)}
          saving={page.formAction.pending}
          failure={page.formAction.failure}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
