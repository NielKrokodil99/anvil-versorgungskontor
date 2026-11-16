# Verification record

## v0.7.4 release preparation (2026-11-16)

PR #30 [verification run 43774197423](https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/runs/43774197423) passed the full application checks (including PostgreSQL), build, Worker, D1, API, existing browser suite and new price-book browser checks. The run failed only when GitHub rejected the optional 128-file diagnostic upload because the account artifact-storage quota was full. Docker verification was skipped after that upload failure. The workflow now treats diagnostic upload as optional and emits a visible warning on failure; test failures still block publication, and Docker remains required. No stored artifacts were deleted and no billing settings were changed.

The owner explicitly authorized merging and publishing, then selected v0.7.4 because the existing v0.7.3 tag already points to the earlier forum hotfix. Normal release verification and container publication remain required for the new tag; their final outcome must be checked before claiming a published image. No live host deployment is included.

## Price book integration (2026-11-16)

On Windows with Node 24.22.1 and local Chrome:

- Compared all 248 imported category/name/price/note tuples and all seven model assumptions against the original extracted Excel source: identical. The generated XLSX download is byte-for-byte identical to the prepared input workbook.
- `npm run generate` and `npm run check` passed, including generated-file consistency, 2 repository tests, 69 web tests, TypeScript and version checks. One PostgreSQL test was skipped because no test PostgreSQL service was configured. The original installer encountered a Windows SQLite build fallback; installing with `npm ci --ignore-scripts` made the packaged prebuilt SQLite runtime available, and the SQLite authentication/persistence contract passed.
- `npm run build` passed. Existing framework source-map/configuration warnings remain.
- `node apps/web/test/prices-browser.mjs` passed against the normal Node HTTP server and anonymous bootstrap, in DE/EN at 390px and 1440px. It covers all 248 visible names, 184 pictured cards, category/search/sort, favorite persistence, valid and invalid calculator quantities, missing prices, model notes, navigation, no horizontal overflow, every referenced image, XLSX MIME/content and source-path denial. Axe WCAG A/AA audits for the page and item dialog reported no violations. Desktop/mobile screenshots were visually reviewed. The test is included in the existing `test:browser` command for CI.
- Built Worker smoke assertions passed, including both price assets, image MIME, XLSX MIME, cache revalidation, D1 bridge and auth boundaries. The command then exited nonzero during temporary-directory cleanup with Windows `EPERM`; this is a cleanup limitation, not a claimed clean Worker test run.

The unrelated full browser suite, Docker and PostgreSQL checks were not rerun locally. No live Discord, hosted deployment, release or container publication was performed.

## Forum rejection retry hotfix, 0.7.3 (2026-11-04)

The owner confirmed the live site was running 0.7.2 with both containers up. Stored bot status showed connected with Discord HTTP 403/code 50001 (Missing access), while unsynced order versions had reached 142 and 213. After correcting forum permissions, the owner confirmed delivery worked. This is an owner-reported live result on 0.7.2, not an agent-run Discord smoke test or proof of 0.7.3 deployment.

Reproduced a separate code defect: definite forum creation rejection called `retryForumTicket`, incrementing the order version before `markSyncError` could persist the original version's error/backoff. The regression failed before the fix and passed afterward, proving stable versions, retained 403/50001 diagnostics, no Discord calls during cooldown, increasing backoff and eventual successful recovery. Automatic reservation release now preserves version; explicit admin recovery still increments it. Sync failures log only order number, HTTP/API code, redacted operation and the application's error text. Submission rate-limit wording now explicitly requires a manual retry.

Node 24.22.2 validation passed: `npm run check`, production build, API, D1, built Worker, and focused Chromium 155 startup/setup tests. All eight DE/EN mobile/desktop axe audits passed with no violations, and the browser tests verify the corrected message for both upstream rejection and local cooldown suppression. The full unrelated browser suite, PostgreSQL and local Docker startup/persistence were not rerun. No migration or environment change is needed. Publication follows the owner's continuing CI-skipped main/image instruction and is recorded separately when complete.

## Membership budget hotfix, 0.7.2 (2026-11-04)

The owner's 0.7.1 screenshot confirms `DISCORD_RATE_LIMITED` with `Retry-After: 285` while the bot is connected. The urgent follow-up replaces eight-second private-data polling with budget-aware scheduling, a one-minute minimum, and a slower learned fallback after rate limiting. Per-account Node checks are serialized with a bounded queue and share cooldowns across tabs without caching permissions. Deferred background reads return empty 204 responses; manual operations fail closed during cooldown and are never replayed automatically. Successful last-budget mutations keep their success feedback while the next refresh waits.

Node 24.22.2 validation passed: `npm run check` (including SQLite authorization and new scheduling tests), `npm run build`, `npm run test:api`, `npm run test:d1`, `npm run test:worker`, and final `npm run generated:check`. After adding the bounded queue and learned fallback, the membership-gate unit tests passed again; the final build includes those changes. The focused Chromium 155 startup and bot-setup suites passed, with eight DE/EN 320/1440px axe audits and no violations or uncaught runtime errors. They cover header-driven polling, shared cooldown response handling, manual suppression, successful last-budget submission, no mutation replay, resumed refresh, role-loss rendering, offline/hidden behavior and real request timeout. Initial sandbox socket restrictions were resolved by running disposable local checks with execution approval. A browser assertion initially expected an already-submitted test button to be enabled; the final test correctly verifies that it stays disabled until refresh.

The complete unrelated browser suite, PostgreSQL and actual Docker startup/persistence were not rerun locally. No local Docker engine or live Discord credentials were used. Node cooldown state is process-local; Worker instances remain request-scoped and rely on browser pacing between requests. No configuration or migration change is required.

Main/dev and `v0.7.2` point to `d6aabf43beeb5471a4d4b560ca5e65bf2769ed88`. [Manual publication 41903830833](https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/runs/41903830833) succeeded; the Verify workflow was skipped under the owner's continuing instruction. Anonymous GHCR manifest/config reads verified `0.7.2` and `latest` at `sha256:3e17a8a11cc74f56b42924c6d4828b47befb113af06f50cee0670c3d528e8691`, version 0.7.2, expected revision and linux/amd64. [Release notes](https://github.com/NielKrokodil99/anvil-versorgungskontor/releases/tag/v0.7.2) are published. The image was built/published but no live host deployment or live Discord smoke test was performed.

## Environment bot setup and membership recovery, 0.7.1 (2026-11-04)

The owner explicitly requested the merged 0.7.0 main baseline (`0f15e2e`), the membership retry fix (`e460e53`), environment-based setup, a main push without CI, and an updated Docker image. Integration retains the map and earlier forum/viewer features. `DISCORD_CHANNEL_ID` is passed to web; effective server/channel settings reach bot through the authenticated bridge. Legacy stored channels remain a fallback. Startup validates the bot token and emits an invite before testing channel access, then retries missing access automatically. The app displays configuration and validated status without requiring a second token entry.

Node 24.22.2 validation passed: `npm run check`, `npm run build`, `npm run test:api`, `npm run test:d1`, `npm run test:worker`, the added bridge startup lifecycle test, and actionlint for the publication workflow. Tests cover environment precedence without copying the channel override into storage, rejection of conflicting API settings, guarded heartbeat metadata, no token in heartbeat/logs, early invitation despite missing channel access, automatic recovery after invitation, and failed-token status clearing. Membership retry and revocation checks remain green.

Chromium 155 completed **161 unique accessibility/layout audits**, zero violations, overflow failures or uncaught runtime errors. The initial full browser run completed 106 audits before stalling in a screenshot with a simulated clock. The setup test now checks its layout without that screenshot; a fresh fixture run completed every remaining suite (including setup, startup, version updates, requesters, 3D viewer, map and OAuth/logout). The final optional package-invite refinement was covered in that successful continuation. This is a split validation record, not a claim that the original full command exited successfully. English mobile setup was also visually inspected.

PostgreSQL and actual Docker startup/persistence were not run locally; no Docker engine is installed. The owner-requested publication uses a manual main-only container workflow after these local checks. Normal automatic verification remains intact; the release commit uses `[skip ci]`. [Manual publication run 41898459333](https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/runs/41898459333) succeeded for `17a43a3f76b603f76ef568f3c2b5c4f7cb578b48` (main/dev and `v0.7.1`). Only this workflow-dispatch publication ran for that commit; normal CI was skipped. Anonymous manifest/config reads verified `0.7.1` and `latest` share `sha256:34c4109c5f7a4f843c00640fa4382e25d60bfa673c1f22e4a5580ef1bc0887a8`, with the expected revision, version 0.7.1 and linux/amd64 platform. [Release notes](https://github.com/NielKrokodil99/anvil-versorgungskontor/releases/tag/v0.7.1) are published. No live host deployment or live Discord action was performed, and the original production membership error's upstream status remains unconfirmed.

## Membership-check 503 diagnosis and retry handling (2026-11-04)

Live read-only checks confirmed version 0.6.0, healthy storage and anonymous bootstrap returning 200. The owner confirmed a credential-free request from the web container to Discord's public gateway endpoint returns 200. Authenticated failures take roughly 200–300 ms in the supplied screenshot, with the generic membership-check error. No authenticated live request or upstream response was available; a Discord rate limit remains a hypothesis, not a confirmed production diagnosis.

Fixture reproduction demonstrated that rate limits with a retry delay, upstream 503s and timeouts all produced the same response without Retry-After. Added regressions distinguish these failures (including response-body timeouts), verify credential-free logs and delay rounding/fallback, and prove no private state is returned on failure and current roles are checked after recovery. Browser regressions cover cooldowns during startup and signed-in polling, role revocation on recovery, localized causes and failed bot setup without a second refresh/unhandled rejection.

On Node 24.22.2, `npm run check`, `npm run build`, `npm run test:api`, `npm run test:d1` and `npm run test:worker` passed. The focused Chromium startup suite passed, including real request timeout, offline/hidden-tab recovery and the new polling/setup regressions. Its four DE/EN 320/1440px startup accessibility audits passed with no axe violations or overflow. An initial new message-rendering regression on numeric DOMException codes was caught by the real-timeout test and corrected before the successful rerun. The complete 149-audit suite, PostgreSQL and actual Docker were not rerun locally. No updated release image or live host deployment is claimed.

## Forum 0.6.0 release and Docker publication (2026-11-04)

The owner authorized merging and publishing the forum release. PR #11 merged into main at `3f974f5e1ac7dc86bc9c80f8f629b7675707d4f7`; its tree matches the already verified PR head `9dc41cb`. The annotated `v0.6.0` tag points to this merge, and [release notes](https://github.com/NielKrokodil99/anvil-versorgungskontor/releases/tag/v0.6.0) are published.

[Release run 41889212985](https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/runs/41889212985) passed generated-source/type/version checks, SQLite/PostgreSQL/D1 contracts, production build, built-Worker smoke, API/headless-Chrome tests, actual Docker build/startup/persistence and Compose PostgreSQL configuration checks, followed by GHCR publication. The separate [main run 41889148048](https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/runs/41889148048) also passed verification and publication for the moving `main` image.

Anonymous registry manifest/config reads confirmed `ghcr.io/nielkrokodil99/anvil-versorgungskontor:0.6.0` and `latest` share digest `sha256:8fdd1bcf8cfafb9bfe8d5b89c91b195057e4f11f0f9f8340ff933f61dfe923a8`. The image declares version `0.6.0`, source revision `3f974f5e1ac7dc86bc9c80f8f629b7675707d4f7`, and `linux/amd64`. No local Docker engine, production host deployment or live Discord test is claimed. Web and bot must be updated together; follow the forum permissions/tag setup and backup/rollback steps in the release notes.

## World map review fixes, PR #13 (2026-11-04)

Addresses the review of `73d7ad2`: the map's pointer handler no longer captures pointer events from the zoom controls, so mouse clicks on +, − and fit work again; a saved hash with an empty layer list (`l=`) or overlay list (`o=`) restores as an explicitly empty selection, while a hash without these keys keeps the defaults. The map frame now has a `main` landmark (axe best-practice `landmark-one-main`).

`test/map-browser.mjs` is part of `npm run test:browser`: axe (WCAG 2.0–2.2 A/AA plus best-practice) on the Kontor page and the map frame at 390/1440px in DE/EN, real mouse clicks on all three zoom controls, *none* restored after a reload in the Kontor and from a standalone hash, defaults for a hash without a layer list, and a forged state message ignored. A new map unit test covers the decoding of empty and missing selections.

After merging `main` with release 0.5.0 (PR #12) into the branch: `npm run check` (generated-asset drift, 40 web tests with 39 passed and 1 skipped, root tests, typecheck, `Version 0.7.0 is consistent`) and `npm run build` passed on Node 24.17.0. The full browser suite ran against the disposable `test/start-server.mjs` with headless Microsoft Edge: **149 audits**, zero axe violations, overflow failures or runtime errors, including the 3D viewer checks from 0.5.0 and the new map checks; exit 0. As in earlier records it ran from a temporary copy that only converts screenshot paths with `fileURLToPath` for Windows. Not run locally: `test:api`, `test:worker`, `test:d1`, Docker (CI covers them).

After merging `main` with release 0.6.0 (PR #11, forum tickets) and the dependency follow-ups (PR #22): `npm run check` (55 web tests with 54 passed and 1 skipped, `Version 0.7.0 is consistent`) and `npm run build` passed locally with the previously installed UI package versions; CI verifies the fresh install. The disposable `test/start-server.mjs` served the merged build (`/api/version` 0.7.0, map page and tiles).

## World map filters, `feature/map-filters` (2026-11-04)

Local `npm run check` (generated-asset drift, 33 web tests with 32 passed and 1 skipped, root tests, typecheck, version check) and `npm run build` passed on Node 24.17.0. The six map tests now also verify the eight-field point format and area indexes, that every requested filter type is a layer or listed as missing from the game data (with English texts), and that the Kontor only stores plain, bounded map hashes from its own frame. The map data was regenerated with the extraction pipeline; tiles and overlays are byte-identical to the previous import.

A focused Playwright run with local headless Microsoft Edge against the real Node server (visitor access, port 5199) passed 15 checks: DE/EN at 1440px and DE at 390px without runtime errors or document overflow; axe (WCAG 2.0–2.2 A/AA tags) without violations on the Kontor page and inside the map frame; text search, exact type search, region and area filters with correct match counts; all/none and single toggles; state saved by the Kontor, restored after a reload (frame source and new-tab link) and in a standalone tab from the URL hash; a forged `kontor-map-state` message from outside the frame was ignored; the mobile filter panel opens without overflow. The full `npm run test:browser`, `test:api`, `test:worker`, `test:d1` and Docker checks were not run for this branch.

## World map page, `feature/interactive-map` (2026-11-04)

Local `npm run check` (generated-asset drift, 31 web tests with 30 passed and 1 skipped, root tests, typecheck, version check) and `npm run build` passed on Node 24.17.0 (the Node bundled with Visual Studio; no system Node was available). The four new map tests verify the embedded data, every referenced tile/overlay (all far below 25 MiB), projection consistency of all points, and the Node static allowlist. The Worker build output contains `/map/index.html` and all tiles.

The real Node HTTP server (test runtime, visitor access, port 5199 because 5173 was occupied) served the page, tiles (`image/webp`) and overlays and returned 404 for traversal and `worlds.json`. A focused Playwright run with local headless Microsoft Edge loaded the embedded sandboxed map frame in DE and EN at 1440px and DE at 390px with no runtime errors and no document overflow; axe (WCAG 2.0–2.2 A/AA tags) found no violations on the Kontor page or inside the map frame. World switching, layer toggles and keyboard zoom/pan worked. The full `npm run test:browser`, `test:api`, `test:worker`, `test:d1` and Docker checks were not run for this branch. The in-app preview browser of the agent blocks sandboxed iframes (also the existing planner), so it was not used for the embedded view.

The map projection was validated against the game data: Calligo01 town sites match `RegionConfig` exactly; trees and fishing spots follow the coastlines; a least-squares fit of 103 area centroids from the zone mask gives 124.9 units/px against the game's `Scale` 125.

## Forum 0.6.0 preparation for main (2026-11-04)

The owner authorized main integration and retargeting PR #11, superseding the former dev-only integration hold. `fafba43` combines the forum feature with main's 0.5.0 viewer/dependency baseline. Authored conflicts retain item images in forum order details and material plans alongside ticket links, support text and recovery actions; outputs were regenerated. A new browser assertion verifies that the combined forum details load their item images.

On Node 24.22.2, `npm run check`, `npm run build`, `npm run test:worker`, `npm run test:d1`, `npm run test:api` and the complete `npm run test:browser` passed for that integration. Chromium 155 passed **149 audits**, with zero axe violations, overflow failures or uncaught runtime errors, including forum and 3D-viewer interactions. PostgreSQL and actual Docker are CI gates, not claimed as local checks here.

Main subsequently advanced to `a5d7de7` (dependency follow-up PR #22). Those dependencies/workflows are also incorporated, manifests and lockfile retain 0.6.0, and generated assets were rebuilt. Check/build/built-Worker/D1 passed again on this dependency tree. The full local browser run above predates this last dependency update; final-head GitHub CI must validate all contracts, browser and Docker before merge. No final PR merge, release tag, image publication or live deployment was performed.

## Forum PR #11 CI fixture correction (2026-11-04)

Both verification runs on `78cc376` failed before API/browser tests: the disposable QA server created its clan-requester forum fixture through `createOrder`, which intentionally does not assign verified requester provenance. Its subsequent help action correctly returned 403. Reproduced locally, then changed the fixture to use `createRequest`; production authorization is unchanged.

On Node 24.22.2, `npm run test:api` and the full `npm run test:browser` passed against a fresh disposable server. Chromium passed all 146 audits with zero axe violations, overflow failures or uncaught runtime errors, including the eight forum screens and admin help-resolution/recovery interactions. Git whitespace checks passed. Updated-head GitHub verification, including Docker, must pass before integration; no live Discord actions were performed.

Merge-readiness inspection: PR #11 is a draft targeting `dev` (`a7a641e`) and GitHub reports it mergeable into that base. Viewer PR #12 is now merged into `main` (`bd04313`, version 0.5.0), but `dev` has not incorporated it. A branch simulation with `git merge-tree --write-tree --name-only origin/main HEAD` reported conflicts in `ui/base-app.js`, `ui/pagan-theme.css`, generated assets, changelog, handoff and this verification record. No branch was merged or release prepared; the owner hold remains in effect.

## Forum PR #11 review fixes (2026-11-04)

Local `npm run check`, `npm run build`, `npm run test:worker`, `npm run test:d1`, and the shared PostgreSQL 18.6 contract passed on Node 24.22.2. SQLite passed within `check`; all three storage providers exercised the new server-owned requester identity and persistent retry-deadline assertions. Git whitespace checks passed.

Regression fixtures cover admin/legacy orders without requester mentions, rejected forged requester identities, version-scoped exponential backoff across bot restarts, no per-order Discord calls or retry writes during cooldowns, explicit recovery and real changes bypassing old deadlines, stale sync results, restored archive state after successful/failed startup edits, and announcement-channel startup/post/edit compatibility.

No UI behavior changed; browser results in the original feature record below were not rerun for this revision. Updated-head remote CI and Docker verification remain pending. Discord calls are fixtures; no live server actions or release occurred. The forum merge hold remains in effect.

## Forum tickets, feature branch for reserved 0.6.0 (2026-11-04)

Implementation milestone `5563262` is on `feature/forum-tickets`. The owner explicitly requires **no merge or release until further instruction**. Package versions remain unchanged; 0.5.0 belongs to the separate 3D viewer. Feature CI may verify Docker, but this branch does not publish an image.

Local `npm run check`, `npm run build`, `npm run test:api`, `npm run test:worker`, `npm run test:d1`, and the shared PostgreSQL 18.6 contract passed. Headless Chromium passed **146 audits** with zero axe violations, page-overflow failures or uncaught runtime errors. After a final support-text wrapping refinement, all eight forum screens passed focused axe/layout and interaction checks with a long unbroken description; check/build/built-Worker also passed again. Mobile forum details were visually inspected. Documentation link targets and Git whitespace checks passed.

Coverage includes exact tag names and optional tags, preserved unrelated tags, requester-only mentions, current Member/Kontor permissions, clan-owner help, wrong-message rejection, one winner for concurrent creation/claims, help cooldown/resolution, one confirmed support notice, lost-response recovery across bot restart and archived threads, locked-thread handling, permanent-versus-ambiguous creation failures, explicit recovery, safe embed limits and escaped descriptions. Portal checks cover scoped ticket links, fixed German tag names in both languages, admin help resolution, and recovery confirmation/cancel behavior at 320/1440px. The existing requester/admin/anonymous/planner/update matrix remains green.

Discord HTTP responses were fixtures. No real threads, pings, credentials, production data or deployed host were used. A live server smoke test must verify forum visibility, permissions, tags and mention delivery after an authorized release. Automated accessibility tests do not certify full WCAG conformance; existing manual-review limits remain.

## Dependabot follow-ups (2026-11-04)

The combined updates from #15/#16/#17/#18/#20 passed a strict install, `npm ls --all`, `npm run check` (including SQLite), `npm run build`, `npm run test:d1`, and `npm run test:worker` on Node 24.22.2. Dependabot/workflow YAML parses successfully. Generated release metadata was regenerated from the reconciled lockfile. ESLint >=10 and TypeScript >=7 are deferred because their current lint peers reject them; strict peer checks remain enabled.

GitHub CI must verify the combined revision, including PostgreSQL, browser and actual Docker checks, before merging. The new login/build actions execute only in publication workflows, so PR CI alone cannot prove successful GHCR publication. Final run links/results belong in the replacement PR. No live Discord or production host deployment is claimed.

## Review fixes for the 0.5.0 release PR (2026-11-04)

Review of PR #12 found three viewer issues the suite missed: the waiting Image/3D tab bar was visible without models (`.tabs{display:flex}` overrode `hidden`), a slower older tier download could replace a newer selection, and the focusable canvas had no keyboard controls. All three are fixed.

- New `test/model-viewer-browser.mjs` (part of `npm run test:browser`) serves generated fixture models through request interception and checks the goods dialog (DE/EN) and the sandboxed planner. Reverting each fix individually made its assertion fail ("tab bar stays hidden without models", "a slower, older tier download must not replace the selected tier", "ArrowLeft ArrowLeft changes the view"). In the planner the test pins and switches tabs by keyboard, because pointer clicks after scrolling the tall iframe intermittently missed.
- Full browser suite against a disposable QA server (Edge headless, software WebGL as now configured for CI, Windows screenshot-path copy as before): **141 audits**, zero axe violations, overflow failures or runtime errors; exit 0. The standalone viewer check passed three consecutive runs.
- `generated:check`, web unit tests (32 passed, PostgreSQL skipped), root release tests, `typecheck`, `version:check` (0.5.0) and `test/visitor-api-check.mjs` passed.
- Not rerun locally after these fixes: production build, `test:worker`, D1, Docker (no server or build changes); CI covers them.

## Goods images and 3D models in orders and the catalog (2026-11-04, unreleased)

Checked on Windows 11 with Node 24.17.0 (Visual Studio bundle) and Microsoft Edge headless via the project's Playwright driver.

- `npm run generated:check` (now including `public/model-viewer.js`), web unit tests (32 passed, PostgreSQL contract skipped), root release tests (2/2), `npm run typecheck` and `npm run version:check` passed. New `test/item-media.test.mjs` checks that every mapped good exists in the catalog, every icon is a committed PNG with no orphans, model codes exist as planner building sites, and the rendered thumbnails, image panel and hidden Image/3D tab bar. The planner test now checks that vendored add-ons differ from npm only by the rewritten `'three'` import and that no import map remains.
- `test/visitor-api-check.mjs` and `test/local-api-check.mjs` passed against a disposable QA server (port 5182, `BETTER_AUTH_URL` set to match), including `/art/items/IconCookedBread.png`, a missing-icon 404 and `/model-viewer.js` with `Access-Control-Allow-Origin: *`.
- The full browser suite passed **138 audits** with zero axe violations, overflow failures or runtime errors (catalog, item dialog, order list, order detail, order and request forms at 320–1440 px in DE/EN). As before, it ran from an uncommitted copy that converts screenshot paths with `fileURLToPath`. The final tab-bar refinement (no lone Image tab for goods without a model) was made afterwards and covered by unit tests and the focused check below.
- A focused Edge check (SwiftShader WebGL) confirmed: the sandboxed planner (origin `null`) loads the shared viewer and renders a pinned gate; order rows, order-detail positions and material-plan lines show loaded icons; the order form icon follows the selected good; an English Iron Short Sword dialog shows only the image; the Siege Tower dialog reveals its tabs, renders the model, passes axe and supports arrow-key tab switching; no console errors.
- Not run: `npm run build`, `npm run test:worker` (new icon and viewer assertions added), D1, Docker, Firefox/Safari, real phones.

## Planner 3D structure models (2026-11-04, unreleased)

Checked on Windows 11 with Node 24.17.0 (Visual Studio bundle), dependencies installed with `npm ci --ignore-scripts`.

- `npm run generated:check`, web unit tests (28 passed, PostgreSQL contract skipped), root release tests (2/2), `npm run typecheck` and `npm run version:check` passed. New planner test covers the CSP, import map, copied three.js files and the tab markup.
- Static serving was checked against the real `server/http.mjs` on a database-free local server: three.js and model files return 200 with correct types and `Access-Control-Allow-Origin: *`; `package.json`, missing models and `../` paths return 404.
- Headless Edge (project Playwright driver, SwiftShader WebGL) loaded the planner in a sandboxed iframe (origin `null`): plan-graph wall with preselected T3, furnace, gate (from a skeletal mesh), grain mill and town keep (direct page) rendered with textures and no console errors; a structure without model shows the notice; English labels verified.
- Not run: `npm run test:api` and the full browser suite (port 5173 was occupied by another task's server), `npm run build`, `npm run test:worker` (new assertion added), D1, Docker, Firefox/Safari, real phones.

## Planner structure images (2026-11-04, unreleased)

Checked on Windows 11 with Node 24.17.0 (Visual Studio bundle) and Microsoft Edge 156 headless via the project's Playwright driver. Dependencies were installed with `npm ci --ignore-scripts` because no C++ build tools were available for the native SQLite rebuild; CI remains the reference for a clean install.

- Generated-source consistency, synchronized versions, TypeScript, root release tests (2/2) and all web unit tests passed (27 passed, the PostgreSQL contract skipped without `TEST_POSTGRES_URL`). New planner tests check that every mapped code exists in the imported planner data, every file is a referenced PNG with a safe name, the CSP allows `'self'` images, and the helper renders an image or a placeholder.
- `test/visitor-api-check.mjs` and `test/local-api-check.mjs` passed against the disposable QA server, including the new `/art/structures/IconWall.png` (`image/png`) and missing-file 404 checks.
- The full headless browser suite passed **138 audits** with zero axe violations, document-overflow failures or runtime errors. It was run from an uncommitted copy that only converted screenshot paths with `fileURLToPath`; the committed script's `URL.pathname` screenshot path does not work on Windows (pre-existing, Linux CI unaffected).
- A focused Edge check confirmed that the sandboxed planner iframe (origin `null`) loads the icons under `img-src data: 'self'` in DE and EN without console errors, and that lazily loaded icons appear on a 320px viewport once scrolled into view. Search results, build list, plan graph, full graph (283 icons, 52 placeholders) and the detail panel were inspected visually.
- Not run locally: `npm run build`, `npm run test:worker` (new icon assertion added), `npm run test:d1`, Docker, Firefox/Safari. Whether Safari honors `'self'` inside the sandboxed iframe is unverified; a failed load falls back to the placeholder.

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
