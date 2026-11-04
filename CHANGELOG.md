# Changelog

This project follows [Semantic Versioning](https://semver.org/). Versions cover the web application and bundled Discord tooling together.

## [Unreleased]

- Document Cloudflare free-tier limits, Docker/SQLite and optional PostgreSQL deployment choices, Discord authentication, and alternatives to the Sites-dependent bot bridge.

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
