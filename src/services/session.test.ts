import { afterEach, describe, expect, it, vi } from "vitest";
import { signOut } from "./session";

const answer = (statusCode: number, message_code: string) =>
  vi.fn(async () => Response.json({ result: { message: "", message_code }, success: statusCode < 400, statusCode }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("signOut", () => {
  it("asks the API to end the session, with its cookie", async () => {
    const fetchMock = answer(201, "LOGGED_OUT_SUCCESSFULLY");
    vi.stubGlobal("fetch", fetchMock);
    await expect(signOut("https://api.test/admin", "en")).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.test/admin/auth/logout",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
  });

  it("counts a session that had already ended as signed out", async () => {
    vi.stubGlobal("fetch", answer(401, "AUTH_INVALID_CREDENTIALS"));
    await expect(signOut("https://api.test/admin", "en")).resolves.toBe(true);
  });

  it("doesn't claim it when the API refuses or can't be reached", async () => {
    vi.stubGlobal("fetch", answer(500, "INTERNAL"));
    await expect(signOut("https://api.test/admin", "en")).resolves.toBe(false);
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    await expect(signOut("https://api.test/admin", "en")).resolves.toBe(false);
  });
});
