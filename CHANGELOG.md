# Changelog

This project follows [Semantic Versioning](https://semver.org/). Versions cover the web application and bundled Discord tooling together.

## [Unreleased]

## [0.7.0] - 2026-11-04

### Added

- Add a public **World map** page with an embedded, dependency-free viewer for both playtest worlds (Calligo02 and Calligo01): game map textures as WebP tiles, area borders and names, named places, towns, bandit camps/fortresses, shipyards, berry/branch/berry-bush/fishing spawn points and forest density by tree type, with layer toggles, search, zoom/pan, grid and tooltips. Ore mines, surface ore deposits and cave entrances are documented as absent from the client data. See [world map](docs/world-map.md).
- Add world map filters: every object type toggles separately with match counts, search by place, area or type, region and area filters, lore sites (statues, cairns), and the saved filter state (URL hash and browser storage, also inside the Kontor). Ore types, ore mines and cave entrances are listed as not available from the game data.

### Changed

- **Upgrade notes:** no environment, database or secret changes are required. The map images (about 8 MB of WebP tiles and overlays) are part of the repository and the container image. Node serves only `/map/index.html`, tiles and overlays matching a strict pattern; Cloudflare `_headers` revalidates `/map/*`. The map frame stores its filter state in the visitor's browser only. Rollback: deploy the previous release; no data migration is involved.

### Maintenance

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
