# Maintainer handoff

Updated: 2026-11-04

Integration target: `main` (owner authorized merging `dev/refactor` on 2026-11-04). Starting commit: `561d6bd` on `main`. The initial working tree was clean.

The repository has moved from `website/` to `apps/web/`. Framework/runtime integrations remain inside that app; root scripts orchestrate commands without npm workspaces. Project docs are in `docs/`, durable agent notes in `ai/`.

Current implementation: shared Better Auth Discord authorization and API; Workers/Vinext/D1 plus Node HTTP/Docker/SQLite and optional PostgreSQL; revisioned JSON domain state with CAS; separate relational auth tables; bundled Discord gateway bot using a standalone bridge key. The generated UI and sandboxed planner are shared. Sites identity headers and first-login ownership grant no access.

The owner requested both runtime paths, environment-based secrets, and regular milestone commits. Deployment guides are `docs/deploy-cloudflare.md` and `docs/deploy-docker.md`; `.env.example` contains names but no credentials. Every website-allowlisted role currently grants all management actions. Bot staff/clan roles remain separate. Never guess guild/role IDs.

Known follow-ups: real staging credentials and live OAuth/refresh/bot smoke checks; Docker engine execution; remote CI; manual screen-reader/device checks; explicit project license; domain table normalization/import; fragile UI generation and inherited lint debt. SQLite-to-PostgreSQL changes do not migrate data automatically.

Scope update (2026-11-04): the owner explicitly authorized Better Auth Discord implementation and requested two deployment paths: Workers + D1, and self-hosted Docker Compose with persistent SQLite and environment-based secrets. Optional PostgreSQL is part of the storage direction. This authorization supersedes the earlier local-refactor-only scope; it does not select a live account, host, guild, or role IDs. See the deployment-options and Discord-auth documents.

Validation results live in [docs/verification.md](../docs/verification.md). Keep that record and the changelog aligned with actual outcomes.

Foundation milestones: `937b378` (layout/docs/versioning), `ec541d7` (CI/local migrations). Final UI verification on Node.js 24.22.2 and Chromium 155 passed 96 audits across four widths and both languages. Tests/types/build/API checks pass. Axe incomplete/manual-review items are documented; full WCAG conformance is not asserted. Browser outputs remain ignored under `apps/web/test-output/`. Remote CI has not been run, and no release tag or deployment was created.

Implementation milestone: `83e9c82` adds the dual runtimes, Discord roles, migrations, UI login, Compose and test scaffolding. Shared auth/storage contracts pass locally on SQLite, Miniflare D1, and temporary PostgreSQL 18.6. A direct Cloudflare build/dry-run used fake IDs only. CI provisions PostgreSQL 17 and includes Docker smoke tests. No Docker executable/engine is available locally; do not claim a container was run. QA uses `npm run dev:test`, actual signed test sessions, and an injected fake Discord responder—not a production auth bypass.

Temporary local tooling: Node 24.22.2 under `/tmp/kontor-node24-runtime/node_modules/node-linux-x64/bin`, PostgreSQL test binaries under `/tmp/kontor-postgres-check`. These are not project dependencies. Test-only cookies/reports stay ignored. Production native SQLite requires Node 24 and approved dependency lifecycle scripts.

Final validation also exercises the actual built Worker (`npm run test:worker`), which caught and now guards a Vinext Request-wrapper/workerd compatibility issue in OAuth POST handling. The final Node browser run passed all 96 audits plus intercepted Discord redirect and server-side logout. SQLite online backup/integrity/reopen checks pass. Compose/CI YAML and documentation links were checked; container execution remains a CI/host follow-up.

Container workflow milestone (2026-11-04): CI now calls `.github/workflows/container.yml` only after verification succeeds on main/version-tag pushes. GHCR publication uses the job token, pinned actions, full-SHA/main/SemVer tags, and linux/amd64. PR/dev runs build and test without publishing. `docs/github-hosting.md` explains image pulls and why Pages cannot host the shared SQLite/API/auth service. No Pages deployment was configured.

Workflow validation: actionlint 1.7.7, YAML parsing, documentation links, `npm run check`, and Git whitespace checks passed. Docker/remote Actions were not run locally. Git fetch failed for lack of HTTPS credentials; neither `gh` nor its login configuration was visible to the agent after the user's first retry. A local main merge is authorized; fetch current remote main before pushing once credentials are available, preserve remote changes, and never force-push to bypass divergence or branch protections.

Remote integration follow-up (2026-11-04): GitHub authentication was restored; `main` was pushed. CI exposed a CRLF/LF mismatch in the generated Windows launcher, fixed in `f00cef1`, and a stale test HTTP connection across synchronous Docker restarts, fixed in `98ce002`. The full verification job now passes on GitHub, including PostgreSQL 17, D1, Worker, browser, and actual Docker startup/restart checks. This supersedes the earlier unverified-remote/Docker limitations. The bundled Docker bot is documented as the primary setup path; the Windows ZIP remains optional. Website role allowlists remain environment-based, while bot staff/clan roles are configured in the management UI. Live Discord OAuth/bot operations still need real credentials.

The same run successfully published `ghcr.io/nielkrokodil99/anvil-versorgungskontor:main` and its full-SHA tag. The verified image digest is `sha256:65c4c5269919017463f9a3742a80d7c33efa0c9efc2a6627adaa551f32dcfea2` (source `98ce002`). Publication does not imply live deployment or live Discord verification.


Release preparation (2026-11-04): owner authorized finishing SemVer releases and requested an in-app version plus optional cache reload notice. Feature milestone `8b6fb68` adds generated `lib/release.json`, shared public `/api/version`, versioned assets, and a DE/EN non-modal notice. `0.3.0` is prepared with synchronized manifests/lockfile/changelog. Run `npm run generate` after future version bumps. Build IDs hash authored runtime inputs and normalize CRLF; generated release/shell/bot metadata is excluded to avoid cycles. Do not clear localStorage/cookies to update the UI. The detector sees already-deployed builds, not new GitHub releases; no container is pulled automatically.

Local 0.3.0 tests/types/build/API/Worker checks passed; headless Chrome passed 98 audits and update interactions including retained plans/language/session and canceled dirty-form reload. See verification.md. Main/tag CI must pass before claiming numbered GHCR publication. No live Discord or application deployment is implied. The pre-existing standalone compose/env under ~/Documents/versorgunskontor contains private generated keys and must never be committed or dumped.


Stable image alias (2026-11-04): the owner requested `latest` for stable releases. Container metadata now uses `latest=auto` with only SemVer/SHA/main rules, so prereleases and main do not emit latest. `promote-stable.yml` can backfill or repair the alias from GitHub’s latest stable release after verifying successful tag CI at the same commit; it preserves and compares manifest digests. This changes publishing policy only; the application remains 0.3.0 and existing Git tags must not be moved.


OAuth hotfix (2026-11-04): the owner’s Docker host reached Discord callback but failed with better-sqlite3’s “Transaction function cannot return a promise.” Node runtime incorrectly enabled async Better Auth adapter transactions for both providers. Enable them only for PostgreSQL; SQLite uses sequential operations, like D1. New `test/oauth-fixture.mjs` completes genuine callback routing with mocked token/profile endpoints, including new/returning users, sessions and replay rejection; the shared contract now uses this instead of seeded accounts. It reproduced the exact failure before the fix, then passed SQLite/D1/PostgreSQL. No production auth bypass or database reset was added. Patch release 0.3.1 will update latest after CI.


UI patch 0.3.2 (2026-11-04): version-check feedback used to become a footer flex child and shift the version button left; mobile CSS also hid it. A wrapper now anchors an absolutely positioned status message above the button. Regression checks measure identical geometry before/after successful and failed requests in DE/EN at four widths. Chrome passed 106 audits; local API/unit/type/version checks passed. The Discord settings page remains necessary for bot guild/channel/staff configuration and status/test actions. Its DE/EN copy is now Docker-first with the separate ZIP launcher optional. Preserve generated-source discipline and never run browser checks concurrently with generation, which temporarily rewrites app.js during the existing pipeline.
