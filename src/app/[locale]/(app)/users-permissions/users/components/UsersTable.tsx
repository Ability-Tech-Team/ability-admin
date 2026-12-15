"use client";

import { useLocale, useTranslations } from "next-intl";
import ToggleSwitch from "@/src/components/ToggleSwitch";
import type { User } from "../types";
import { badgeColor, formatLastLogin, initials } from "../utils";

type Props = {
  users: User[];
  loading: boolean;
  /** True while a status switch saves: the switches wait for it. */
  savingStatus: boolean;
  onEdit: (user: User) => void;
  onSetActive: (user: User, active: boolean) => void;
  footer: React.ReactNode;
};

const headClass = "px-4 py-2.5 text-start text-[10px] font-semibold uppercase tracking-wider text-gray-400";

export default function UsersTable({ users, loading, savingStatus, onEdit, onSetActive, footer }: Props) {
  const t = useTranslations("UsersPermissions");
  const locale = useLocale();

  return (
    <div className="mx-5 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
      <table className="w-full text-start">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/60">
            <th className={headClass}>{t("columns.user")}</th>
            <th className={headClass}>{t("columns.role")}</th>
            <th className={headClass}>{t("columns.projectAccess")}</th>
            <th className={headClass}>{t("columns.lastLogin")}</th>
            <th className={headClass}>{t("columns.status")}</th>
            <th className={headClass} />
          </tr>
        </thead>
        <tbody>
          {users.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-10 text-center text-[11px] text-gray-400" aria-live="polite">
                {loading ? t("loading") : t("empty")}
              </td>
            </tr>
          )}
          {users.map((u) => (
            <tr key={u.id} className="border-b border-gray-50 last:border-b-0 hover:bg-gray-50/40 transition-colors">
              {/* User */}
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${badgeColor(u.id)}`}
                  >
                    {initials(u.fullName || u.userName)}
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-gray-900">{u.fullName || u.userName}</div>
                    <div className="text-[10px] text-gray-400">{u.email ?? u.userName}</div>
                  </div>
                </div>
              </td>

              {/* Role */}
              <td className="px-4 py-3">
                {u.roleName ? (
                  <span className="inline-block rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-medium text-blue-600">
                    {u.roleName}
                  </span>
                ) : (
                  <span className="text-[11px] text-gray-400">{t("noRole")}</span>
                )}
              </td>

              {/* Project Access */}
              <td className="px-4 py-3 text-[11px] text-gray-600">{u.projectName ?? "—"}</td>

              {/* Last Login */}
              <td className="px-4 py-3 text-[11px] text-gray-500">
                {u.lastLogin ? formatLastLogin(u.lastLogin, locale) : t("neverSignedIn")}
              </td>

              {/* Status toggle: off locks the user out */}
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <ToggleSwitch
                    checked={u.active}
                    onChange={(active) => onSetActive(u, active)}
                    disabled={savingStatus}
                    label={t("columns.status")}
                  />
                  <span className={`text-[11px] font-medium ${u.active ? "text-gray-700" : "text-gray-400"}`}>
                    {u.active ? t("statuses.active") : t("statuses.inactive")}
                  </span>
                </div>
              </td>

              {/* Actions */}
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(u)}
                    className="text-[11px] font-medium text-gray-600 hover:bg-gray-100 rounded-md px-2 py-1 transition-colors"
                  >
                    {t("edit")}
                  </button>
                  <button
                    type="button"
                    disabled
                    title={t("notAvailableYet")}
                    aria-label={t("notAvailableYet")}
                    className="text-gray-400 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Footer */}
      <div className="border-t border-gray-100 px-4">{footer}</div>
    </div>
  );
}
