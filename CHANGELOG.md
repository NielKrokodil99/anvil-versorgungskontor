# Changelog

This project follows [Semantic Versioning](https://semver.org/). Versions cover the web application and bundled Discord tooling together.

## [Unreleased]

## [0.7.4] - 2026-11-16

### Added

- Price book in the shared navigation, with 248 simulated prices across 14 categories, wiki icons for 184 entries, always-visible item names, search, filters, local favorites, quantity calculator and Excel download. Original prices and notes are preserved.

### Fixed

- Keep verification and release publication independent of optional browser-screenshot storage. Artifact upload failures remain visible as warnings; all application and Docker checks still have to pass.

## [0.7.3] - 2026-11-04

### Fixed

- Preserve forum creation errors and exponential retry delays after a definite Discord rejection. Releasing a failed creation reservation no longer increments the order version and discards the error.
- Log failed order synchronization with the order number, HTTP/API code and a redacted operation, without tokens or order contents.
- Clarify that a rate-limited submission was not performed and needs an explicit retry; background refreshes still resume automatically.

## [0.7.2] - 2026-11-04

### Fixed

- Pace background refreshes using Discord's remaining membership-check budget and reset delay, leaving capacity for user actions. Unknown budgets poll at most once per minute instead of every eight seconds.
- Serialize concurrent membership checks per account and share rate-limit cooldowns across tabs on the Node server. Deferred background reads return no private data; roles are still checked fresh before protected operations.
- Stop manual requests during known cooldowns without replaying mutations, and preserve successful action feedback when its follow-up refresh must wait.

## [0.7.1] - 2026-11-04

### Added

- Configure the bot channel with `DISCORD_CHANNEL_ID` in the web environment. Server and channel are displayed in the app; existing stored channels remain a fallback.
- Validate the environment bot token on startup and show a server-scoped invite in logs and the admin page before checking channel access. Missing access is retried automatically; Docker setup no longer needs a second token entry.
- Allow explicit manual image publication from main after local validation, independently of the normal verification workflow.

### Fixed

- Honor Discord membership rate-limit delays during initial loading and background refreshes, while keeping permission checks fresh after recovery.
- Distinguish Discord rate limits, timeouts, connection failures and invalid responses in loading messages and credential-free diagnostics.
- Avoid a second failing refresh and uncaught browser error after failed bot setup.

## [0.7.0] - 2026-11-04

### Added

- Add a public **World map** page with an embedded, dependency-free viewer for both playtest worlds (Calligo02 and Calligo01): game map textures as WebP tiles, area borders and names, named places, towns, bandit camps/fortresses, shipyards, berry/branch/berry-bush/fishing spawn points and forest density by tree type, with layer toggles, search, zoom/pan, grid and tooltips. Ore mines, surface ore deposits and cave entrances are documented as absent from the client data. See [world map](docs/world-map.md).
- Add world map filters: every object type toggles separately with match counts, search by place, area or type, region and area filters, lore sites (statues, cairns), and the saved filter state (URL hash and browser storage, also inside the Kontor). Ore types, ore mines and cave entrances are listed as not available from the game data.

### Changed

- **Upgrade notes:** no environment, database or secret changes are required. The map images (about 8 MB of WebP tiles and overlays) are part of the repository and the container image. Node serves only `/map/index.html`, tiles and overlays matching a strict pattern; Cloudflare `_headers` revalidates `/map/*`. The map frame stores its filter state in the visitor's browser only. Rollback: deploy the previous release; no data migration is involved.

## [0.6.0] - 2026-11-04

### Fixed

- Mention only verified self-service requesters; admin-entered buyer names no longer cause a ping to the creating admin.
- Persist bounded per-order synchronization backoff, preserving duplicate-safe ticket/help recovery across bot restarts.
- Preserve archived open tickets during unchanged startup refreshes, and retain announcement-channel support.

### Added

- Forum tickets for new website requests, requester mentions, Member claim/finish buttons, synchronized German status tags, and optional in-progress/cancelled tags. Existing text-channel messages stay supported.
- Scoped support requests with an optional reason, staff-role notification, claimant/admin resolution, and visible website help state and ticket links.
- Durable creation/notification reservations, recovery after ambiguous Discord responses, and guarded admin retry for unconfirmed ticket creation.

### Deployment

- Update web and bot together, grant thread permissions, and configure forum tags; see [forum setup](docs/forum-tickets.md). No new environment variables or SQL migrations. Back up the database before upgrading; rollback to software without forum support requires stopping the bot and restoring the matching pre-upgrade database/image together.

## [0.5.0] - 2026-11-04

### Added

- Show each good's icon from the [Anvil Empires Wiki](https://anvilempires.wiki.gg) in the goods catalog, the item dialog (with recipe ingredients), the order and request lists, order details with their material plan, and next to every position of the order form. All 125 catalog goods have an icon, served locally from `/art/items/`; `apps/web/scripts/fetch-item-images.mjs` refreshes them. Vehicles and siege engines additionally get Image/3D-model tabs in the item dialog when a structure model is installed. See [docs/item-images.md](docs/item-images.md).
- Pinned structures in the crafting planner's plan graph and full graph show two tabs: the wiki image and an interactive 3D model (rotate, zoom and pan by mouse, touch or keyboard; tier selection with the build-list tier preselected). three.js is served locally from `/vendor/three/`; models come from an optional local import (`apps/web/scripts/import-structure-models.mjs`) into `public/models/structures/`, which is not committed. Without models the tab says so. See [docs/structure-models.md](docs/structure-models.md).
- Show each structure's icon from the [Anvil Empires Wiki structures page](https://anvilempires.wiki.gg/wiki/Structures) in the crafting planner's search results, build list, plan and full graphs, individual trees and detail panel. 283 of 335 building sites match a wiki structure by in-game code name; the remaining ones show a neutral placeholder. The icons are served locally from `/art/structures/`, the planner sandbox now allows same-origin images, and `apps/web/scripts/fetch-structure-images.mjs` refreshes them after planner data updates.

### Changed

- **Upgrade notes:** no environment, database or secret changes are required. The planner sandbox CSP now allows same-origin scripts and connections plus `'wasm-unsafe-eval'`; Node and Cloudflare `_headers` serve `/model-viewer.js`, `/vendor/three/*` and `/models/structures/*` with `Access-Control-Allow-Origin: *`. The extracted 3D models are **not** part of this release or its container image: until `apps/web/public/models/structures/` is provided at build time, the planner's 3D tab reports that no models are installed and goods show only their image. Rollback: deploy 0.4.1; no data migration is involved.

### Maintenance

- Refresh React types, UI dependencies, form resolvers and Docker login/build actions; regenerate the build fingerprint for the combined lockfile. Explicitly defer ESLint >=10 and TypeScript >=7 in Dependabot until their lint peers support them.

- Consolidate compatible Dependabot updates, align React's client/server packages, refresh pinned CI actions, and migrate the D1 test fixture to Miniflare 5.
- Group related patch/minor dependency updates, keep Node type definitions on Node 24, and reject incompatible peer dependencies during installation. ESLint 10 and TypeScript 7 remain deferred until the lint stack supports them.

## [0.4.1] - 2026-11-04

### Fixed

- Replace the startup retry button with an accessible, localized loading indicator and automatic recovery from transient failures. Pause retries offline/in hidden tabs, respect rate limits, time out hung requests, and offer Discord sign-in when a session has expired.
- Reduce signed-in startup from three sequential permission checks to one shared bootstrap request. Refresh permissions and private data on each poll while keeping the unchanged public catalog in page memory.
- Preload application modules and revalidate Docker-served assets with ETags to avoid downloading unchanged files. No environment, database, or secret changes are required.

## [0.4.0] - 2026-11-04

### Added

- Let Discord Members and approved clan-role holders create website requests and view only their own requests, with server-owned buyer identity and immediate clan approval/revocation.
- Separate Kontor administration (`DISCORD_ALLOWED_ROLE_IDS`) from Member requests/claiming (`DISCORD_MEMBER_ROLE_IDS`). Clan roles grant request access only.
- Post requested items as Discord embeds with claim/finish buttons, fresh membership checks, atomic claim ownership, and Kontor-admin completion override.

### Changed

- **Workflow migration:** update both web and bot, pass the new Member variable to the web service, and keep ordinary Member roles out of the admin allowlist. Old ordering slash commands are removed; general Discord administrator permission and legacy bot staff roles no longer grant access. Existing orders and volumes are retained. See [upgrade instructions](docs/member-requests.md).

### Documentation

- Document `dev` as the development/integration branch and one `feature/<feature-name>` branch per additional feature, with merges flowing through `dev` into `main`; align agent and contributor guidance.
- Rewrite the root README in English with project branding, CI/release/container badges, a Docker quick start, deployment comparison, and documentation navigation.

## [0.3.3] - 2026-11-04

### Fixed

- Explain denied management access after Discord sign-in with a localized dialog describing the required community membership and approved role. Offer sign-out or continued visitor browsing, with keyboard focus restoration and mobile layout coverage.
- Verify successful OAuth without an allowed role remains denied in the shared SQLite/D1/PostgreSQL contract and browser session checks.

## [0.3.2] - 2026-11-04

### Fixed

- Keep the version button stationary when update checks show feedback, and make feedback visible on mobile. Add geometry and viewport checks across four widths in DE/EN.
- Make Discord setup instructions Docker-first, retain the separate ZIP launcher as an optional alternative, and clarify bot service restart/recreation steps in DE/EN.

## [0.3.1] - 2026-11-04

### Fixed

- Fix Discord OAuth account creation on Docker/SQLite by disabling incompatible async Better Auth transactions for the synchronous better-sqlite3 driver. PostgreSQL retains async auth transactions; SQLite migration transactions are unchanged.
- Cover first-time and returning OAuth callbacks, persisted sessions and replay rejection in the shared SQLite/D1/PostgreSQL contract with mocked Discord responses.

### Changed

- Stable container releases also publish `latest`; prereleases and main builds keep their existing tags. Add a guarded manual workflow to promote an already verified stable image without rebuilding it.

## [0.3.0] - 2026-11-04

### Fixed

- Avoid reusing stale HTTP connections across synchronous container restarts in the Docker smoke test.

- Normalize the bundled Windows bot launcher to CRLF so source generation matches both existing and fresh Git checkouts.

### Added

- Display the shared tooling version in the app, expose public no-store release metadata, and offer a localized accessible update notice with optional reload, versioned assets, and an unsaved-form warning. Saved planner data, language, and sessions are preserved.

- Publish verified main/release container images to GHCR with source/SemVer tags, pinned actions, build provenance, and SBOM; document image deployment and GitHub Pages limitations.

- Better Auth Discord OAuth with encrypted tokens, persisted sessions, and fresh community guild/role authorization on protected requests.
- Shared D1, standalone SQLite, and optional PostgreSQL adapters, auth migrations, and persistence/auth contract tests.
- Docker image and Compose services with environment-based secrets, persistent storage, optional PostgreSQL and gateway bot.
- Direct Cloudflare build, target checks, Wrangler dry-run/deploy/migration/secret commands, and deployment/backup runbooks.

### Changed

- **Authentication migration:** Sites identity headers and first-login ownership no longer grant management access. Configure Discord OAuth, official guild ID, and allowed role IDs; every allowed role grants full management. Existing data remains in its state record.
- Bot bundles now use the standalone bridge credential without requiring a Sites service token. Keep the existing bot-token encryption key when retaining encrypted credentials.
- Browser QA uses a disposable SQLite server and real signed fixture sessions; background polling pauses in hidden tabs.
- Database provider selection does not transfer data; cross-provider migration remains a separate task.

## [0.2.0] - 2026-11-04

### Changed

- Move `website/` to `apps/web/`; update automation/hosting working directories accordingly.
- Add project documentation in `docs/`, agent context in `ai/`, contributor/security guidance, and repository conventions.
- Establish a shared tooling version, checked release preparation, root development commands, and CI.

### Fixed

- Replace the broken external browser-test helper with a local headless Chromium/axe suite and retained CI reports.
- Correct accessible names, heading order, dialog labeling, definition-list markup, and table headers; add skip navigation and focus styling.
- Improve mobile control sizing and planner reflow; make planner tabs keyboard-operable and separate recipe controls from disclosure labels.
- Resolve the local migration directory explicitly and apply migrations through Wrangler's ledger.

## [0.1.0]

- Imported baseline: public catalog and crafting planner, DE/EN UI, protected administration, D1 state persistence, and Discord bot bundle.
- No historical release tag or date is asserted for this baseline.
