# Security

Do not put tokens, private exports, or personal bot archives in public issues. Report vulnerabilities privately to the repository maintainer through an existing private contact channel. A dedicated security address has not yet been configured.

Website access uses Better Auth Discord sessions plus a fresh server-side role check against the configured community guild. Every allowlisted role currently grants all management actions. Public catalog/planner access stays anonymous. Incoming Sites identity headers and first-login ownership are not authorization mechanisms. Account linking is disabled; OAuth tokens are encrypted at rest and token-management endpoints are server-only.

Configure the exact HTTPS origin and Discord redirect URI. HTTP is allowed only for loopback development and the explicitly enabled private Compose bot connection. Keep session secrets, bot encryption keys, bridge credentials, OAuth client secrets, database backups, and personal bot bundles private. Retain recovery copies of encryption keys; losing them prevents decrypting saved credentials.

The bot bridge credential permits the documented bridge operations across the Kontor. It is not a human session or a fine-grained per-bot identity. A compromised credential can access and mutate order data; rotate it and restart/reconfigure all bot clients if disclosed. Do not forward bridge credentials across redirects.

Review authorization, same-origin writes, bounded requests, export redaction, and optimistic concurrency when changing the API. Discord outages/rate limits fail closed. Auth rate limits use Cloudflare's trusted connecting-IP header on Workers, and the socket peer on Node (reverse-proxy clients share that bucket). Never trust arbitrary client-supplied forwarding headers.

Test-only session seeding and fake Discord responses live under `apps/web/test/`; production entrypoints never load them. Never expose the disposable test server beyond loopback. Deployment and recovery steps are in [Docker](docs/deploy-docker.md) and [Cloudflare](docs/deploy-cloudflare.md).
