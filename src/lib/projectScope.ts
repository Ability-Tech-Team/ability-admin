import type { ProjectChoices, ProjectOption } from "@/src/services/projects";
import type { SessionDetails } from "./sessionDetails";

/**
 * Which project the top bar shows: every project (null) or one. Remembered in this tab only, so
 * a reload or the other language keeps it; storage must never break the page, so a bad or
 * blocked value reads as "not chosen yet", and is then remembered in memory.
 */
const SCOPE_KEY = "projectScope";
const SCOPE_EVENT = "projectScope:changed";

export type ScopeProject = Pick<ProjectOption, "id" | "name">;

/** A choice belongs to a user in a client's API, independent of display names and language. */
export function projectScopeOwner(session: SessionDetails | null): string {
  return JSON.stringify([session?.apiUrl ?? null, session?.userName ?? null, session?.project?.id ?? null]);
}

/** Once storage has refused a read or write; null before. */
let memoryFallback: string | null = null;

export function subscribeToScope(onChange: () => void): () => void {
  window.addEventListener(SCOPE_EVENT, onChange);
  return () => window.removeEventListener(SCOPE_EVENT, onChange);
}

/** The stored value, a string so `useSyncExternalStore` compares it by value. */
export function readScopeSnapshot(): string {
  if (memoryFallback !== null) return memoryFallback;
  try {
    return window.sessionStorage.getItem(SCOPE_KEY) ?? "";
  } catch {
    memoryFallback = "";
    return memoryFallback;
  }
}

/** The server doesn't know what was chosen. */
export function readScopeServerSnapshot(): string {
  return "";
}

function write(value: string): void {
  if (memoryFallback === null) {
    try {
      window.sessionStorage.setItem(SCOPE_KEY, value);
    } catch {
      memoryFallback = value;
    }
  } else {
    memoryFallback = value;
  }
  window.dispatchEvent(new Event(SCOPE_EVENT));
}

/** `owner` is who chose it: another user signing in on this tab doesn't inherit the choice. */
export function writeScope(owner: string, project: ScopeProject | null): void {
  write(JSON.stringify({ owner, project: project && { id: project.id, name: project.name } }));
}

/** Forgets the choice (signing out). */
export function clearScope(): void {
  write("");
}

/** What `owner` chose before: null for every project, undefined when nothing is remembered. */
export function parseScope(value: string, owner: string): ScopeProject | null | undefined {
  if (!value) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return undefined;
  }
  if (typeof parsed !== "object" || parsed === null) return undefined;
  const { owner: savedOwner, project } = parsed as { owner?: unknown; project?: unknown };
  if (savedOwner !== owner) return undefined;
  if (project === null) return null;
  if (typeof project !== "object" || project === undefined) return undefined;
  const { id, name } = project as { id?: unknown; name?: unknown };
  return typeof id === "number" && Number.isInteger(id) && id > 0 && typeof name === "string" ? { id, name } : undefined;
}

/**
 * The project to show. Once the choices have loaded they decide: the only project for someone
 * who can't pick one, or the remembered project while it is still offered. Until then (or when
 * they can't load) the remembered one stands, and `ready` is false when there is none, so the
 * pages don't load every project first and one project right after.
 */
export function resolveScope(
  choices: ProjectChoices | null,
  remembered: ScopeProject | null | undefined,
  failed: boolean,
): { project: ScopeProject | null; ready: boolean } {
  if (choices?.ownProject) return { project: choices.ownProject, ready: true };
  if (choices) {
    return { project: choices.projects.find((option) => option.id === remembered?.id) ?? null, ready: true };
  }
  return { project: remembered ?? null, ready: remembered !== undefined || failed };
}
