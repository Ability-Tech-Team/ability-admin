"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import type { ApiFailure } from "@/src/lib/apiFailure";
import {
  parseScope,
  readScopeServerSnapshot,
  readScopeSnapshot,
  resolveScope,
  subscribeToScope,
  writeScope,
  type ScopeProject,
} from "@/src/lib/projectScope";
import type { SessionDetails } from "@/src/lib/sessionDetails";
import { fetchProjectChoices, type ProjectOption } from "@/src/services/projects";

export type ProjectScopeValue = {
  /** The project the user signed in to; null when the sign-in names none. */
  sessionProject: SessionDetails["project"];
  /** The project every page shows; null for every project. */
  project: ScopeProject | null;
  /** False until `project` is known; nothing project-related loads before. */
  ready: boolean;
  /** The active projects to pick from; null until they load. */
  projects: ProjectOption[] | null;
  /** True for a user who works in one project and can't pick another. */
  locked: boolean;
  loading: boolean;
  failure: ApiFailure | null;
  reload: () => void;
  choose: (project: ScopeProject | null) => void;
};

const ProjectScopeContext = createContext<ProjectScopeValue | null>(null);

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  sessionProject: SessionDetails["project"];
  /** Who is signed in, so the remembered project isn't another user's. */
  owner: string;
  children: React.ReactNode;
};

/**
 * The project chosen in the top bar, for the whole app: every project for the Super Admin until
 * they choose one, and the sign-in project for anyone else. Display only: the API checks the
 * project on every request.
 */
export default function ProjectScopeProvider({ apiBaseUrl, portalBaseUrl, sessionProject, owner, children }: Props) {
  const { data, loading, failure, reload } = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `project-scope|${sessionProject?.id ?? ""}`,
    load: ({ apiBaseUrl: base, locale }) => fetchProjectChoices(base, { activeOnly: true, sessionProject }, locale),
  });

  const stored = useSyncExternalStore(subscribeToScope, readScopeSnapshot, readScopeServerSnapshot);
  const remembered = useMemo(() => parseScope(stored, owner), [stored, owner]);
  const { project, ready } = resolveScope(data, remembered, failure !== null);
  const choose = useCallback((next: ScopeProject | null) => writeScope(owner, next), [owner]);

  // Remember what the choices decided, so the next load starts from it.
  const id = project?.id ?? null;
  const name = project?.name ?? null;
  const loaded = data !== null;
  useEffect(() => {
    if (!loaded) return;
    const next = id !== null && name !== null ? { id, name } : null;
    if (remembered === undefined || remembered?.id !== next?.id || remembered?.name !== next?.name) writeScope(owner, next);
  }, [loaded, id, name, remembered, owner]);

  const value = useMemo<ProjectScopeValue>(
    () => ({
      sessionProject,
      project: id !== null && name !== null ? { id, name } : null,
      ready,
      projects: data?.projects ?? null,
      locked: Boolean(data?.ownProject),
      loading,
      failure,
      reload,
      choose,
    }),
    [sessionProject, id, name, ready, data, loading, failure, reload, choose],
  );

  return <ProjectScopeContext.Provider value={value}>{children}</ProjectScopeContext.Provider>;
}

const NO_SCOPE: ProjectScopeValue = {
  sessionProject: null,
  project: null,
  ready: true,
  projects: null,
  locked: false,
  loading: false,
  failure: null,
  reload: () => {},
  choose: () => {},
};

export function useProjectScope(): ProjectScopeValue {
  return useContext(ProjectScopeContext) ?? NO_SCOPE;
}

/** The chosen project's id; null for every project. */
export function useScopeProjectId(): number | null {
  return useProjectScope().project?.id ?? null;
}

/**
 * A page that shows one project's (or every project's) data. Choosing another project starts it
 * again: first page, no filters, nothing open.
 */
export function ProjectScopedContent({ children }: { children: React.ReactNode }) {
  const { project, ready } = useProjectScope();
  return ready ? <Fragment key={project?.id ?? "all"}>{children}</Fragment> : null;
}
