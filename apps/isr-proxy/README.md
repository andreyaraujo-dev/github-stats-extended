# ISR Proxy

A service of this Vercel project (see the root `vercel.json`) that caches cards in Vercel's durable [ISR cache](https://vercel.com/docs/incremental-static-regeneration). Without it, cards are only cached in Vercel's CDN cache, which evicts rarely requested entries within minutes.

## How requests are routed

The root `vercel.json` sends card routes (`/api`, `/api/pin`, `/api/top-langs`, `/api/gist`, `/api/wakatime`) to this service; everything else goes straight to the `app` service (the container). Within this service, `.vercel/output/config.json` proxies those card routes to the prerender function `/isr`, with `__card` appended to the query string. The function (`.vercel/output/functions/isr.func/index.mjs`) fetches the card from the `app` service, reached through the `app` binding declared on this service (injected as `APP_URL`; see `vercel.json`). ISR settings are in `.vercel/output/functions/isr.prerender-config.json`.

In production, with the `FLY_HOST` env var set, `FLY_SHARE` of card requests are sent to that fly.io deployment instead, falling back to the bound container if that fails or returns HTTP 5xx. Preview deployments always use the bound container.

**Both are unset (disabled) by default, and must stay that way for a fork or self-hosted copy of this project.** This fallback only makes sense for whoever actually operates the named fly.io deployment — it has its own, separate environment (its own PATs included), unrelated to this project's. Setting `FLY_HOST`/`FLY_SHARE` on a fork silently sends some or all of your production card traffic to someone else's deployment instead of your own container, serving whatever that deployment's own GitHub tokens can see rather than yours — this is exactly what caused a real production incident: a self-hosted instance's commit/PR/issue counts stayed stuck at the (correctly configured) PAT's public-only numbers, because `FLY_SHARE` was hard-coded to `1` and every request was quietly answered by the upstream project's own shared fly.io deployment.

## `allowQuery` must list every card parameter

Vercel's durable ISR cache keys a Prerender Function's response by the request's query string, but **only for parameter names listed in `allowQuery`** (`.vercel/output/functions/isr.prerender-config.json`). A parameter left off that list is not part of the cache key: every request that omits it (whatever value it had) can be served the same cached response, generated for whoever happened to trigger it. Since `username` is one of those parameters, forgetting it there means different people's cards collide, each serving the first one cached until the 71-hour expiration — not a per-request cache miss.

`allowQuery` is kept in sync by hand with the query parameters every card endpoint (`packages/core/src/api/*`) destructures, plus the shared color parameters (`packages/core/src/common/color.ts`'s `COLOR_PARAM_KEYS`) and `__card`. **Adding a new customization parameter to any card means adding its name to `allowQuery` too** — otherwise it silently stops varying the cache, the same way `username` did.
