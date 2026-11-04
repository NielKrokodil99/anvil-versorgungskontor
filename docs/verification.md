# Verification record

Date: 2026-11-04 · branch: `dev/refactor` · prepared version: `0.2.0`

## Environment and scope

Local Linux checkout with a disposable D1 database and mock operator identity. Node.js 24.22.2 was used for the final checks/build and preview. Headless Chromium 155.0.8059.79 is controlled by Playwright Core 1.64.1; accessibility scans use axe-core 4.14.0. No hosted site, production data, Discord bot connection, or OAuth credentials were modified.

## Results

| Check | Result |
| --- | --- |
| `npm run check` | Passed: release-tool tests, domain/localization/planner tests, TypeScript, synchronized versions, and generated-source consistency |
| `npm run build` | Passed on Node.js 24; Worker/client/SSR artifacts produced |
| `npm run db:migrate:local` | Applied the existing migration to local D1 using the migration ledger |
| `npm run test:api` | Passed on Node.js 24: visitor access, authorization, export redaction, persistence, and concurrent order acceptance |
| `npm run test:browser` | Passed on Node.js 24: 96 audits, zero axe violations, zero document-overflow failures, zero uncaught browser errors |
| Git whitespace check | Passed |
| GitHub Actions | Configured; remote CI has not been executed from this local branch |

The browser matrix uses widths of 320, 390, 768, and 1440 CSS pixels in German and English. It covers visitor landing/catalog, catalog dialog, embedded planner and all three tree views, operator orders/clans/settings, new-order form, and order-detail dialog. It checks document overflow, uncaught runtime errors, skip navigation, dialog Escape/focus restoration, and planner tab keyboard navigation. The sandboxed planner is scanned directly in addition to its host page.

Screenshots and detailed axe results are generated under ignored `apps/web/test-output/`. CI retains that directory as `browser-verification` for 14 days. The browser runner initializes a local operator and creates test orders; use only a disposable preview database.

## Limits and remaining review

This is an automated regression baseline, not a WCAG conformance certificate. Axe marks some checks incomplete: contrast over gradients/pseudo-elements, symbolic accessible labels, links within text, and cross-frame inspection. Direct frame scans supplement the cross-frame limitation; incomplete results remain in the report for manual review.

Manual screen-reader testing, real mobile devices, 200%/400% zoom, text spacing, touch gestures, and exhaustive error/empty-state workflows remain outstanding. Representative mobile and desktop screenshots were visually inspected. Live Discord operations and the future Better Auth/standalone SQLite implementation are outside this verification scope.
