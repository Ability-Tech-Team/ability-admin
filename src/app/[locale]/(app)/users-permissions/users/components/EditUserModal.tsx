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
import type { User, UserFormField, UserFormProblems, UserFormValues } from "../types";
import { checkUserForm, userForm } from "../utils";
import UserFormFields from "./UserFormFields";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  user: User;
  /** The user's own project, shown but not changed: the edit's lists come from it. */
  project: { id: number; name: string | null } | null;
  /** Resolves true once the changes are saved. */
  onSave: (values: UserFormValues) => Promise<boolean>;
  saving: boolean;
  failure: ApiFailure | null;
  onClose: () => void;
};

export default function EditUserModal({ apiBaseUrl, portalBaseUrl, user, project, onSave, saving, failure, onClose }: Props) {
  const t = useTranslations("UsersPermissions.editModal");
  const tf = useTranslations("UsersPermissions.userForm");
  const [values, setValues] = useState<UserFormValues>(() => ({
    ...userForm(user),
    projectId: project ? String(project.id) : "",
  }));
  const [problems, setProblems] = useState<UserFormProblems>({});
  const { roles, lookups } = useUserFormOptions({ apiBaseUrl, portalBaseUrl }, project?.id ?? null);

  function change(field: UserFormField, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setProblems((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  async function handleSave() {
    const found = checkUserForm(values, "edit");
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    if (!(await onSave(values))) return;
    toast.success(t("userUpdated"));
    onClose();
  }

  return (
    <ModalWrapper onClose={onClose} width="max-w-[520px]" labelledBy="edit-user-title">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
        <h2 id="edit-user-title" className="text-[15px] font-bold text-gray-900">{t("title")}</h2>
        <CloseButton onClick={onClose} label={t("cancel")} />
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-5">
        <UserFormFields
          mode="edit"
          values={values}
          onChange={change}
          problems={problems}
          disabled={saving}
          projects={{ options: project ? [project] : [] }}
          roles={roles.data}
          lookups={lookups.data}
        />
        {roles.failure && <ApiFailureNotice failure={roles.failure} onRetry={roles.reload} />}
        {lookups.failure && <ApiFailureNotice failure={lookups.failure} onRetry={lookups.reload} />}
        {failure && <ApiFailureNotice failure={failure} />}
      </div>

      <ModalFooter
        onCancel={onClose}
        onConfirm={() => void handleSave()}
        cancelLabel={t("cancel")}
        confirmLabel={saving ? tf("saving") : t("saveChanges")}
        confirmDisabled={saving}
      />
    </ModalWrapper>
  );
}
