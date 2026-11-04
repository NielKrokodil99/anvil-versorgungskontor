# Verification record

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
