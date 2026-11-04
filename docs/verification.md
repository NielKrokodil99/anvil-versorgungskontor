# Verification record

## World map review fixes, PR #13 (2026-11-04)

Addresses the review of `73d7ad2`: the map's pointer handler no longer captures pointer events from the zoom controls, so mouse clicks on +, − and fit work again; a saved hash with an empty layer list (`l=`) or overlay list (`o=`) restores as an explicitly empty selection, while a hash without these keys keeps the defaults. The map frame now has a `main` landmark (axe best-practice `landmark-one-main`).

`test/map-browser.mjs` is part of `npm run test:browser`: axe (WCAG 2.0–2.2 A/AA plus best-practice) on the Kontor page and the map frame at 390/1440px in DE/EN, real mouse clicks on all three zoom controls, *none* restored after a reload in the Kontor and from a standalone hash, defaults for a hash without a layer list, and a forged state message ignored. Locally the module passed against the real Node server with headless Microsoft Edge; the full `test:browser` suite was not run locally because its fixed port 5173 was occupied (CI runs it). A new map unit test covers the decoding of empty and missing selections.

## World map filters, `feature/map-filters` (2026-11-04)

Local `npm run check` (generated-asset drift, 33 web tests with 32 passed and 1 skipped, root tests, typecheck, version check) and `npm run build` passed on Node 24.17.0. The six map tests now also verify the eight-field point format and area indexes, that every requested filter type is a layer or listed as missing from the game data (with English texts), and that the Kontor only stores plain, bounded map hashes from its own frame. The map data was regenerated with the extraction pipeline; tiles and overlays are byte-identical to the previous import.

A focused Playwright run with local headless Microsoft Edge against the real Node server (visitor access, port 5199) passed 15 checks: DE/EN at 1440px and DE at 390px without runtime errors or document overflow; axe (WCAG 2.0–2.2 A/AA tags) without violations on the Kontor page and inside the map frame; text search, exact type search, region and area filters with correct match counts; all/none and single toggles; state saved by the Kontor, restored after a reload (frame source and new-tab link) and in a standalone tab from the URL hash; a forged `kontor-map-state` message from outside the frame was ignored; the mobile filter panel opens without overflow. The full `npm run test:browser`, `test:api`, `test:worker`, `test:d1` and Docker checks were not run for this branch.

## World map page, `feature/interactive-map` (2026-11-04)

Local `npm run check` (generated-asset drift, 31 web tests with 30 passed and 1 skipped, root tests, typecheck, version check) and `npm run build` passed on Node 24.17.0 (the Node bundled with Visual Studio; no system Node was available). The four new map tests verify the embedded data, every referenced tile/overlay (all far below 25 MiB), projection consistency of all points, and the Node static allowlist. The Worker build output contains `/map/index.html` and all tiles.

The real Node HTTP server (test runtime, visitor access, port 5199 because 5173 was occupied) served the page, tiles (`image/webp`) and overlays and returned 404 for traversal and `worlds.json`. A focused Playwright run with local headless Microsoft Edge loaded the embedded sandboxed map frame in DE and EN at 1440px and DE at 390px with no runtime errors and no document overflow; axe (WCAG 2.0–2.2 A/AA tags) found no violations on the Kontor page or inside the map frame. World switching, layer toggles and keyboard zoom/pan worked. The full `npm run test:browser`, `test:api`, `test:worker`, `test:d1` and Docker checks were not run for this branch. The in-app preview browser of the agent blocks sandboxed iframes (also the existing planner), so it was not used for the embedded view.

The map projection was validated against the game data: Calligo01 town sites match `RegionConfig` exactly; trees and fishing spots follow the coastlines; a least-squares fit of 103 area centroids from the zone mask gives 124.9 units/px against the game's `Scale` 125.

## Startup recovery and loading performance, patch 0.4.1 (2026-11-04)

Local `npm run check`, `npm run build`, `npm run test:api`, `npm run test:worker`, `npm run test:d1`, and the shared PostgreSQL 18.6 contract passed on Node 24.22.2. Headless Chromium passed **138 audits** with zero axe violations, document-overflow failures or uncaught runtime errors. The mobile English loading screen was visually inspected. Documentation link targets and Git whitespace checks passed. [Release CI](https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/runs/41856850200) passed, including actual Docker startup/persistence and GHCR publication. Anonymous `0.4.1` and `latest` manifests match `sha256:7bae4a27b9081f9b2b2badfe68c732db79a91df881c1f75d1ce7dcb4db3ba388`. No production host or live Discord verification is implied.

The new startup cases cover visible loading before JavaScript, DE/EN at 320/1440px, reduced motion, exactly one bootstrap request, compact polling with retained catalog browsing, recovery after HTML proxy errors, a real 15-second hung-request timeout, Retry-After, offline and hidden-tab pauses, permanent-error/sign-in handling, and preserved document/local storage. Existing update, requester and denial interactions still pass. Shared storage tests verify one fresh Discord membership lookup per bootstrap, own-order isolation and immediate role revocation without exposing admin state. Node API tests verify strong/weak ETag revalidation, changed validators, and that bootstrap stays no-store.

Performance evidence is structural: signed-in startup drops from three sequential membership checks to one, later refreshes omit unchanged public catalog/recipes, modules preload, and unchanged Node assets return 304. Production latency was not benchmarked. Existing manual accessibility and real-device limitations remain; automated checks do not certify full WCAG conformance. No environment variables or database migrations change.

## Member requests and Discord fulfilment, release 0.4.0 (2026-11-04)

[Release CI](https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/runs/41852020258) passed, including PostgreSQL 17 and actual Docker build/startup/restart checks. GHCR publication completed; anonymous manifest checks confirmed `0.4.0` and `latest` both resolve to `sha256:e03487b273747013ba7151598dc599f92f4f74ae2151a6407b6aeeab3e837f74`. The feature was merged through `dev` into `main`; the old refactor and completed feature branches were removed. This does not deploy the owner’s application host.

`npm run check`, `npm run build`, `npm run test:api`, `npm run test:worker`, and the shared SQLite/Miniflare-D1/PostgreSQL 18.6 contract passed locally on Node 24.22.2. A direct Cloudflare build with fixture account/database IDs preserved separate Kontor/Member role variables; Wrangler dry-run validates the package without uploading it. The workflow change passed actionlint, documentation links were checked, and Git whitespace checks passed.

Headless Chromium passed **134 audits** in DE/EN with zero axe violations, document-overflow failures or uncaught runtime errors. The new Member and clan-only flows cover mobile/desktop submission, server-owned buyer identity, eligible clan selection, private lists, read-only details, keyboard focus and the absence of management controls. The existing anonymous/admin/planner/update/denial matrix remains covered. The English mobile request form and list were visually inspected. These automated checks do not constitute full WCAG conformance.

Shared storage tests cover own-order isolation, forbidden admin routes, cross-clan submission rejection, immediate clan disable/re-enable, Member role revocation and pending membership, message/guild/channel-bound Discord actions, rejected privilege flags, one winner for concurrent claims, claimant-only completion and Kontor override. Bot tests exercise item embeds, fresh member lookup after private acknowledgement, denial of generic Discord-admin and clan privileges, notification retries/edits, and selective removal of legacy commands. Fixture Discord responses were used throughout; no live Discord credentials, bot messages, or production data were used. Actual Docker verification and image publication are release-CI gates.

## Discord role-denial feedback, patch 0.3.3 (2026-11-04)

The UI now displays a DE/EN dialog after loading a signed-in session without management permission. Headless Chromium passed 110 accessibility/layout audits with zero axe violations, document-overflow failures or uncaught runtime errors. The added checks use a real signed session with fixture Discord membership lacking an allowed role at 320px and 1440px. They cover localized text/actions, focus entry and restoration, Escape, continued catalog browsing, sign-out invalidation, and protected API denial. Anonymous visitors and approved members do not receive the dialog. Mobile German and desktop English screenshots were visually inspected.

`npm run check` and `npm run test:api` passed. The shared successful-OAuth-without-a-role contract passed on SQLite, Miniflare D1 and temporary PostgreSQL 18.6. Discord HTTP responses are mocked; no live OAuth credentials or production database were used. The unchanged authorization policy still requires an allowed role on the configured community server. Docker and built Worker verification remain part of release CI; publication and live deployment are separate steps. Existing manual accessibility limitations still apply.

Date: 2026-11-04 · branch: `dev/refactor` · prepared version: `0.2.0`

## Environment and scope

Local Linux checkout with disposable SQLite, Miniflare D1, and PostgreSQL 18.6 databases. Authentication tests use real Better Auth sessions and fixture Discord responses. Node.js 24.22.2 was used for the final checks/build and preview. Headless Chromium 155.0.8059.79 is controlled by Playwright Core 1.64.1; accessibility scans use axe-core 4.14.0. No hosted site, production data, real Discord connection, or OAuth credentials were modified. Docker Engine/CLI is unavailable in this environment; the Node entrypoint was run directly.

## Results

| Check | Result |
| --- | --- |
| `npm run check` | Passed: release-tool, domain/localization/planner and SQLite auth/storage/backup tests, TypeScript, synchronized versions, and generated-source consistency |
| `npm run build` | Passed on Node.js 24; Worker/client/SSR artifacts produced |
| `npm run db:migrate:local` | Applied state and Better Auth migrations to local D1 using the migration ledger |
| `npm run test:worker` | Passed against the built Worker: UI/assets, D1 bridge, rejected spoofed identity, and persisted Discord OAuth initiation |
| `npm run test:d1` | Passed against actual Miniflare D1 with the shared authentication/storage contract |
| PostgreSQL contract | Passed against temporary PostgreSQL 18.6 using `TEST_POSTGRES_URL`; CI is configured for PostgreSQL 17 |
| SQLite backup/reopen | Passed: online backup integrity check, reopened backup payload equality, idempotent migrations, and persisted state after restart |
| Direct Cloudflare build/dry-run | Passed using fake account/database IDs; no upload or remote API mutation |
| Compose/CI YAML | Parsed successfully; this is not a Docker build or runtime test |
| Docker image/Compose smoke test | Implemented as `npm run test:docker` and added to CI; not executed locally because no Docker engine/CLI is installed |
| `npm run test:api` | Passed on Node.js 24: visitor access, authorization, export redaction, persistence, and concurrent order acceptance |
| `npm run test:browser` | Passed on Node.js 24: 96 audits, zero axe violations, zero document-overflow failures, zero uncaught browser errors; UI OAuth redirect intercepted locally and logout invalidated the server session |
| Git whitespace check | Passed |
| GitHub Actions | Configured; remote CI has not been executed from this local branch |

The browser matrix uses widths of 320, 390, 768, and 1440 CSS pixels in German and English. It covers visitor landing/catalog, catalog dialog, embedded planner and all three tree views, operator orders/clans/settings, new-order form, and order-detail dialog. It checks document overflow, uncaught runtime errors, skip navigation, dialog Escape/focus restoration, and planner tab keyboard navigation. The sandboxed planner is scanned directly in addition to its host page.

Screenshots and detailed axe results are generated under ignored `apps/web/test-output/`. CI retains screenshots, the browser report, and server log as `browser-verification` for 14 days; fixture cookies are excluded. The test server seeds a real signed session and the browser runner creates test orders; use only a disposable preview database.

## Limits and remaining review

This is an automated regression baseline, not a WCAG conformance certificate. Axe marks some checks incomplete: contrast over gradients/pseudo-elements, symbolic accessible labels, links within text, and cross-frame inspection. Direct frame scans supplement the cross-frame limitation; incomplete results remain in the report for manual review.

Manual screen-reader testing, real mobile devices, 200%/400% zoom, text spacing, touch gestures, and exhaustive error/empty-state workflows remain outstanding. Representative mobile and desktop screenshots were visually inspected. Live Discord OAuth completion/token refresh, bot operations, Docker execution, production TLS, D1 Free CPU budgets, and remote CI remain unverified. The SQLite restore test reopens a database backup locally; a full host/container recovery drill remains an operator acceptance step.

## Authorization contract coverage

SQLite, D1, and PostgreSQL run the same assertions: anonymous/forged-cookie/spoofed-Sites denial, allowed role access, immediate role revocation, pending membership denial, Discord outage failure, expired access tokens without refresh credentials, oversized requests, cross-origin writes, concurrent acceptance conflicts, export redaction, bridge key/operation checks, persisted OAuth state and redirect scope, invalid callback state, and logout invalidation. Missing guild membership and malformed/rate-limited responses are also checked. Successful live OAuth callback/refresh is not simulated or claimed.

The Cloudflare dry-run reported approximately 1.51 MiB total upload (435 KiB gzipped) for the tested build. This is packaging evidence, not a production CPU/performance measurement. Both runtimes retain the existing single revisioned domain state record; SQL normalization has not been implemented.

## Container workflow integration (2026-11-04)

`actionlint` 1.7.7 passed for the verification and reusable GHCR workflows. YAML parsing, documentation file links, `npm run check`, and Git whitespace checks passed. Official action tags were resolved to pinned commit SHAs. Publication is gated by the existing tests and Docker smoke check; only main/version-tag pushes can publish. No remote Actions run or GHCR image publication is claimed. GitHub fetch was blocked by missing HTTPS credentials in the agent environment during this change.

## Remote CI follow-up (2026-11-04)

The complete verification job passed on GitHub for `98ce002`, including PostgreSQL 17, Worker/D1 checks, browser audits, and an actual Docker build, SQLite startup/restart, and access checks. See [the workflow run](https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/runs/41827913704). This supersedes the initial remote-CI/Docker execution limitations above. CI revealed and verified fixes for checkout-dependent launcher line endings and stale HTTP connections in the restart test. Live Discord OAuth/refresh, a real gateway connection, production TLS and recovery drills remain separate deployment checks.

The same run successfully published `ghcr.io/nielkrokodil99/anvil-versorgungskontor:main` and its full-SHA tag. The verified image digest is `sha256:65c4c5269919017463f9a3742a80d7c33efa0c9efc2a6627adaa551f32dcfea2` (source `98ce002`). Publication does not imply live deployment or live Discord verification.

## Release 0.3.0: version display and update notice (2026-11-04)

Local release validation passed on Node 24.22.2 and headless Chromium 155: `npm run check`, `npm run build`, `npm run test:worker`, `npm run test:api`, and `npm run test:browser`. The browser suite now includes 98 audits with zero axe violations, zero document-overflow failures, and zero uncaught runtime errors. The new notice was visually inspected at 320px and audited in DE/EN. Existing manual accessibility limitations above still apply.

New behavioral checks cover visible SemVer, same-version build changes, focus preservation, Later/recheck, unsaved-form cancel/confirm, malformed version metadata, and reload preservation of saved planner data, language, and a real signed-in session. Node and built Worker checks verify public release metadata, non-stored HTML/version responses, and revalidated versioned assets. Cloudflare redirects the planner to `/planner/`; the static-header rule covers that redirected URL too. Release metadata tests verify deterministic hashing, CRLF normalization, and detection of source/version changes without reading auth or storage.

GitHub's release workflow remains the gate for fresh PostgreSQL/D1/Docker execution and GHCR publication. Local results do not assert that the numbered image has been published or deployed; consult the workflow and release page for those subsequent results.


## Stable container alias (2026-11-04)

Workflow-only change: `actionlint` 1.7.7 and Git whitespace checks passed. The pinned Docker metadata-action implementation confirms `latest=auto` emits latest for stable SemVer tags and excludes prereleases, SHA and main/raw tags. The manual promotion workflow’s read-only selection step was executed against GitHub and accepted published release `v0.3.0` with successful tag CI at its current commit. The registry mutation and digest comparison run in the **Promote stable image** workflow using the job-scoped package credential; consult that workflow run for publication results. No application release bump or runtime change is required.


## OAuth SQLite regression, patch 0.3.1 (2026-11-04)

A real deployment exposed `Transaction function cannot return a promise` during Discord account creation. The previous contract seeded user/account rows separately and checked OAuth initiation, so it missed Better Auth’s combined async `createOAuthUser` path. A new test drives the actual sign-in and callback routes with mocked Discord token/profile HTTP responses. Before the fix it reproduced the exact better-sqlite3 transaction stack and `unable_to_create_user` redirect.

The Node runtime now enables Better Auth adapter transactions only for PostgreSQL. SQLite uses the supported sequential adapter fallback, as D1 already did; synchronous migration transactions remain intact. No schema, role, cookie, or secret changes are required. First-time/returning callback completion, persisted session validity, OAuth state replay rejection, role revocation, and the existing API/storage checks pass locally on SQLite, real Miniflare D1, and disposable PostgreSQL 18.6. `npm run check` also passes. Provider HTTP responses are fixtures; this does not assert live Discord callback/refresh success.


## Version feedback and bundled bot instructions, 0.3.2 (2026-11-04)

The browser regression reproduced the version button moving from x=1340 to x=599.1875 at a 1440px viewport after a successful manual check. The new version-control wrapper positions feedback outside the footer flex layout and avoids the mobile rule that hides direct footer spans. Geometry checks cover successful and failed requests at 320/390/768/1440px in DE/EN, including visible feedback and viewport bounds.

The local Chrome suite passed 106 accessibility/layout audits with zero violations, overflow failures, or uncaught runtime errors. Mobile version feedback and the English settings page were visually inspected. API checks, generated consistency, unit tests, types and version checks passed. Discord setup now explains the bundled Docker service first, retains the ZIP path in an optional disclosure, and distinguishes restarting the bot from recreating it after an environment change. Bot configuration and authorization behavior are unchanged.
