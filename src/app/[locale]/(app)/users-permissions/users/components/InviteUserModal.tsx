"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import ModalWrapper from "@/src/components/ModalWrapper";
import CloseButton from "@/src/components/CloseButton";
import ModalFooter from "@/src/components/ModalFooter";
import type { ApiFailure } from "@/src/lib/apiFailure";
import { useUserFormOptions } from "../hooks/useUsersPage";
import type { UserFormField, UserFormProblems, UserFormValues } from "../types";
import { checkUserForm, emptyUserForm, PROJECT_FIELDS } from "../utils";
import UserFormFields from "./UserFormFields";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  projects: { options: { id: number; name: string | null }[] | null; failure: ApiFailure | null };
  /** The project chosen at first: the sign-in project for a user who can't pick one. */
  defaultProjectId: string;
  /** Resolves true once the user is saved. */
  onSave: (values: UserFormValues) => Promise<boolean>;
  saving: boolean;
  failure: ApiFailure | null;
  onClose: () => void;
};

export default function InviteUserModal({ apiBaseUrl, portalBaseUrl, projects, defaultProjectId, onSave, saving, failure, onClose }: Props) {
  const t = useTranslations("UsersPermissions.inviteModal");
  const tf = useTranslations("UsersPermissions.userForm");
  const [values, setValues] = useState<UserFormValues>(() => emptyUserForm(defaultProjectId));
  const [problems, setProblems] = useState<UserFormProblems>({});
  const projectId = values.projectId ? Number(values.projectId) : null;
  const { roles, lookups } = useUserFormOptions({ apiBaseUrl, portalBaseUrl }, projectId);

  function change(field: UserFormField, value: string) {
    setValues((previous) => {
      const next = { ...previous, [field]: value };
      // A role, department and position belong to one project.
      if (field === "projectId") for (const owned of PROJECT_FIELDS) next[owned] = "";
      return next;
    });
    setProblems((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  async function handleSave() {
    const found = checkUserForm(values, "invite");
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    if (!(await onSave(values))) return;
    toast.success(t("invitationSent"));
    onClose();
  }

  return (
    <ModalWrapper onClose={onClose} width="max-w-[520px]" labelledBy="invite-user-title">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
        <h2 id="invite-user-title" className="text-[15px] font-bold text-gray-900">{t("title")}</h2>
        <CloseButton onClick={onClose} label={t("cancel")} />
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-5">
        <UserFormFields
          mode="invite"
          values={values}
          onChange={change}
          problems={problems}
          disabled={saving}
          projects={projects}
          roles={roles.data}
          lookups={lookups.data}
        />
        <p className="text-[10px] text-gray-500">{tf("passwordMailed")}</p>
        {projects.failure && <ApiFailureNotice failure={projects.failure} />}
        {roles.failure && <ApiFailureNotice failure={roles.failure} onRetry={roles.reload} />}
        {lookups.failure && <ApiFailureNotice failure={lookups.failure} onRetry={lookups.reload} />}
        {failure && <ApiFailureNotice failure={failure} />}
      </div>

      <ModalFooter
        onCancel={onClose}
        onConfirm={() => void handleSave()}
        cancelLabel={t("cancel")}
        confirmLabel={saving ? tf("saving") : t("sendInvitation")}
        confirmDisabled={saving}
      />
    </ModalWrapper>
  );
}
