// @ts-check

/**
 * The `app` service (this project's container, both `/frontend` and `/api`) is reached
 * through the `app` binding declared on this service in the root `vercel.json`. The
 * binding resolves to the right deployment automatically, so there is no need to pick
 * between a production and a preview host here. Any trailing slash is stripped, since
 * the bound URL is concatenated with a leading-slash path.
 *
 * @returns {string | null} The bound URL, with no trailing slash, or `null` if unresolved.
 */
const getAppUrl = () => {
  const url = process.env["APP_URL"];
  return url ? url.replace(/\/+$/, "") : null;
};

/**
 * fly.io deployment that receives `FLY_SHARE` of production card requests, if set.
 * This only makes sense for whoever operates that specific fly.io deployment, so a
 * fork or self-hosted copy of this project must opt in explicitly: left unset, no
 * request is ever routed to fly.io, regardless of `FLY_SHARE`.
 *
 * @returns {string | null} The configured fly.io host, or `null` if unset.
 */
const getFlyHost = () => process.env["FLY_HOST"] || null;

/**
 * Share of production card requests (0 to 1) that are randomly routed to fly.io.
 * Defaults to 0 (disabled) for the same reason as `FLY_HOST` above.
 *
 * @returns {number} The configured share, or 0 if unset.
 */
const getFlyShare = () => Number(process.env["FLY_SHARE"] ?? 0);

/** Allowed `__card` values. Set in `../../config.json`. */
const CARDS = new Set(["", "pin", "top-langs", "gist", "wakatime"]);

/** Query parameters added by `../../config.json`. Not forwarded to the container. */
const INTERNAL_PARAMS = ["__card"];

/** Request headers the container reads for card routes. */
const FORWARDED_REQUEST_HEADERS = ["x-bypass-store"];

/** Response headers needed by clients. */
const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "cache-control",
  "pragma",
  "expires",
];

/**
 * Resolves the base URL a request should be sent to.
 *
 * @param {boolean} useFly Whether to target fly.io instead of the bound container.
 * @returns {string | null} The base URL, or `null` if `useFly` is set outside production,
 *   `FLY_HOST` is not configured, or the `app` binding has not resolved to a URL.
 */
const resolveBaseUrl = (useFly) => {
  if (useFly) {
    const flyHost = getFlyHost();
    return flyHost !== null && process.env["VERCEL_ENV"] === "production"
      ? `https://${flyHost}`
      : null;
  }
  return getAppUrl();
};

/**
 * Builds the upstream URL for an incoming request.
 *
 * The client's query string is forwarded verbatim rather than re-serialized, so the
 * container stores exactly the URL the client requested for `/api/repeat-recent`.
 *
 * @param {string} requestUrl Path and query of the incoming request, e.g. `/isr?username=x&__card=pin`.
 * @param {boolean} [useFly] Whether to target the fly.io deployment (see `FLY_HOST`
 *   env var) instead of the bound container.
 * @returns {string | null} The upstream URL, or `null` if `__card` is missing or
 *   unknown, or if there is no base URL to target (see `resolveBaseUrl`).
 */
export const getUpstreamUrl = (requestUrl, useFly = false) => {
  const queryStart = requestUrl.indexOf("?");
  const rawQuery = queryStart === -1 ? "" : requestUrl.slice(queryStart + 1);
  const params = new URLSearchParams(rawQuery);
  const card = params.get("__card");
  if (card === null || !CARDS.has(card)) {
    return null;
  }
  const base = resolveBaseUrl(useFly);
  if (base === null) {
    return null;
  }

  const forwardedQuery = rawQuery
    .split("&")
    .filter(
      (pair) =>
        pair !== "" && !INTERNAL_PARAMS.includes(pair.split("=", 1)[0] ?? ""),
    )
    .join("&");

  return (
    `${base}/api${card === "" ? "" : `/${card}`}` +
    (forwardedQuery === "" ? "" : `?${forwardedQuery}`)
  );
};

/**
 * Fetches a URL and reads the whole response body.
 *
 * @param {string} url The URL to fetch.
 * @param {Record<string, string>} headers Request headers.
 * @returns {Promise<{ upstream: Response, body: Buffer }>} The response and its body.
 */
const fetchUpstream = async (url, headers) => {
  const upstream = await fetch(url, { headers, redirect: "error" });
  return { upstream, body: Buffer.from(await upstream.arrayBuffer()) };
};

/**
 * Prerender function handler: fetches the card from the container and returns it.
 *
 * In production, with `FLY_HOST` configured, `FLY_SHARE` of the requests are sent to
 * fly.io instead; if that fails or returns HTTP 5xx, the bound container is used.
 *
 * @param {import("node:http").IncomingMessage} req The request.
 * @param {import("node:http").ServerResponse} res The response.
 * @returns {Promise<void>} Nothing.
 */
export default async (req, res) => {
  const containerUrl = getUpstreamUrl(req.url ?? "");
  if (containerUrl === null) {
    res.statusCode = 404;
    res.end("Not Found");
    return;
  }

  /** @type {Record<string, string>} */
  const headers = {};
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = req.headers[name];
    if (typeof value === "string") {
      headers[name] = value;
    }
  }

  /** @type {{ upstream: Response, body: Buffer } | undefined} */
  let result;
  const flyUrl =
    Math.random() < getFlyShare() ? getUpstreamUrl(req.url ?? "", true) : null;
  if (flyUrl !== null) {
    try {
      const flyResult = await fetchUpstream(flyUrl, headers);
      if (flyResult.upstream.status >= 500) {
        throw new Error(`fly.io returned HTTP ${flyResult.upstream.status}`);
      }
      result = flyResult;
    } catch (err) {
      console.error(
        `Error fetching ${flyUrl}, falling back to ${containerUrl}:`,
        err,
      );
    }
  }

  if (result === undefined) {
    try {
      result = await fetchUpstream(containerUrl, headers);
    } catch (err) {
      // A failed revalidation makes Vercel keep serving the previously cached card.
      console.error(`Error fetching ${containerUrl}:`, err);
      res.statusCode = 502;
      res.end("Bad Gateway");
      return;
    }
  }

  const { upstream, body } = result;

  res.statusCode = upstream.status;
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) {
      res.setHeader(name, value);
    }
  }
  res.end(body);
};
