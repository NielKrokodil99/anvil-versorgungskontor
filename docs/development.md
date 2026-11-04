# Development

Use Node.js 24 LTS (`.nvmrc`) and npm. The bot needs Node 24's runtime APIs; use the same version for development and CI. All commands below run from the repository root.

```sh
npm run install:ci
npm run generate
npm run check
npm run build
npm run db:migrate:local
npm run dev
```

Open the printed loopback URL (normally `http://127.0.0.1:5173`). In a second terminal:

```sh
npm run test:api
npm run test:browser
```

Browser tests require Chrome/Chromium; set `CHROME_BIN` to its executable when it is not installed at a standard location. Results and screenshots go to ignored `apps/web/test-output/`. Tests use local mock sign-in and create a test order in the local database. Use a disposable local database; never point these checks at production. The browser runner rejects non-loopback URLs.

The local migration command uses Wrangler's migration ledger, so repeat runs only apply pending migrations. Build before the first migration to generate the Worker configuration. Development and built previews share `apps/web/.wrangler/state/`. No command here deploys or changes the hosted database.

| Command | Purpose |
| --- | --- |
| `npm run install:ci` | Install the application's locked dependencies |
| `npm run generate` | Rebuild shell, client assets, planner, and bot bundle |
| `npm test` | Domain, localization, planner, and release-tool tests |
| `npm run typecheck` | TypeScript check |
| `npm run check` | Tests, types, version consistency, generated-file consistency |
| `npm run build` | Generate sources and build the Worker |
| `npm run start` | Preview the built Worker locally (no mock sign-in) |
| `npm run db:migrate:local` | Apply pending D1 migrations to local storage |
| `npm run test:api` | Public-access and authenticated API integration checks |
| `npm run test:browser` | Headless browser, responsive, keyboard, and axe checks |
| `npm run release:prepare -- minor` | Prepare a local version/changelog change; no commit/tag/push |

The root package contains orchestration only. Install/add dependencies inside `apps/web/`; its lockfile is the only dependency lock. This intentionally avoids npm workspace hoisting because the retained Sites runtime expects application-local dependencies. Hosting/source helpers must be run from `apps/web/` after this move.

See [Sites runtime](sites-runtime.md) for hosting-specific commands. `npm run lint --prefix apps/web` remains available as a separate audit; the inherited application is not yet lint-clean.
