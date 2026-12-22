# ISR Proxy

A service of this Vercel project (see the root `vercel.json`) that caches cards in Vercel's durable [ISR cache](https://vercel.com/docs/incremental-static-regeneration). Without it, cards are only cached in Vercel's CDN cache, which evicts rarely requested entries within minutes.

## How requests are routed

The root `vercel.json` sends card routes (`/api`, `/api/pin`, `/api/top-langs`, `/api/gist`, `/api/wakatime`) to this service; everything else goes straight to the `app` service (the container). Within this service, `.vercel/output/config.json` proxies those card routes to the prerender function `/isr`, with `__card` appended to the query string. The function (`.vercel/output/functions/isr.func/index.mjs`) fetches the card from the `app` service, reached through the `app` binding declared on this service (injected as `APP_URL`; see `vercel.json`). ISR settings are in `.vercel/output/functions/isr.prerender-config.json`.

In production, `FLY_SHARE` of card requests are sent to a fly.io deployment at `gh-stats-extended.fly.dev` instead, falling back to the bound container if that fails or returns HTTP 5xx. Preview deployments always use the bound container.
_The fly.io host is hard-coded in `index.mjs`, since it is outside this Vercel project and so cannot be reached through a binding._
