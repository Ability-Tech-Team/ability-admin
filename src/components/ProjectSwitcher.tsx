"use client";

import { useTranslations } from "next-intl";
import { useProjectScope } from "@/src/components/ProjectScope";
import { useDropdownMenu } from "@/src/hooks/useDropdownMenu";
import type { ScopeProject } from "@/src/lib/projectScope";
import { CalendarIcon, ChevronDownIcon } from "./icons/NavbarIcons";

/**
 * The top bar's project: the Super Admin chooses every project or one, and everyone else sees
 * the one they work in. Every page shows what is chosen here.
 */
export default function ProjectSwitcher() {
  const t = useTranslations("Navbar");
  const { project, projects, locked, loading, failure, reload, choose } = useProjectScope();
  const { open, setOpen, ref } = useDropdownMenu();

  function pick(next: ScopeProject | null) {
    choose(next);
    setOpen(false);
  }

  const optionClass = (selected: boolean) =>
    `block w-full truncate px-3 py-1.5 text-start text-[12px] hover:bg-gray-50 ${
      selected ? "font-semibold text-blue-600" : "text-gray-700"
    }`;

  return (
    <div className="relative min-w-0 max-sm:shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={locked}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t("project", { name: project?.name ?? t("allProjects") })}
        className="flex max-w-full items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-[13px] font-medium text-gray-600 enabled:hover:bg-blue-50 enabled:hover:border-blue-400 transition-colors"
      >
        <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-blue-500" />
        <bdi className="hidden max-w-[220px] truncate whitespace-nowrap sm:inline-block">{project?.name ?? t("allProjects")}</bdi>
        {!locked && <ChevronDownIcon className="h-3 w-3 shrink-0 text-gray-400" />}
      </button>

      {open && (
        <div className="absolute start-0 top-full z-20 mt-1 max-h-80 w-max min-w-full max-w-[280px] overflow-y-auto rounded-lg border border-gray-200 bg-white py-2 shadow-lg">
          {projects ? (
            <>
              <button type="button" aria-pressed={project === null} onClick={() => pick(null)} className={optionClass(project === null)}>
                {t("allProjects")}
              </button>
              {projects.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={project?.id === option.id}
                  onClick={() => pick(option)}
                  className={optionClass(project?.id === option.id)}
                >
                  <bdi>{option.name}</bdi>
                </button>
              ))}
            </>
          ) : loading ? (
            <p className="px-3 py-1.5 text-[12px] text-gray-400">{t("projectsLoading")}</p>
          ) : failure ? (
            <div className="flex flex-col items-start gap-1.5 px-3 py-1.5 text-[12px] text-gray-500" role="alert">
              {t("projectsFailed")}
              <button type="button" onClick={reload} className="font-semibold text-blue-600 hover:underline">
                {t("retry")}
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
