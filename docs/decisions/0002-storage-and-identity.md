# ADR 0002: dual runtimes and Discord identity

Status: accepted · 2026-11-04

The owner selected both Workers + D1 and self-hosted Docker Compose, with SQLite as the self-hosted default and PostgreSQL optional. The implementation shares the API, domain rules, generated UI, Better Auth schema model, and authorization policy. SQLite/D1 and PostgreSQL use dialect-specific migrations and the same behavioral contract tests.

Workers retains Vinext for the shell and uses D1 bindings. Docker uses Node.js 24, a persistent SQLite volume, and a small HTTP adapter serving the same shell/assets; PostgreSQL can replace its database adapter. The existing revisioned state record remains intact. Normalization and cross-provider data transfer are separate migrations, not implied by changing a connection URL.

Better Auth performs Discord OAuth. Every protected request checks the configured official guild and explicit allowed role IDs using `guilds.members.read`. No membership cache means revocation takes effect on the next protected request; outages deny access. The initial policy grants full management to any allowed role. No first-login ownership or Sites identity header bypass remains. The catalog and planner remain public.

The gateway bot uses an independent bridge credential and may run as an optional Compose service. A future signed HTTP-interactions implementation could remove the always-on gateway process, but is not part of this change.

Consequences: maintain both database dialects and test the shared contract; keep SQLite single-instance; measure Cloudflare Free CPU/request limits; plan explicit backups and credential recovery. Live rollout still needs owner-controlled OAuth credentials, guild/role IDs, a canonical origin, and a selected account/host. Deployment runbooks document these inputs and verification limits.
