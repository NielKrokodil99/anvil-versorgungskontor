# Architecture

## Current implementation

The web application runs Vinext/React on a Cloudflare Worker with Sites integrations. The server renders a client shell; most application UI remains vanilla JavaScript generated from authored fragments. German and English UI translations are generated with the client assets.

```text
apps/web/
  app/           Routes, shell, identity helpers, API boundary
  ui/            Authored interface, translations, planner integration
  lib/           Domain rules, catalog, persistence, server helpers
  db/, drizzle/  D1 schema and ordered migrations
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

`prepare-source.mjs` reads `ui/`, `bot/`, and domain/catalog code. It writes `public/app.js`, `public/style.css`, `public/i18n.js`, `public/planner/index.html`, `lib/shell-markup.json`, and `lib/bot-bundle.json`. These generated artifacts remain tracked for compatibility with the existing publishing pipeline; generation is checked for drift. Edit their inputs.

The API delegates business rules to `lib/domain.mjs`. Persistence stores a revisioned JSON payload in D1's `kontor_state` table and retries compare-and-swap updates. D1 is SQLite-based, but this is not a standalone SQLite backend and the domain data is not normalized into SQL tables.

Public visitors can browse the catalog and planner. Administration uses Sites ChatGPT identity and an owner check. The first authenticated owner claim is documented in [security](../SECURITY.md). Discord bot role checks currently govern bot orders, not website login. The planner stores its plan in browser local storage and exchanges a bounded state with a sandboxed iframe.

## Boundaries to improve

- Extract an explicit persistence interface before introducing a second storage backend.
- Replace generated string-replacement UI transformations incrementally with named modules/components and behavior tests.
- Separate authentication (identity) from authorization (community membership, roles, action policy).
- Split the bot into a separately packaged app only when its shared domain contracts and distribution lifecycle are explicit. For now it stays beside the bundle generator.
- Keep the unmodified planner resource and vendor licenses intact.

See [roadmap](roadmap.md) for proposed changes and [decisions](decisions/0002-storage-and-identity.md) for the runtime tradeoff.
