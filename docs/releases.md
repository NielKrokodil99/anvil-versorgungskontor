# Versioning and releases

The web app and bundled Discord tooling share one [Semantic Versioning 2.0.0](https://semver.org/) version. `apps/web/package.json` is the canonical value; the root orchestration package and application lockfile must match it. `npm run version:check` enforces consistency. Version tags and GHCR images are published deliberately after validation; changing a package version alone does not publish a release.

The compatibility surface is the HTTP API, bot bridge operations and slash commands, export/import formats, persisted data upgrades, and documented tooling commands. Internal file moves are recorded as tooling migration notes.

- Patch: compatible fixes and documentation corrections.
- Minor: compatible features; during `0.x`, also potentially breaking changes, clearly labeled in the changelog with migration steps.
- Major: incompatible public-contract changes after `1.0.0`.
- Prereleases may use an explicit value such as `0.3.0-rc.1`. Build metadata is not used by this repository's release preparer.

Conventional Commit subjects make history readable; they do not automatically decide or publish a version. The maintainer reviews compatibility and chooses the bump.

1. Keep changes under `## [Unreleased]` in `CHANGELOG.md`.
2. Run `npm run release:prepare -- patch` (or `minor`, `major`, an explicit higher SemVer). It updates all version fields and dates the Unreleased notes. It refuses empty notes, invalid versions, and downgrades. It does not commit, tag, or push.
3. Run `npm run generate` to regenerate the release metadata and versioned assets. Run the documented checks and browser/API suite; review the generated diff and migration notes.
4. Commit as `chore(release): vX.Y.Z` and merge through review.
5. From the reviewed clean release commit, create an annotated `vX.Y.Z` tag and push it deliberately. The tag workflow verifies version agreement and runs CI, then publishes the matching GHCR container image when all checks pass. It does not deploy an application server.
6. Publish release notes and deploy the verified image or Worker through the chosen hosting process after CI passes. Never move an existing release tag. Record deployment and database migration results separately.

Releases should include the migration/rollback instructions and verification scope. Retain third-party notices; project licensing still needs an explicit owner decision, so this refactor does not invent a license.

Container tags and digest-based deployment are documented in [GitHub hosting](github-hosting.md). Main pushes publish the moving `main` image only after verification; numbered tags require an explicit matching SemVer release. Stable releases also update `latest`; prereleases and main builds never do. The manual promotion workflow can backfill the alias from an existing verified stable release without rebuilding it.

## Version display and browser updates

The footer shows the running version (for example `v0.3.0`). Clicking it checks for updates immediately. The UI also checks on startup, every five minutes while visible, and when returning to a tab after at least a minute. `GET /api/version` returns only `{version, buildId}` without authentication and with `Cache-Control: no-store` on both runtimes. The build ID is a deterministic content hash of authored runtime inputs; it detects same-version redeployments and rollbacks as well as new releases. It contains no secrets or timestamps.

When the deployed server has a different build, a non-modal DE/EN notice offers **Reload now** or **Later**. It never reloads automatically or takes keyboard focus. Later dismisses that build for the current page lifetime; clicking the version checks again. Offline checks fail quietly unless requested manually. Changed form fields trigger a confirmation before reloading; save unfinished work first. Saved planner state, language preferences, cookies, and database records are not cleared.

HTML and version responses are not stored; app, translation, update-notice, stylesheet, and planner URLs carry the build identifier. Mutable assets require cache revalidation in Node and via Cloudflare `_headers`. The reload uses a fresh navigation URL, not the nonstandard `reload(true)` argument. There is no service worker or application cache to purge. Do not configure a reverse proxy to override these cache headers or ignore version query parameters.

The initial loading circle reports connection progress rather than cache completion. It retries failed startup data requests automatically without reloading the document. Node serves unchanged static assets with ETag/304 responses; authenticated API data always remains `no-store`. See [startup and refresh](architecture.md#startup-and-refresh) for retry behavior.

This detects software **already deployed to your host**. It does not poll GitHub, pull a container, or deploy a Worker. Update the image/Worker using the deployment runbook first; existing tabs then offer to load the new UI. Tabs from releases before this feature need one manual reload. Keep the same origin and persistent volume to retain browser plans and server data. Existing authentication migration requirements are documented in the changelog and deployment guides.

## Explicit publication without CI

The normal automatic path still requires verification. A maintainer may explicitly request a CI-skipped change: use `[skip ci]` on the pushed commit, record local validation and its limits, then manually dispatch **Publish container** (`container.yml`) on `main`. This checks manifest/lockfile/changelog version agreement and builds/pushes `main`, the package version and `latest` with provenance/SBOM, without running the verification workflow. Use a new stable package version; never reuse an already published numbered image for different code. Record the published digest and manual workflow run separately from CI results.
