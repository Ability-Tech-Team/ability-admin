import { parseAllowedBaseUrls } from "./baseUrl";

/**
 * Local development only (`next dev`): the browser calls the Community Admin
 * API through this app's own address, and Next.js forwards each call to the
 * API (`rewrites` in next.config.ts). Adapted from Ability CRM's
 * `src/lib/devApiProxy.ts` (2026-11-11).
 *
 * Without it, local runs can't work. The API's CORS lists only the deployed
 * sites, and the backend's `access_token` cookie belongs to the API's host,
 * out of reach of a page on `localhost`. Through the proxies (the Portal
 * signs in through its own), the browser stores the cookie for `localhost`,
 * where this app receives it.
 *
 * `next build` and `next start` have no rewrites: deployed, the browser calls
 * the API directly.
 */
export const DEV_API_PROXY_PATH = "/api/dev-proxy/admin";

/** The same rules as `readApiBaseUrl` in session.ts. */
const ALLOWED_URL_OPTIONS = { allowPrivateNetworkHttp: true };

/**
 * Only this app's own pages, or an address typed in the browser, may use the
 * proxy. A request from another site doesn't match the rewrite and gets a
 * 404, so other sites can't send the `localhost` cookie through it. Next.js
 * matches the value as a whole (`^...$`).
 */
const SAME_ORIGIN_ONLY = [
  {
    type: "header" as const,
    key: "sec-fetch-site",
    value: "(same-origin|none)",
  },
];

export function isDevApiProxyEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}

/**
 * One rewrite per address in `API_ALLOWED_URLS`:
 * `/api/dev-proxy/admin/<n>/...` goes to the n-th address. Only configured
 * addresses are ever reached. `auth/...` goes through the route handler in
 * `src/app/api/dev-proxy/admin/[index]/auth/[...path]/route.ts`, which removes
 * the backend cookie's Domain so signing out clears it on localhost.
 */
export function devApiProxyRewrites(allowedList: string | undefined) {
  return parseAllowedBaseUrls(allowedList, ALLOWED_URL_OPTIONS).map(
    (baseUrl, index) => ({
      source: `${DEV_API_PROXY_PATH}/${index}/:path((?!auth/).*)`,
      destination: `${baseUrl}/:path`,
      has: SAME_ORIGIN_ONLY,
    }),
  );
}

/** The n-th configured API address, or null for an invalid index. */
export function devApiProxyTarget(index: string, allowedList: string | undefined): string | null {
  if (!/^\d{1,3}$/.test(index)) return null;
  return parseAllowedBaseUrls(allowedList, ALLOWED_URL_OPTIONS)[Number(index)] ?? null;
}

/**
 * Where the browser sends its API calls: the proxy in front of `apiBaseUrl`
 * during `next dev`, `apiBaseUrl` itself otherwise. `apiBaseUrl` is the
 * result of `readApiBaseUrl()` (already checked against `allowedList`).
 * Calls need `credentials: "include"` (or axios `withCredentials`) either way.
 */
export function browserApiBaseUrl(
  apiBaseUrl: string,
  allowedList: string | undefined,
): string {
  if (!isDevApiProxyEnabled()) {
    return apiBaseUrl;
  }

  const index = parseAllowedBaseUrls(allowedList, ALLOWED_URL_OPTIONS).indexOf(
    apiBaseUrl,
  );

  return index === -1 ? apiBaseUrl : `${DEV_API_PROXY_PATH}/${index}`;
}
