# Changelog

This project follows [Semantic Versioning](https://semver.org/). Versions cover the web application and bundled Discord tooling together.

## [Unreleased]

### Fixed

- Mention only verified self-service requesters; admin-entered buyer names no longer cause a ping to the creating admin.
- Persist bounded per-order synchronization backoff, preserving duplicate-safe ticket/help recovery across bot restarts.
- Preserve archived open tickets during unchanged startup refreshes, and retain announcement-channel support.

### Added

- Forum tickets for new website requests, requester mentions, Member claim/finish buttons, synchronized German status tags, and optional in-progress/cancelled tags. Existing text-channel messages stay supported.
- Scoped support requests with an optional reason, staff-role notification, claimant/admin resolution, and visible website help state and ticket links.
- Durable creation/notification reservations, recovery after ambiguous Discord responses, and guarded admin retry for unconfirmed ticket creation.

### Deployment

- Reserved for **0.6.0**, after the separately developed 0.5.0 3D viewer. Merge/release is on owner hold. Update web and bot together after release, grant thread permissions, and configure forum tags; see [forum setup](docs/forum-tickets.md). No new environment variables or SQL migrations.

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
