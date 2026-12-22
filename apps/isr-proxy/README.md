# ISR Proxy

A service of this Vercel project (see the root `vercel.json`) that caches cards in Vercel's durable [ISR cache](https://vercel.com/docs/incremental-static-regeneration). Without it, cards are only cached in Vercel's CDN cache, which evicts rarely requested entries within minutes.

## How requests are routed

The root `vercel.json` sends card routes (`/api`, `/api/pin`, `/api/top-langs`, `/api/gist`, `/api/wakatime`) to this service; everything else goes straight to the `app` service (the container). Within this service, `.vercel/output/config.json` proxies those card routes to the prerender function `/isr`, with `__card` appended to the query string. The function (`.vercel/output/functions/isr.func/index.mjs`) fetches the card from the `app` service, reached through the `app` binding declared on this service (injected as `APP_URL`; see `vercel.json`). ISR settings are in `.vercel/output/functions/isr.prerender-config.json`.

In production, `FLY_SHARE` of card requests are sent to a fly.io deployment at `gh-stats-extended.fly.dev` instead, falling back to the bound container if that fails or returns HTTP 5xx. Preview deployments always use the bound container.
_The fly.io host is hard-coded in `index.mjs`, since it is outside this Vercel project and so cannot be reached through a binding._

## `allowQuery` must list every card parameter

Vercel's durable ISR cache keys a Prerender Function's response by the request's query string, but **only for parameter names listed in `allowQuery`** (`.vercel/output/functions/isr.prerender-config.json`). A parameter left off that list is not part of the cache key: every request that omits it (whatever value it had) can be served the same cached response, generated for whoever happened to trigger it. Since `username` is one of those parameters, forgetting it there means different people's cards collide, each serving the first one cached until the 71-hour expiration — not a per-request cache miss.

`allowQuery` is kept in sync by hand with the query parameters every card endpoint (`packages/core/src/api/*`) destructures, plus the shared color parameters (`packages/core/src/common/color.ts`'s `COLOR_PARAM_KEYS`) and `__card`. **Adding a new customization parameter to any card means adding its name to `allowQuery` too** — otherwise it silently stops varying the cache, the same way `username` did.
