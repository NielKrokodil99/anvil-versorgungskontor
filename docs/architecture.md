# Architecture

## Current implementation

The web application has two runtimes: Vinext/React on Cloudflare Workers with D1, and a Node.js HTTP server in Docker with SQLite or optional PostgreSQL. Both serve the same generated UI and share authentication, API handlers, and domain rules. The Node runtime serves the shell directly; it does not require a second framework build. The server renders a client shell; most application UI remains vanilla JavaScript generated from authored fragments. German and English UI translations are generated with the client assets.

```text
apps/web/
  app/           Worker routes, shell, API boundary
  ui/            Authored interface, translations, planner integration
  lib/           Domain rules, catalog, persistence, server helpers
  db/, drizzle/  D1 schema and ordered migrations
  server/        Node HTTP runtime, SQLite/PostgreSQL adapters and migrations
  bot/           Discord gateway client and bridge distribution sources
  scripts/       Source generation and retained runtime integrations
  test/          Unit, API, and browser checks
  resources/     Unmodified imported planner source
  public/        Static assets and generated browser files
  worker/        Worker entrypoint
docs/            Project and operator documentation
ai/              Agent handoff and working conventions
scripts/         Repository/release automation
.github/         CI and pull-request template
```

`prepare-source.mjs` reads `ui/`, `bot/`, and domain/catalog code. It writes `public/app.js`, `public/style.css`, `public/i18n.js`, `public/planner/index.html`, `public/update-notice.js`, `lib/release.json`, `lib/shell-markup.json`, and `lib/bot-bundle.json`. These generated artifacts remain tracked for compatibility with the existing publishing pipeline; generation is checked for drift. Edit their inputs.

The API delegates business rules to `lib/domain.mjs`. The shared persistence layer uses initialize/read/compare-and-swap operations. D1, SQLite (WAL), and PostgreSQL store the same revisioned JSON payload in `kontor_state` and retry conflicts. Domain data is not yet normalized into SQL tables. Better Auth uses async transactions on PostgreSQL and the adapter’s sequential fallback on SQLite/D1; the synchronous better-sqlite3 transaction API cannot await OAuth callbacks. Multi-record auth writes on SQLite/D1 are therefore not wrapped in a database transaction. Auth uses separate relational tables; SQLite/D1 share migrations and PostgreSQL has dialect-specific migrations. SQLite startup uses a migration ledger; PostgreSQL also takes an advisory transaction lock; D1 uses Wrangler migrations.

Public visitors can browse the catalog and planner. Administration uses Better Auth Discord sessions and a fresh guild-membership/role check on every protected request. Kontor roles grant administration; Member roles grant website requests and Discord claiming; active clan roles grant website requests only. Requester snapshots expose only their own orders and eligible clans. Sites headers and first-login owner claims grant nothing. OAuth tokens are encrypted server-side and token-management endpoints are not publicly routed. The gateway bot uses a separate application bridge key and uses the same Member/Kontor policy, fresh Discord membership and a message-bound claim/finish bridge. The planner stores its plan in browser local storage and exchanges a bounded state with a sandboxed iframe.

## Boundaries to improve

- Normalize domain data and add verified cross-provider import/export tooling.
- Replace generated string-replacement UI transformations incrementally with named modules/components and behavior tests.
- Preserve the agreed requester/Member/Kontor permission boundaries; see [member requests](member-requests.md).
- Split the bot into a separately packaged app only when its shared domain contracts and distribution lifecycle are explicit. For now it stays beside the bundle generator.
- Keep the unmodified planner resource and vendor licenses intact.

See [roadmap](roadmap.md) for proposed changes and [decisions](decisions/0002-storage-and-identity.md) for the runtime tradeoff.
