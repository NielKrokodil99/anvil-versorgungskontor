# Development

Use Node.js 24 LTS (`.nvmrc`) and npm. All commands below run from the repository root. Install dependencies inside `apps/web/`; its lockfile is the only dependency lock. Native SQLite and retained tooling require lifecycle scripts (review your package manager's script policy if installation reports blocked builds).

```sh
npm run install:ci
npm run generate
npm run check
npm run test:d1
npm run build
npm run dev:test
```

The disposable QA server listens only on `http://127.0.0.1:5173`, uses a fresh SQLite file in the OS temporary directory, and supplies fake Discord membership responses to the shared API. It creates a **real signed Better Auth session** in ignored `apps/web/test-output/session.json`; API/browser tests read it locally. There is no production seeding route or environment-based auth bypass. The test entrypoint is excluded from the runtime Docker image and Worker. Stop it with Ctrl+C to remove its database/session fixture.

In another terminal:

```sh
npm run test:api
npm run test:browser
```

Browser tests require Chrome/Chromium (`CHROME_BIN` for a custom path). Reports/screenshots are ignored under `apps/web/test-output/`. Tests create orders and reject non-loopback targets. Never use a production database for tests. The shared storage contract completes first-time and returning OAuth callbacks using mocked Discord token/profile responses and verifies session creation and state replay rejection. It cannot validate real Discord credentials, live callback delivery, or refresh responses.

Startup browser checks cover the pre-JavaScript loader, mobile/desktop localization and reduced motion, one bootstrap request, catalog-free polling, transient failures, rate limiting, offline/hidden-tab recovery, a real hung-request timeout, and permanent-error handling. Run generation/check/build before browser testing, not concurrently: the source generator temporarily writes intermediate application code. Restart the disposable server before rerunning the full browser suite because its logout checks invalidate fixture sessions.

Planner structure icons are committed PNGs in `apps/web/public/art/structures/`, mapped by in-game structure code in `apps/web/ui/planner/structure-images.json`. After importing new planner data, run `node apps/web/scripts/fetch-structure-images.mjs` (network access to the [Anvil Empires Wiki](https://anvilempires.wiki.gg/wiki/Structures) required), review the reported unmatched structures and the image diff, then `npm run generate`. The script matches the wiki infobox `CodeNameString` values, uses only icons shown on the Structures page, and removes files no longer referenced. Generation itself never contacts the wiki. The game artwork belongs to its respective owners.

Catalog goods icons are committed PNGs in `apps/web/public/art/items/`, mapped by catalog id in `apps/web/ui/item-media.json` together with the planner building site that provides a good's 3D model. After changing `apps/web/lib/catalog.mjs`, run `node apps/web/scripts/fetch-item-images.mjs` (wiki access required), review the reported missing goods and the image diff, then `npm run generate`; see [Goods images and 3D models](item-images.md).

The 3D-model tabs in the planner and the goods catalog use three.js from the pinned `three` dependency (copied to `public/vendor/three/` by `npm run generate`) and optional models in `apps/web/public/models/structures/`, which are not committed. Import them from a local game-client export with `node apps/web/scripts/import-structure-models.mjs <export-folder>`; see [3D structure models](structure-models.md) for the pipeline, sizes and the publishing decision.

For HMR/Worker development, `npm run build`, `npm run db:migrate:local`, and `npm run dev` retain the Vinext/D1 workflow. That preview no longer accepts Sites mock identity. Configure local Worker bindings/secrets separately for live Discord testing, or use the disposable QA server for authenticated UI work. `npm start` previews the built Worker locally.

For the production Node entrypoint outside Docker, generate assets first, fill a local `.env`, then set `KONTOR_ENV_FILE` to its **absolute** path and run `npm run start:node`. Set `SQLITE_PATH` explicitly if a path other than the default relative `apps/web/data/kontor.sqlite` is wanted. It runs real Discord authorization and persists data; it is not the QA fixture.

| Command | Purpose |
| --- | --- |
| `npm run check` | Generated-source consistency, tests, types, synchronized versions |
| `npm test` | Domain/UI/release tests and SQLite auth/storage/backup contract |
| `TEST_POSTGRES_URL=... npm test` | Also run the same contract against a disposable PostgreSQL database |
| `npm run test:worker` | Smoke-test the built Worker with disposable local D1 and OAuth configuration |
| `npm run test:d1` | Actual Miniflare D1 migrations, auth, role, concurrency, and bridge contract |
| `npm run test:docker` | Build and smoke-test a disposable Compose project; requires Docker Engine |
| `npm run dev:test` | Disposable loopback server for API/browser QA |
| `npm run test:api` / `npm run test:browser` | API and headless Chromium/axe checks against the QA server |
| `npm run build:cloudflare` / `cloudflare:dry-run` | Selected direct Worker build/local deployment package validation |
| `npm run release:prepare -- minor` | Prepare version/changelog changes; no automatic commit/tag/push |

PostgreSQL tests use a new database, create schema, and write test accounts/orders. CI provisions PostgreSQL 17, runs the shared tests, builds the Worker, runs D1 and headless checks, and then checks the Docker image. After successful verification, main/version-tag pushes publish the container to GHCR; no application host is deployed automatically. The Docker check creates a unique Compose project/image and removes its own test volumes. Retained [Sites tooling](sites-runtime.md) is not the authentication boundary.

The root package orchestrates commands without npm workspace hoisting. `npm run lint --prefix apps/web` remains a separate audit; inherited code is not lint-clean. Deployment inputs, secrets, backups, and live smoke checks are documented for [Docker](deploy-docker.md) and [Cloudflare](deploy-cloudflare.md).
