# ADR 0002: SQLite and Discord identity direction

Status: proposed · 2026-11-04

The target is a standalone SQLite-backed service using Better Auth for Discord OAuth and server-side authorization against configured roles in the official community guild. The current Worker/D1 and Sites identity remain active until a migration is implemented and tested.

A persistent local SQLite file needs a runtime with a durable filesystem. The current Cloudflare Worker cannot simply be given a local database path. Prototype a Node service with a persistent volume, transactions, migrations, and backups, then decide whether to retain the Worker adapter as an alternative deployment.

OAuth establishes who the user is. Guild membership and allowed role IDs separately determine what actions they may perform. Store Discord IDs as strings, keep access/refresh tokens server-side, and define revocation/cache behavior explicitly. The public catalog and planner can remain anonymous while all tooling mutations enforce the role policy.

Do not add inactive OAuth configuration or pretend the current bot role checks protect the website. Actual guild/role IDs, owner migration, runtime/driver choice, and deployment destination are inputs to the future implementation.
