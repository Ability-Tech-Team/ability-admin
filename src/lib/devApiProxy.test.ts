import { afterEach, describe, expect, it, vi } from "vitest";
import {
  browserApiBaseUrl,
  DEV_API_PROXY_PATH,
  devApiProxyRewrites,
  devApiProxyTarget,
} from "./devApiProxy";

const ALLOWED =
  "https://api.example.com/admin/, http://172.20.1.141:9998, http://8.8.8.8/admin";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("devApiProxyRewrites", () => {
  it("maps each valid allowed address to its own numbered path, same-origin requests only", () => {
    expect(devApiProxyRewrites(ALLOWED)).toEqual([
      {
        source: `${DEV_API_PROXY_PATH}/0/:path((?!auth/).*)`,
        destination: "https://api.example.com/admin/:path",
        has: [{ type: "header", key: "sec-fetch-site", value: "(same-origin|none)" }],
      },
      {
        source: `${DEV_API_PROXY_PATH}/1/:path((?!auth/).*)`,
        destination: "http://172.20.1.141:9998/:path",
        has: [{ type: "header", key: "sec-fetch-site", value: "(same-origin|none)" }],
      },
    ]);
  });

  it("has nothing to forward without allowed addresses", () => {
    expect(devApiProxyRewrites(undefined)).toEqual([]);
  });
});

describe("devApiProxyTarget", () => {
  it("resolves only a configured index", () => {
    expect(devApiProxyTarget("0", ALLOWED)).toBe("https://api.example.com/admin");
    expect(devApiProxyTarget("1", ALLOWED)).toBe("http://172.20.1.141:9998");
    for (const index of ["-1", "2", "1000", "0/../1", "https://other.example"]) {
      expect(devApiProxyTarget(index, ALLOWED)).toBeNull();
    }
    expect(devApiProxyTarget("0", undefined)).toBeNull();
  });
});

describe("browserApiBaseUrl", () => {
  it("sends the browser through the proxy during next dev", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(browserApiBaseUrl("http://172.20.1.141:9998", ALLOWED)).toBe(
      `${DEV_API_PROXY_PATH}/1`,
    );
  });

  it("calls the API directly outside next dev", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(browserApiBaseUrl("https://api.example.com/admin", ALLOWED)).toBe(
      "https://api.example.com/admin",
    );
  });
});
