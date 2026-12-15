"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/src/i18n/navigation";
import { routing } from "@/src/i18n/routing";
import { BellIcon, LifeBuoyIcon } from "./icons/NavbarIcons";
import ContactSupportModal from "./ContactSupportModal";
import ProjectSwitcher from "./ProjectSwitcher";
import UserMenu from "./UserMenu";

type NavbarProps = {
  /** The signed-in user, from the Portal's session cookie. */
  userName: string;
  userRole: string | null;
  /** A count from the API (none yet); never a made-up number. */
  notificationCount?: number;
  /** Ability Portal home URL, to go back to the portal. */
  portalHomeUrl?: string | null;
  /** Ability Portal itself, for signing in again when the API says the session ended. */
  portalBaseUrl?: string | null;
  /** Where the browser calls the Community Admin API (`browserApiBaseUrl`), or null when the sign-in names none this app trusts. */
  apiBaseUrl?: string | null;
};

export default function Navbar({
  userName,
  userRole,
  notificationCount = 0,
  portalHomeUrl,
  portalBaseUrl = null,
  apiBaseUrl = null,
}: NavbarProps) {
  const t = useTranslations("Navbar");
  const locale = useLocale();
  const pathname = usePathname();
  const [isSupportOpen, setIsSupportOpen] = useState(false);

  const otherLocales = routing.locales.filter((l) => l !== locale);

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-4 bg-white px-4 shadow-sm">
      <ProjectSwitcher />

      {/* Spacer */}
      <div className="flex-1" />

      {/* End side */}
      <div className="flex items-center gap-4">
        {/* Back to Portal */}
        {portalHomeUrl && (
          <a
            href={portalHomeUrl}
            className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-[11px] font-medium text-gray-500 hover:bg-blue-50 hover:border-blue-400 hover:text-blue-600 transition-colors"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5 rtl:rotate-180" />
            <span className="hidden sm:inline whitespace-nowrap">{t("backToPortal")}</span>
          </a>
        )}

        {/* Locale switcher: the same page in the other language */}
        <div className="flex items-center overflow-hidden rounded-lg border border-gray-200">
          <span className="px-2.5 py-1 text-[11px] font-semibold text-gray-500 uppercase bg-white">
            {locale}
          </span>
          {otherLocales.map((l) => (
            <Link
              key={l}
              href={pathname}
              locale={l}
              lang={l}
              className="px-2.5 py-1 text-[11px] font-semibold text-gray-400 uppercase border-s border-gray-200 hover:bg-blue-50 transition-colors"
            >
              {l}
            </Link>
          ))}
        </div>

        {/* Contact support */}
        <button
          type="button"
          onClick={() => setIsSupportOpen(true)}
          aria-haspopup="dialog"
          title={t("contactSupport")}
          className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-[11px] font-medium text-gray-500 hover:bg-blue-50 hover:border-blue-400 hover:text-blue-600 transition-colors"
        >
          <LifeBuoyIcon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline whitespace-nowrap">{t("contactSupport")}</span>
          <span className="sr-only sm:hidden">{t("contactSupport")}</span>
        </button>

        {/* Notifications */}
        <button
          type="button"
          aria-label={t("notifications")}
          title={t("notifications")}
          className="relative p-1.5 rounded-full hover:bg-gray-100 transition-colors"
        >
          <BellIcon className="h-5 w-5 text-gray-500" />
          {notificationCount > 0 && (
            <span className="absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white">
              {notificationCount}
            </span>
          )}
        </button>

        {/* Divider */}
        <div className="h-8 w-px bg-gray-200" />

        {/* User */}
        <UserMenu userName={userName} userRole={userRole} apiBaseUrl={apiBaseUrl} portalBaseUrl={portalBaseUrl} />
      </div>

      {/* In <body>: the sticky header's stacking context would put the menu above it. */}
      {isSupportOpen
        ? createPortal(
            <ContactSupportModal
              onClose={() => setIsSupportOpen(false)}
              apiBaseUrl={apiBaseUrl}
              portalBaseUrl={portalBaseUrl}
            />,
            document.body,
          )
        : null}
    </header>
  );
}

function ArrowLeftIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </svg>
  );
}
