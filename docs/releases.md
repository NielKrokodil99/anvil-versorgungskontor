# Versioning and releases

The web app and bundled Discord tooling share one [Semantic Versioning 2.0.0](https://semver.org/) version. `apps/web/package.json` is the canonical value; the root orchestration package and application lockfile must match it. `npm run version:check` enforces consistency. This refactor prepares `0.2.0`; it does not publish a release.

The compatibility surface is the HTTP API, bot bridge operations and slash commands, export/import formats, persisted data upgrades, and documented tooling commands. Internal file moves are recorded as tooling migration notes.

- Patch: compatible fixes and documentation corrections.
- Minor: compatible features; during `0.x`, also potentially breaking changes, clearly labeled in the changelog with migration steps.
- Major: incompatible public-contract changes after `1.0.0`.
- Prereleases may use an explicit value such as `0.3.0-rc.1`. Build metadata is not used by this repository's release preparer.

Conventional Commit subjects make history readable; they do not automatically decide or publish a version. The maintainer reviews compatibility and chooses the bump.

1. Keep changes under `## [Unreleased]` in `CHANGELOG.md`.
2. Run `npm run release:prepare -- patch` (or `minor`, `major`, an explicit higher SemVer). It updates all version fields and dates the Unreleased notes. It refuses empty notes, invalid versions, and downgrades. It does not commit, tag, or push.
3. Run the documented checks and browser/API suite; review the generated diff and migration notes.
4. Commit as `chore(release): vX.Y.Z` and merge through review.
5. From the reviewed clean release commit, create an annotated `vX.Y.Z` tag and push it deliberately. The tag workflow verifies version agreement and runs CI, then publishes the matching GHCR container image when all checks pass. It does not deploy an application server.
6. Publish release notes and deploy the verified image or Worker through the chosen hosting process after CI passes. Never move an existing release tag. Record deployment and database migration results separately.

Releases should include the migration/rollback instructions and verification scope. Retain third-party notices; project licensing still needs an explicit owner decision, so this refactor does not invent a license.

Container tags and digest-based deployment are documented in [GitHub hosting](github-hosting.md). Main pushes publish the moving `main` image only after verification; numbered tags require an explicit matching SemVer release.
