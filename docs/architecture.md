# Architecture

## Current implementation

The web application has two runtimes: Vinext/React on Cloudflare Workers with D1, and a Node.js HTTP server in Docker with SQLite or optional PostgreSQL. Both serve the same generated UI and share authentication, API handlers, and domain rules. The Node runtime serves the shell directly; it does not require a second framework build. The server renders a client shell; most application UI remains vanilla JavaScript generated from authored fragments. German and English UI translations are generated with the client assets.

```text
apps/web/
  app/           Worker routes, shell, API boundary
  ui/            Authored interface, translations, planner and world map integration
  lib/           Domain rules, catalog, persistence, server helpers
  db/, drizzle/  D1 schema and ordered migrations
  server/        Node HTTP runtime, SQLite/PostgreSQL adapters and migrations
  bot/           Discord gateway client and bridge distribution sources
  scripts/       Source generation and retained runtime integrations
  test/          Unit, API, and browser checks
  resources/     Unmodified imported planner source and world map data
  public/        Static assets and generated browser files
  worker/        Worker entrypoint
docs/            Project and operator documentation
ai/              Agent handoff and working conventions
scripts/         Repository/release automation
.github/         CI and pull-request template
```

`prepare-source.mjs` reads `ui/`, `bot/`, and domain/catalog code. It writes `public/app.js`, `public/style.css`, `public/i18n.js`, `public/planner/index.html`, `public/model-viewer.js`, `public/vendor/three/`, `public/map/index.html`, `public/update-notice.js`, `lib/release.json`, `lib/shell-markup.json`, and `lib/bot-bundle.json`. These generated artifacts remain tracked for compatibility with the existing publishing pipeline; generation is checked for drift. Edit their inputs.

The API delegates business rules to `lib/domain.mjs`. The shared persistence layer uses initialize/read/compare-and-swap operations. D1, SQLite (WAL), and PostgreSQL store the same revisioned JSON payload in `kontor_state` and retry conflicts. Domain data is not yet normalized into SQL tables. Better Auth uses async transactions on PostgreSQL and the adapter’s sequential fallback on SQLite/D1; the synchronous better-sqlite3 transaction API cannot await OAuth callbacks. Multi-record auth writes on SQLite/D1 are therefore not wrapped in a database transaction. Auth uses separate relational tables; SQLite/D1 share migrations and PostgreSQL has dialect-specific migrations. SQLite startup uses a migration ledger; PostgreSQL also takes an advisory transaction lock; D1 uses Wrangler migrations.

Public visitors can browse the catalog, planner and [world map](world-map.md). Administration uses Better Auth Discord sessions and a fresh guild-membership/role check on every protected request. Kontor roles grant administration; Member roles grant website requests and Discord claiming; active clan roles grant website requests only. Requester snapshots expose only their own orders and eligible clans. Sites headers and first-login owner claims grant nothing. OAuth tokens are encrypted server-side and token-management endpoints are not publicly routed. Server and destination channel come from the web environment (`DISCORD_GUILD_ID`, `DISCORD_CHANNEL_ID`); an unset channel keeps the legacy stored destination. The token stays in the bot environment. Validated application metadata travels through heartbeat so the admin page can show the invitation before server access is granted. The gateway bot uses a separate application bridge key and uses the same Member/Kontor policy, fresh Discord membership and a message-bound claim/finish bridge. The planner stores its plan in browser local storage and exchanges a bounded state with a sandboxed iframe. Its structure icons are local wiki PNGs under `public/art/structures/`, selected by `ui/planner/structure-images.json`; the sandbox CSP permits only same-origin and data images. Pinned structures also offer a 3D-model tab: the shared viewer `public/model-viewer.js` and three.js modules (copied to `public/vendor/three/` during generation, imported by path without an import map) are loaded on first use, models are optional local assets in `public/models/structures/` (not committed, see [3D structure models](structure-models.md)), and the sandbox CSP additionally allows same-origin scripts and connections plus `'wasm-unsafe-eval'` for the meshopt decoder. Both runtimes serve these paths with `Access-Control-Allow-Origin: *` because the sandbox has an opaque origin. The main page shows wiki icons for catalog goods (`public/art/items/`, mapping `ui/item-media.json`) in the catalog, item dialog, order lists, order details and the order form, and reuses the viewer for vehicles and siege engines that have a structure model; see [Goods images and 3D models](item-images.md).

## Forum ticket synchronization

The forum feature stores durable thread/message bindings and separate help flags in the existing domain record. Creation and help-notification attempts are reserved before calling Discord; ambiguous results are reconciled using active/archive lookup or message history. Buttons mutate database state through the restricted bridge, then the bot updates embeds and status tags. Existing text messages remain bound to their original channels. See [forum tickets](forum-tickets.md) for permissions and recovery.

## Startup and refresh

The [price book](price-book.md) is another public browsing view at `/#prices`. Its imported simulation and locally stored wiki icons are independent of the order/catalog data. The generated `public/prices.js` renders the view inside the shared navigation; `public/prices.xlsx` provides the original prepared Excel download. Favorites stay in browser storage. The price view preserves filters across navigation and language changes and is not rebuilt by background refreshes.

The shell contains a loading indicator before JavaScript arrives. `GET /api/bootstrap` returns the current access flags and the appropriate public, own-request, or admin snapshot together, using one fresh Discord membership check for signed-in users. Anonymous bootstrap does not read domain storage. Responses remain `no-store`; permissions and private data are never cached in the browser. Subsequent refreshes use `?catalog=0` and retain only the unchanged public catalog/recipes in page memory. The deployed-build notice prompts a reload when those assets change.

Startup retries transient network/server failures with a 15-second request deadline and exponential backoff from about one to thirty seconds, honoring longer `Retry-After` values. Retries pause offline or in hidden tabs and resume automatically. Expired authorization asks for sign-in; other permanent client errors stop with an explanatory message. Recovery fetches data without navigating or clearing plans, preferences, or cookies. User-triggered refreshes are serialized, and polling skips an active refresh. Mutations are not automatically retried.

Background refreshes run no more often than once per minute and slow further using Discord's `X-RateLimit-Remaining` and relative reset delay, reserving two checks for actions and follow-up reads. The shared API returns `X-Kontor-Poll-After` and, when the current budget is exhausted, `X-Kontor-Check-After` in seconds. A poll marked `X-Kontor-Background: 1` may return an empty, no-store 204 while deferred; it returns neither permissions nor private data. Foreground operations still require a fresh membership check. A successful mutation that uses the last check remains successful; its refresh waits for the reset.

The Node application serializes membership checks per guild/account (at most eight pending) and retains only budgets and cooldown deadlines in a bounded in-memory map. When successful responses omit budget headers, observed 429 delays also increase the subsequent polling interval. It never caches tokens, roles or authorization decisions. Cooldowns therefore cover other tabs and manual calls on the same process, but are not distributed across replicas or retained after restart. Worker application instances are request-scoped; browser pacing applies there, but this in-memory gate does not coordinate separate Worker requests. Background updates resume after the delay; mutations are never queued for automatic retry.

Both shells preload the application modules. Node static files use content ETags with `no-cache` revalidation, returning 304 when unchanged; HTML and API responses remain `no-store`. This reduces redundant requests and transfer size without relaxing authorization. It is not a measured production latency guarantee.

## Boundaries to improve

- Normalize domain data and add verified cross-provider import/export tooling.
- Replace generated string-replacement UI transformations incrementally with named modules/components and behavior tests.
- Preserve the agreed requester/Member/Kontor permission boundaries; see [member requests](member-requests.md).
- Split the bot into a separately packaged app only when its shared domain contracts and distribution lifecycle are explicit. For now it stays beside the bundle generator.
- Keep the unmodified planner resource and vendor licenses intact.

See [roadmap](roadmap.md) for proposed changes and [decisions](decisions/0002-storage-and-identity.md) for the runtime tradeoff.
