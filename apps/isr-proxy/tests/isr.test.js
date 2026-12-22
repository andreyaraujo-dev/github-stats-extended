// @ts-check

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import handler, {
  getUpstreamUrl,
} from "../.vercel/output/functions/isr.func/index.mjs";

const APP_URL = "https://app.internal.example";
const FLY_HOST = "gh-stats-extended.fly.dev";

/**
 * Creates a fake request and response.
 *
 * @param {string} url Request URL.
 * @param {Record<string, string>} [headers] Request headers.
 * @returns {{ req: any, res: any }} Fake request and response.
 */
const createRequestResponse = (url, headers = {}) => ({
  req: {
    headers,
    url,
  },
  res: {
    end: vi.fn(),
    setHeader: vi.fn(),
  },
});

/**
 * Makes the handler route to fly.io (`true`) or to the bound container (`false`).
 *
 * @param {boolean} useFly Whether to route to fly.io.
 */
const routeToFly = (useFly) => {
  vi.spyOn(Math, "random").mockReturnValue(useFly ? 0 : 1);
};

beforeEach(() => {
  vi.stubEnv("APP_URL", APP_URL);
  vi.stubEnv("FLY_HOST", FLY_HOST);
  vi.stubEnv("FLY_SHARE", "1");
  routeToFly(false);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getUpstreamUrl", () => {
  it.each([
    ["", "/api"],
    ["pin", "/api/pin"],
    ["top-langs", "/api/top-langs"],
    ["gist", "/api/gist"],
    ["wakatime", "/api/wakatime"],
  ])("maps __card=%s to %s", (card, path) => {
    expect(getUpstreamUrl(`/isr?username=x&__card=${card}`)).toBe(
      `${APP_URL}${path}?username=x`,
    );
  });

  it("forwards the client query string verbatim", () => {
    expect(
      getUpstreamUrl(
        "/isr?__card=&username=a%20b&hide=stars,commits&theme=&flag",
      ),
    ).toBe(`${APP_URL}/api?username=a%20b&hide=stars,commits&theme=&flag`);
  });

  it("targets fly.io in production if requested", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(getUpstreamUrl("/isr?username=x&__card=pin", true)).toBe(
      `https://${FLY_HOST}/api/pin?username=x`,
    );
  });

  it("returns no fly.io URL outside production", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(getUpstreamUrl("/isr?username=x&__card=pin", true)).toBeNull();
  });

  it("returns no fly.io URL if FLY_HOST is not configured, even in production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("FLY_HOST", "");
    expect(getUpstreamUrl("/isr?username=x&__card=pin", true)).toBeNull();
  });

  it("returns null if the app binding has not resolved", () => {
    vi.stubEnv("APP_URL", "");
    expect(getUpstreamUrl("/isr?username=x&__card=pin")).toBeNull();
  });

  it("strips a trailing slash from a bound APP_URL", () => {
    vi.stubEnv("APP_URL", `${APP_URL}/`);
    expect(getUpstreamUrl("/isr?username=x&__card=pin")).toBe(
      `${APP_URL}/api/pin?username=x`,
    );
  });

  it("omits the query string if only internal parameters are present", () => {
    expect(getUpstreamUrl("/isr?__card=")).toBe(`${APP_URL}/api`);
  });

  it.each(["/isr", "/isr?__card=unknown", "/isr?__card=toString"])(
    "rejects %s",
    (url) => {
      expect(getUpstreamUrl(url)).toBeNull();
    },
  );
});

describe("handler", () => {
  it("forwards x-bypass-store only and returns status and allowed response headers", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("<svg></svg>", {
          status: 200,
          headers: {
            "content-type": "image/svg+xml",
            "cache-control": "max-age=36000, s-maxage=36000",
            pragma: "no-cache",
            expires: "Thu, 01 Jan 1970 00:00:00 GMT",
            etag: 'W/"abc"',
            "x-powered-by": "Express",
          },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { req, res } = createRequestResponse("/isr?username=x&__card=pin", {
      "x-bypass-store": "true",
      host: "github-stats-extended.vercel.app",
      cookie: "a=b",
    });

    await handler(req, res);

    expect(fetchMock).toHaveBeenCalledWith(`${APP_URL}/api/pin?username=x`, {
      headers: { "x-bypass-store": "true" },
      redirect: "error",
    });
    expect(res.statusCode).toBe(200);
    expect(res.setHeader.mock.calls).toEqual([
      ["content-type", "image/svg+xml"],
      ["cache-control", "max-age=36000, s-maxage=36000"],
      ["pragma", "no-cache"],
      ["expires", "Thu, 01 Jan 1970 00:00:00 GMT"],
    ]);
    expect(res.end).toHaveBeenCalledOnce();
    expect(res.end.mock.calls[0][0].toString()).toBe("<svg></svg>");
  });

  it.each([
    [false, 403],
    [false, 503],
    [true, 403],
    [true, 429],
  ])(
    "passes through status codes (useFly=%s, status=%s)",
    async (useFly, status) => {
      vi.stubEnv("VERCEL_ENV", "production");
      routeToFly(useFly);
      const fetchMock = vi.fn(
        async () => new Response("Upstream error", { status }),
      );
      vi.stubGlobal("fetch", fetchMock);
      const { req, res } = createRequestResponse("/isr?__card=");

      await handler(req, res);

      expect(fetchMock).toHaveBeenCalledOnce();
      expect(res.statusCode).toBe(status);
      expect(res.end).toHaveBeenCalledOnce();
      expect(res.end.mock.calls[0][0].toString()).toBe("Upstream error");
    },
  );

  it("returns 502 if the container is unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("connection refused");
      }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { req, res } = createRequestResponse("/isr?__card=");

    await handler(req, res);

    expect(res.statusCode).toBe(502);
    expect(res.end).toHaveBeenCalledExactlyOnceWith("Bad Gateway");
  });

  it("routes production to fly.io for its share of the requests", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    routeToFly(true);
    const fetchMock = vi.fn(async () => new Response("<svg></svg>"));
    vi.stubGlobal("fetch", fetchMock);
    const { req, res } = createRequestResponse("/isr?username=x&__card=pin", {
      "x-bypass-store": "true",
    });

    await handler(req, res);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `https://${FLY_HOST}/api/pin?username=x`,
      { headers: { "x-bypass-store": "true" }, redirect: "error" },
    );
    expect(res.statusCode).toBe(200);
    expect(res.end.mock.calls[0][0].toString()).toBe("<svg></svg>");
  });

  it("never routes to fly.io in production when FLY_SHARE is not configured", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("FLY_SHARE", "");
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetchMock = vi.fn(async () => new Response("<svg></svg>"));
    vi.stubGlobal("fetch", fetchMock);
    const { req, res } = createRequestResponse("/isr?username=x&__card=pin");

    await handler(req, res);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${APP_URL}/api/pin?username=x`,
      { headers: {}, redirect: "error" },
    );
    expect(res.statusCode).toBe(200);
  });

  it("always routes non-production to the bound container", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    routeToFly(true);
    const fetchMock = vi.fn(async () => new Response("<svg></svg>"));
    vi.stubGlobal("fetch", fetchMock);
    const { req, res } = createRequestResponse("/isr?username=x&__card=pin");

    await handler(req, res);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${APP_URL}/api/pin?username=x`,
      { headers: {}, redirect: "error" },
    );
    expect(res.statusCode).toBe(200);
  });

  it("falls back to the bound container if fly.io is unreachable", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    routeToFly(true);
    const fetchMock = vi.fn(async (/** @type {string} */ url) => {
      if (url.startsWith(`https://${FLY_HOST}/`)) {
        throw new Error("connection refused");
      }
      return new Response("<svg></svg>");
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { req, res } = createRequestResponse("/isr?username=x&__card=pin");

    await handler(req, res);

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `https://${FLY_HOST}/api/pin?username=x`,
      `${APP_URL}/api/pin?username=x`,
    ]);
    expect(res.statusCode).toBe(200);
    expect(res.end.mock.calls[0][0].toString()).toBe("<svg></svg>");
  });

  it.each([500, 502, 503, 504, 599])(
    "falls back to the bound container if fly.io returns HTTP %s",
    async (status) => {
      vi.stubEnv("VERCEL_ENV", "production");
      routeToFly(true);
      const fetchMock = vi.fn(async (/** @type {string} */ url) => {
        if (url.startsWith(`https://${FLY_HOST}/`)) {
          return new Response("Fly unavailable", {
            status,
            headers: {
              "content-type": "text/plain",
              "cache-control": "no-store",
            },
          });
        }
        return new Response("<svg></svg>", {
          headers: {
            "content-type": "image/svg+xml",
            "cache-control": "max-age=36000",
          },
        });
      });
      vi.stubGlobal("fetch", fetchMock);
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const { req, res } = createRequestResponse("/isr?username=x&__card=pin", {
        "x-bypass-store": "true",
      });

      await handler(req, res);

      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        `https://${FLY_HOST}/api/pin?username=x`,
        `${APP_URL}/api/pin?username=x`,
      ]);
      expect(fetchMock).toHaveBeenLastCalledWith(
        `${APP_URL}/api/pin?username=x`,
        { headers: { "x-bypass-store": "true" }, redirect: "error" },
      );
      expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining("falling back"),
        expect.objectContaining({ message: `fly.io returned HTTP ${status}` }),
      );
      expect(res.statusCode).toBe(200);
      expect(res.setHeader.mock.calls).toEqual([
        ["content-type", "image/svg+xml"],
        ["cache-control", "max-age=36000"],
      ]);
      expect(res.end).toHaveBeenCalledOnce();
      expect(res.end.mock.calls[0][0].toString()).toBe("<svg></svg>");
    },
  );

  it("returns 502 if both fly.io and the container are unreachable", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    routeToFly(true);
    const fetchMock = vi.fn(async () => {
      throw new Error("connection refused");
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { req, res } = createRequestResponse("/isr?__card=");

    await handler(req, res);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.statusCode).toBe(502);
    expect(res.end).toHaveBeenCalledExactlyOnceWith("Bad Gateway");
  });

  it("returns 404 without calling the container for unknown cards", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { req, res } = createRequestResponse("/isr?__card=nope");

    await handler(req, res);

    expect(res.statusCode).toBe(404);
    expect(res.end).toHaveBeenCalledExactlyOnceWith("Not Found");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
