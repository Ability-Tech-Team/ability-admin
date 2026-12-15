"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useDropdownMenu } from "@/src/hooks/useDropdownMenu";
import { buildPortalSignInUrl } from "@/src/lib/portal";
import { clearScope } from "@/src/lib/projectScope";
import { signOut } from "@/src/services/session";
import { ChevronDownIcon, LogOutIcon } from "./icons/NavbarIcons";

type Props = {
  userName: string;
  userRole: string | null;
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/** Up to two initials from the name's first words, e.g. "Test User" → "TU". */
function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
}

/** Who is signed in, and signing out: the API ends the session, then the Portal's sign-in opens. */
export default function UserMenu({ userName, userRole, apiBaseUrl, portalBaseUrl }: Props) {
  const t = useTranslations("Navbar");
  const locale = useLocale();
  const { open, setOpen, ref } = useDropdownMenu();
  const [leaving, setLeaving] = useState(false);

  async function logOut() {
    if (leaving) return;
    setLeaving(true);
    // Best effort, as in Ability CRM: without the API, the user still leaves the app.
    const ended = apiBaseUrl ? await signOut(apiBaseUrl, locale) : false;
    clearScope();
    const home = `${window.location.origin}/${locale}`;
    window.location.replace(
      portalBaseUrl ? buildPortalSignInUrl(portalBaseUrl, locale, home, ended ? "signed-out" : undefined) : home,
    );
  }

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={userRole ? `${userName}, ${userRole}` : userName}
        className="flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-gray-50 transition-colors"
      >
        <div
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white"
        >
          {initialsOf(userName)}
        </div>
        <div className="hidden sm:flex flex-col items-start whitespace-nowrap">
          <bdi className="text-[12px] font-semibold text-gray-800 leading-tight">
            {userName}
          </bdi>
          {userRole ? (
            <bdi className="text-[10px] text-gray-400 leading-tight">{userRole}</bdi>
          ) : null}
        </div>
        <ChevronDownIcon className="h-3 w-3 text-gray-400" />
      </button>

      {open && (
        <div className="absolute end-0 top-full z-20 mt-1 min-w-[160px] rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          <button
            type="button"
            onClick={() => void logOut()}
            disabled={leaving}
            className="flex w-full items-center gap-2 px-3 py-2 text-start text-[12px] font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            <LogOutIcon className="h-3.5 w-3.5 rtl:-scale-x-100" />
            {leaving ? t("loggingOut") : t("logOut")}
          </button>
        </div>
      )}
    </div>
  );
}
