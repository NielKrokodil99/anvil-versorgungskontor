# Maintainer handoff

Updated: 2026-11-04

Working branch: `dev/refactor`. Starting commit: `561d6bd` on `main`. The initial working tree was clean.

The repository has moved from `website/` to `apps/web/`. Framework/runtime integrations remain inside that app; root scripts orchestrate commands without npm workspaces. Project docs are in `docs/`, durable agent notes in `ai/`.

Current implementation: Vinext + Cloudflare Worker/D1; a revisioned JSON state record; Sites ChatGPT authentication; bundled Discord bot; a generated vanilla-JS UI with a sandboxed imported planner. Read the architecture and security notes before changing these boundaries.

Owner goals: standalone SQLite storage, Better Auth Discord OAuth with official community guild role authorization, accessible/mobile UI, professional repository layout, and semantic tooling releases. Only the foundation and UI verification belong to this refactor; storage/auth migrations are documented future milestones.

Known follow-ups: explicit project license; guild/allowed-role IDs and OAuth app setup; deployment/runtime decision for SQLite; manual screen-reader/device checks; incremental removal of fragile string-based UI generation; inherited lint debt. Never guess guild or role IDs.

Scope update (2026-11-04): the owner explicitly authorized Better Auth Discord implementation and requested two deployment paths: Workers + D1, and self-hosted Docker Compose with persistent SQLite and environment-based secrets. Optional PostgreSQL is part of the storage direction. This authorization supersedes the earlier local-refactor-only scope; it does not select a live account, host, guild, or role IDs. See the deployment-options and Discord-auth documents.

Validation results live in [docs/verification.md](../docs/verification.md). Keep that record and the changelog aligned with actual outcomes.

Foundation milestones: `937b378` (layout/docs/versioning), `ec541d7` (CI/local migrations). Final UI verification on Node.js 24.22.2 and Chromium 155 passed 96 audits across four widths and both languages. Tests/types/build/API checks pass. Axe incomplete/manual-review items are documented; full WCAG conformance is not asserted. Browser outputs remain ignored under `apps/web/test-output/`. Remote CI has not been run, and no release tag or deployment was created.
