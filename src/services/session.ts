import { ApiError, apiPost } from "@/src/lib/apiClient";

/**
 * Ends the session (`POST /admin/auth/logout`): only the server can clear the HttpOnly
 * `access_token` cookie. Resolves true once there is no session, including one that had already
 * ended; false when the API couldn't be reached or refused.
 */
export async function signOut(apiBaseUrl: string, locale: string): Promise<boolean> {
  try {
    await apiPost(apiBaseUrl, "/auth/logout", {}, { locale });
    return true;
  } catch (error) {
    return error instanceof ApiError && error.kind === "session_ended";
  }
}
