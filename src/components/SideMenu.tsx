"use client";

import Image from "next/image";
import { useMemo, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/src/i18n/navigation";
import {
  parseExpandedKeys,
  readExpandedServerSnapshot,
  readExpandedSnapshot,
  subscribeToExpanded,
  writeExpandedKeys,
} from "@/src/lib/sideMenuExpanded";
import { menuItems } from "@/src/lib/sideMenuItems";
import { formatBadge } from "@/src/lib/sideMenuCounts";
import { useSideMenuCounts } from "@/src/hooks/useSideMenuCounts";
import { ChevronIcon, CollapseIcon } from "./icons/SideMenuIcons";

type SideMenuProps = {
  notificationCount?: number;
  /** Where the browser calls the API (`browserApiBaseUrl`), for the badges' counts; null shows none. */
  apiBaseUrl?: string | null;
};

/** Narrow screens start with the menu collapsed to its icons. */
const NARROW_SCREEN = "(max-width: 767px)";

function subscribeToNarrowScreen(onChange: () => void) {
  const query = window.matchMedia(NARROW_SCREEN);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export default function SideMenu({ notificationCount = 0, apiBaseUrl = null }: SideMenuProps) {
  const t = useTranslations("SideMenu");
  const counts = useSideMenuCounts(apiBaseUrl);
  const pathname = usePathname();
  // The server renders the menu open; the browser then follows the screen
  // width until the user collapses or opens it.
  const isNarrowScreen = useSyncExternalStore(
    subscribeToNarrowScreen,
    () => window.matchMedia(NARROW_SCREEN).matches,
    () => false,
  );
  const [userCollapsed, setUserCollapsed] = useState<boolean | null>(null);
  const collapsed = userCollapsed ?? isNarrowScreen;
  // Open on a narrow screen, the menu covers the page instead of pushing it
  // sideways; a placeholder keeps the collapsed width in the layout.
  const overlay = isNarrowScreen && !collapsed;
  // The open groups, remembered in this browser (src/lib/sideMenuExpanded.ts).
  const expandedValue = useSyncExternalStore(
    subscribeToExpanded,
    readExpandedSnapshot,
    readExpandedServerSnapshot,
  );
  const expandedKeys = useMemo(
    () => parseExpandedKeys(expandedValue),
    [expandedValue],
  );

  function toggleExpand(key: string) {
    const next = new Set(expandedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    writeExpandedKeys(next);
  }

  function isActive(href: string) {
    if (href === "#") return false;
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  const parentClass = (active: boolean) =>
    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors w-full ${
      active
        ? "bg-castello-brown text-white [&_svg]:text-gold-600 [&_svg]:stroke-gold-600"
        : "text-white/60 hover:text-white [&_svg]:text-white/60 [&_svg]:stroke-white/60 hover:[&_svg]:text-white hover:[&_svg]:stroke-white"
    }`;

  const childClass =
    "flex items-center gap-2 rounded-lg py-1.5 text-[12px] font-semibold transition-colors w-full ps-10";

  return (
    <>
      {overlay && <div aria-hidden="true" className="w-[72px] shrink-0" />}
      <aside
        onClick={collapsed ? () => setUserCollapsed(false) : undefined}
        className={`${overlay ? "fixed inset-y-0 start-0 z-30 shadow-2xl" : "sticky top-0"} h-screen shrink-0 bg-castello-dark text-white flex flex-col transition-[width] duration-300 overflow-hidden ${
          collapsed ? "w-[72px] cursor-pointer" : "w-[250px]"
        }`}
      >

        {/* Logo: Castello Development's shield, with its name when open */}
        <div className="flex items-center gap-3 px-4 py-5 ps-5">
          {collapsed ? (
            <Image
              src="/brand/castello-mark.png"
              alt="Castello Development"
              width={206}
              height={226}
              className="h-9 w-auto shrink-0 object-contain"
            />
          ) : (
            <Image
              src="/brand/castello-logo.png"
              alt="Castello Development"
              width={282}
              height={94}
              className="h-10 w-auto shrink-0 object-contain"
            />
          )}
          {!collapsed && (
            <span className="text-xs font-semibold leading-tight whitespace-nowrap">
              {t("adminPanel")}
            </span>
          )}
        </div>

        {/* Nav items */}
        <div className="border-t border-white/10 mx-3" />
        <nav
          aria-label={t("adminPanel")}
          className="flex-1 flex flex-col gap-0.5 px-3 pt-2 overflow-y-auto overflow-x-hidden side-menu-scroll"
        >
          {menuItems.map((item) => {
            const active = isActive(item.href);
            const hasChildren = item.children && item.children.length > 0;
            const expanded = expandedKeys.has(item.key);
            const Icon = item.icon;
            // Icon-only while collapsed: the label moves to the accessible
            // name and the tooltip.
            const collapsedLabel = collapsed ? t(item.key) : undefined;

            /* --- Parent with children (expandable) --- */
            if (hasChildren) {
              return (
                <div key={item.key}>
                  <button
                    type="button"
                    onClick={() => toggleExpand(item.key)}
                    aria-expanded={collapsed ? undefined : expanded}
                    aria-label={collapsedLabel}
                    title={collapsedLabel}
                    className={parentClass(active)}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="flex-1 text-start whitespace-nowrap overflow-hidden text-ellipsis">
                          {t(item.key)}
                        </span>
                        <ChevronIcon open={expanded} />
                      </>
                    )}
                  </button>

                  {/* Sub-items */}
                  {expanded && !collapsed && (
                    <div className="flex flex-col gap-0.5 mt-0.5">
                      {item.children!.map((child) => {
                        const childActive = isActive(child.href);
                        const badge = child.badge ? formatBadge(counts[child.badge]) : null;
                        const childContent = (
                          <>
                            <child.icon className="h-3 w-3 shrink-0" />
                            <span className={`flex-1 whitespace-nowrap overflow-hidden text-ellipsis transition-colors ${childActive ? "text-white" : "text-white/60 group-hover:text-white"}`}>
                              {t(child.key)}
                            </span>
                            {badge && (
                              <span className="ms-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold leading-none text-white">
                                {badge}
                              </span>
                            )}
                          </>
                        );

                        if (child.href === "#") {
                          return (
                            <span
                              key={child.key}
                              className={`${childClass} group`}
                              aria-disabled="true"
                            >
                              {childContent}
                            </span>
                          );
                        }

                        return (
                          <Link
                            key={child.key}
                            href={child.href}
                            aria-current={childActive ? "page" : undefined}
                            className={`${childClass} group ${childActive ? "bg-castello-brown/50" : ""}`}
                          >
                            {childContent}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            /* --- Leaf item (link or placeholder) --- */
            const label = (
              <>
                <span className="relative">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.key === "notifications" && notificationCount > 0 && (
                    <span className="absolute -top-1.5 -end-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold leading-none text-white">
                      {notificationCount}
                    </span>
                  )}
                </span>
                {!collapsed && (
                  <span className="whitespace-nowrap overflow-hidden text-ellipsis">
                    {t(item.key)}
                  </span>
                )}
              </>
            );

            if (item.href === "#") {
              return (
                <span
                  key={item.key}
                  className={parentClass(active)}
                  aria-disabled="true"
                  aria-label={collapsedLabel}
                  title={collapsedLabel}
                >
                  {label}
                </span>
              );
            }

            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={collapsedLabel}
                title={collapsedLabel}
                className={parentClass(active)}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Collapse toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setUserCollapsed(!collapsed);
          }}
          aria-label={collapsed ? t("expand") : undefined}
          title={collapsed ? t("expand") : undefined}
          className="flex items-center gap-1.5 px-4 py-3 text-[11px] text-white/40 hover:text-white transition-colors"
        >
          <CollapseIcon collapsed={collapsed} size="small" />
          {!collapsed && (
            <span className="whitespace-nowrap">{t("collapse")}</span>
          )}
        </button>
      </aside>
    </>
  );
}
