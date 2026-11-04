# Roadmap

Implemented: repository layout, SemVer tooling, generated-source checks, mobile/accessibility regression suite, Workers/D1 and Node/SQLite runtimes, optional PostgreSQL, Better Auth Discord roles, and Compose configuration. See [verification](verification.md) for what was executed; implementation does not imply a live rollout.

## Deployment acceptance

- Configure owner-controlled OAuth credentials, official guild and allowed role IDs, and canonical origins on staging targets.
- Complete live Discord OAuth, allowed/disallowed membership, revocation, logout, bot connection, and token-refresh smoke checks.
- Run the Docker build/start/restart suite on a Docker-capable host and observe remote CI.
- Measure Worker CPU, requests, D1 usage, and Discord rate limits; decide Free-plan suitability from real usage.
- Rehearse database restoration and retain matching secret recovery material.

## Storage evolution

- Normalize orders, clans, settings, and audit records into indexed relational tables with transactions and versioned exports.
- Add an idempotent, verified import preserving IDs/revisions for existing state and cross-provider migrations.
- Test migration interruption, backup restore, and upgrade rollback on each backend.
- Keep SQLite single-instance; choose PostgreSQL when concurrent writers/multiple instances warrant it.

## Authorization and bot evolution

- Preserve the requester/Member/Kontor policy documented in [member requests](member-requests.md); add finer-grained admin privileges only with an agreed action policy.
- Membership is checked on every protected request. If Discord traffic requires caching, specify and test an explicit revocation bound first.
- Consider signed HTTP interactions plus a durable outbox to replace the always-on gateway and its polling; see [bot alternatives](discord-auth-and-bot.md).

## Accessibility and maintenance

- Continue WCAG 2.2 AA regression checks at 320, 390, 768, and 1440 CSS pixels in both languages, including the planner iframe.
- Complete manual screen-reader, real-device, zoom, text-spacing, and exhaustive error-state checks before claiming conformance.
- Replace fragile string-based UI generation incrementally; address inherited lint debt and decide the project's license.

Versions are assigned when releases are prepared. The current prepared version stays 0.2.0, with these feature changes under Unreleased until a reviewed minor release is prepared.
