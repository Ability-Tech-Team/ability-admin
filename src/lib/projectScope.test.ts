import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectChoices } from "@/src/services/projects";
import type { SessionDetails } from "./sessionDetails";
import { parseScope, projectScopeOwner, resolveScope } from "./projectScope";

type Storage = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void };

function stubWindow(storage: Storage) {
  const events = new EventTarget();
  vi.stubGlobal("window", {
    sessionStorage: storage,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  });
}

const blocked = () => {
  throw new DOMException("The operation is insecure.", "SecurityError");
};

// The module remembers a storage refusal, so each test loads it afresh.
beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("remembering the project", () => {
  it("isolates choices between clients and users with the same display name, and keeps them across languages", () => {
    const session: SessionDetails = {
      userName: "alex.one",
      fullName: "Alex Smith",
      roleName: "Admin",
      apiUrl: "https://client-one.example/admin",
      project: { id: 7, name: "Palm" },
      platforms: ["community-admin"],
    };
    const saved = JSON.stringify({ owner: projectScopeOwner(session), project: { id: 8, name: "Marina" } });
    expect(parseScope(saved, projectScopeOwner({ ...session, userName: "alex.two" }))).toBeUndefined();
    expect(parseScope(saved, projectScopeOwner({ ...session, apiUrl: "https://client-two.example/admin" }))).toBeUndefined();
    expect(parseScope(saved, projectScopeOwner({ ...session, roleName: "مدير", project: { id: 7, name: "بالم" } })))
      .toEqual({ id: 8, name: "Marina" });
  });

  it("keeps what one user chose and tells the page", async () => {
    const values = new Map<string, string>();
    stubWindow({ getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) });
    const scope = await import("./projectScope");
    const changed = vi.fn();
    scope.subscribeToScope(changed);
    scope.writeScope("sara", { id: 7, name: "Palm" });
    expect(changed).toHaveBeenCalledOnce();
    expect(scope.parseScope(scope.readScopeSnapshot(), "sara")).toEqual({ id: 7, name: "Palm" });
    // Another user on the same tab starts again.
    expect(scope.parseScope(scope.readScopeSnapshot(), "omar")).toBeUndefined();
    scope.writeScope("sara", null);
    expect(scope.parseScope(scope.readScopeSnapshot(), "sara")).toBeNull();
    scope.clearScope();
    expect(scope.parseScope(scope.readScopeSnapshot(), "sara")).toBeUndefined();
  });

  it("works in memory when storage is blocked", async () => {
    stubWindow({ getItem: blocked, setItem: blocked });
    const scope = await import("./projectScope");
    expect(scope.readScopeSnapshot()).toBe("");
    scope.writeScope("sara", { id: 7, name: "Palm" });
    expect(scope.parseScope(scope.readScopeSnapshot(), "sara")).toEqual({ id: 7, name: "Palm" });
  });

  it("ignores anything it didn't write", () => {
    for (const value of ["nonsense", "null", "7", "[]", '{"owner":"sara"}', '{"owner":"sara","project":{"id":"7","name":"Palm"}}', '{"owner":"sara","project":{"id":0,"name":"x"}}']) {
      expect(parseScope(value, "sara")).toBeUndefined();
    }
  });
});

describe("resolveScope", () => {
  const palm = { id: 7, name: "Palm", active: true };
  const marina = { id: 8, name: "Marina", active: true };
  const everyProject: ProjectChoices = { projects: [palm, marina], ownProject: null };

  it("shows every project until the Super Admin chooses one", () => {
    expect(resolveScope(everyProject, undefined, false)).toEqual({ project: null, ready: true });
    expect(resolveScope(everyProject, null, false)).toEqual({ project: null, ready: true });
    expect(resolveScope(everyProject, { id: 8, name: "old name" }, false)).toEqual({ project: marina, ready: true });
  });

  it("drops a project that is no longer offered", () => {
    expect(resolveScope(everyProject, { id: 99, name: "Gone" }, false)).toEqual({ project: null, ready: true });
  });

  it("keeps anyone else in their own project, whatever is remembered", () => {
    const own: ProjectChoices = { projects: [palm], ownProject: palm };
    expect(resolveScope(own, { id: 8, name: "Marina" }, false)).toEqual({ project: palm, ready: true });
  });

  it("waits for the choices only when nothing is remembered", () => {
    expect(resolveScope(null, undefined, false)).toEqual({ project: null, ready: false });
    expect(resolveScope(null, null, false)).toEqual({ project: null, ready: true });
    expect(resolveScope(null, { id: 7, name: "Palm" }, false)).toEqual({ project: { id: 7, name: "Palm" }, ready: true });
    expect(resolveScope(null, undefined, true)).toEqual({ project: null, ready: true });
  });
});
