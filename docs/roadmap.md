# Roadmap

These are future milestones, not implemented features. Versions are assigned when releases are prepared, not promised here.

## 1. Repository and verification foundation

- Organize application code, documentation, agent notes, and automation.
- Establish SemVer, changelog, reproducible generation, and CI.
- Make mobile and accessibility regressions visible through headless Chromium and axe, with manual review recorded separately.

## 2. Standalone SQLite storage

- Define repository interfaces for orders, clans, settings, and audit events; keep domain rules independent of Cloudflare.
- Choose a supported Node runtime/SQLite driver and deployment with a persistent writable volume. Keep the current D1 adapter during migration.
- Introduce normalized tables, foreign keys, transactions, indexes, a migration ledger, and schema-version metadata in exports.
- Prototype an idempotent import of the existing JSON snapshot, preserving IDs and revision semantics. Verify counts and business invariants before cutover.
- Exercise concurrent order acceptance, backup/restore, upgrade failure, and rollback from a pre-migration backup. Do not call a file copy of a live WAL database a verified backup.
- Acceptance: the same domain/API contract tests pass against both adapters; a documented restore drill succeeds; restarting the app preserves data.

## 3. Better Auth with Discord community roles

- Add Better Auth's Discord provider and SQLite-backed user/account/session tables after choosing the standalone runtime.
- Configure the official community **guild ID** and explicit allowed **role IDs** on the server. The project owner must supply these IDs and the OAuth application credentials; do not infer them from names or an invitation URL.
- Request identity scopes required by Better Auth plus `guilds.members.read`. Use the user's OAuth token server-side with Discord's current-user guild-member endpoint to obtain roles for the configured guild. Membership alone grants no tooling permissions.
- Centralize action authorization on every protected API route. Deny absent membership, missing roles, expired authorization, and failed membership checks. Define separate operator and administrator role policies; keep bot identities separate.
- Use a bounded membership cache (proposed maximum 60 seconds), fresh checks for privileged changes, and a tested role-revocation path. Rate limits and Discord outages must not silently grant access.
- Retain public catalog/planner access unless the owner explicitly changes that policy. Remove first-login ownership assignment during the migration and explicitly map the current owner.
- Acceptance: allowed role succeeds; wrong guild/no role fails; role removal blocks access within the configured bound; logout, expired token, CSRF protection, direct API access, and outage cases are tested. Tokens and secrets never reach client bundles/logs.

## 4. Accessibility and responsive maintenance

- Target WCAG 2.2 AA for public and operator workflows, including the embedded planner.
- Run browser checks at 320, 390, 768, and 1440 CSS pixels, both languages, with keyboard navigation, dialogs, and representative planner data.
- Record manual screen-reader, zoom, focus order, touch, and text-spacing checks before asserting conformance. Automated axe passes are a regression signal, not certification.

Primary references: [Better Auth Discord](https://better-auth.com/docs/authentication/discord), [Better Auth SQLite](https://better-auth.com/docs/adapters/sqlite), [Discord current-user guild membership](https://docs.discord.com/developers/resources/user#get-current-user-guild-member), [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Reviewed 2026-11-04; recheck APIs when implementation begins.
