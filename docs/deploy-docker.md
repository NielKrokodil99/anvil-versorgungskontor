# Docker Compose: SQLite by default, PostgreSQL optional

Run these commands from the repository root with Docker Engine and Docker Compose v2. The image uses Node.js 24, runs as a non-root user, and serves the shared generated UI and API. SQLite data persists in the `kontor-data` volume at `/data/kontor.sqlite`. Migrations run transactionally at startup, once per migration. Use one web instance for SQLite and a local disk volume.

Prebuilt GHCR images can also be used without a local build; see [container publishing and image deployment](github-hosting.md).

## Configure and start

```sh
cp .env.example .env
chmod 600 .env
```

Fill `.env` locally. Generate **three independent values**, for example with `openssl rand -hex 32`, for `BETTER_AUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, and `BRIDGE_KEY`. The encryption key must be exactly 64 hexadecimal characters. Keep these values stable across container restarts and back them up securely; rotating them requires a planned session/token migration or reauthorization.

| Variable | Value |
| --- | --- |
| `BETTER_AUTH_URL` | Canonical public HTTPS origin, no path, e.g. `https://kontor.example.org`; HTTP loopback is allowed for local testing |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Discord OAuth application credentials |
| `DISCORD_GUILD_ID` | Official community server ID; shared by website authorization and bot |
| `DISCORD_CHANNEL_ID` | Forum/text channel ID, passed to web; overrides the legacy stored channel |
| `DISCORD_BOT_TOKEN` | Bot token, passed only to the bot service |
| `DISCORD_ALLOWED_ROLE_IDS` | Comma-separated Kontor admin role IDs from that server |
| `DISCORD_MEMBER_ROLE_IDS` | Comma-separated Member role IDs for website requests and Discord claiming |
| `BETTER_AUTH_SECRET` | Random session/OAuth encryption secret, at least 32 characters |
| `TOKEN_ENCRYPTION_KEY` | Separate 32-byte hex key for stored bot credentials |
| `BRIDGE_KEY` | Separate random credential for the bot bridge, at least 32 characters |
| `DATABASE_PROVIDER` | `sqlite` by default; `postgres` for an external PostgreSQL database |
| `DATABASE_URL` | Only for external PostgreSQL; configure TLS according to that server's policy |
| `BIND_ADDRESS`, `PORT` | Host binding, default `127.0.0.1:3000` |

Register `BETTER_AUTH_URL` + `/api/auth/callback/discord` as the exact OAuth redirect in the Discord Developer Portal. A listed role grants **all** website management actions; there is currently no separate read-only/operator/admin role matrix. Member roles allow requests and Discord claiming; active clan roles allow requests only. See the [permission matrix and upgrade steps](member-requests.md).

```sh
docker compose config --quiet
docker compose up --build --detach --wait web
docker compose logs --tail=50 web
```

Compose reads `.env`; application secrets are runtime environment variables, never Docker build arguments. `.dockerignore` excludes local credentials and databases. Avoid sharing rendered `docker compose config` output or container inspections: they can contain secrets. `config --quiet` validates without printing the configuration.

For production, put a TLS reverse proxy in front of the loopback binding, preserve the public Host/Origin, and set the canonical HTTPS origin before starting. If the proxy itself is a container, connect it to the Compose network and proxy to `web:3000`. Do not expose plain HTTP publicly. The Node server derives the request origin from configuration and overwrites its internal client-IP header. It does not trust arbitrary forwarded IP headers; users behind one reverse proxy share an authentication rate-limit bucket (60 requests/minute/path). Configure any per-client throttling at that trusted proxy.

`GET /healthz` checks database connectivity. Visit the public catalog without signing in, then complete Discord sign-in using an approved member. Remove that member's allowed role and confirm the next protected request is denied. Restore it, sign out, and confirm `/api/state` returns 401. Test wrong-role and non-member accounts before opening access.

## Optional gateway bot

Set `DISCORD_GUILD_ID`, `DISCORD_CHANNEL_ID` and `DISCORD_BOT_TOKEN` in `.env`. For custom Compose files, pass `DISCORD_CHANNEL_ID: ${DISCORD_CHANNEL_ID:-}` to **web**. The bot receives server/channel settings through its authenticated bridge. Start both services:

```sh
docker compose --profile bot up --detach --wait
```

The bot reaches `http://web:3000` over the private container network using `BRIDGE_KEY`; the explicit HTTP opt-in applies only to that internal connection. It does not mount or open the database. No Sites platform token is required. Keep Discord's Interactions Endpoint URL empty for this gateway implementation. Only run one gateway instance per configured bot.

The bot validates its token first and prints an invitation with the required permissions before checking channel access. Find it with `docker compose logs bot` or on **Discord & setup**. The page shows read-only server/channel configuration, validation/connection status and the test-order button. No second token entry is needed for Docker. Missing configuration or access is retried about once per minute; the validated invite stays available. Invalid tokens do not produce an invite.

If `DISCORD_CHANNEL_ID` is unset, an existing database channel remains active. New installations must set the variable. Environment values take precedence and cannot be overwritten by the settings API. Recreate web after environment changes and restart/recreate bot when changing its server/channel.

Forum tickets require extra thread permissions and named forum tags; see [forum setup](forum-tickets.md). Changing the channel only affects new requests.

## Optional PostgreSQL service

Set `POSTGRES_PASSWORD` to a strong URL-safe value (a random hex value works). Use the same Compose files for every lifecycle command:

```sh
docker compose -f compose.yaml -f compose.postgres.yaml config --quiet
docker compose -f compose.yaml -f compose.postgres.yaml up --build --detach --wait web
```

The override selects PostgreSQL 17, a private network connection, database/user `kontor`, and the `postgres-data` volume. It does not publish a database port. Add `--profile bot` before `up` to run the bot alongside it. For an existing external PostgreSQL service, use the base file with `DATABASE_PROVIDER=postgres` and `DATABASE_URL` instead. Startup takes a PostgreSQL advisory migration lock and applies dialect-specific SQL transactionally.

Switching providers creates/selects a different database. It **does not transfer existing data**. No cross-provider import tool is included yet; plan and verify a migration separately. Keep credentials URL-encoded when supplying a connection string.

## Backups, updates, and rollback

For SQLite, create a consistent online backup through SQLite's backup API; do not copy a live database without its WAL:

```sh
mkdir -p backups
docker compose exec web node server/backup.mjs /data/backup-2026-11-04.sqlite
docker compose cp web:/data/backup-2026-11-04.sqlite ./backups/
```

Choose a new filename for each backup. The helper refuses overwrites and checks integrity. Store backups encrypted outside the host and retain the corresponding secrets separately. Backups include user/session records; the UI's redacted order export is not a database backup.

To restore SQLite, stop **both web and bot**, retain the current volume as a recovery copy, and use a one-off container with the volume mounted to replace `/data/kontor.sqlite` with the verified backup. Remove stale `kontor.sqlite-wal`/`kontor.sqlite-shm` only while all database users are stopped; preserve ownership for container user `node` (UID 1000). Start the app version matching the backup and repeat the health, sign-in, and order checks. Rehearse on a separate Compose project before production recovery.

For PostgreSQL, use `pg_dump`/`pg_restore` with the same server major version and a consistent backup policy; retain migration history and auth tables. Never use `docker compose down --volumes` during normal updates: it deletes persistent data.

Before upgrading, back up the database and pin the source revision/image. Run `docker compose up --build --detach --wait web` (with the PostgreSQL override when applicable). Environment changes also require `up`; `restart` does not apply changed configuration. Restore the matching pre-upgrade database and image if a migration is incompatible; do not blindly roll back only the application.

Local validation status is recorded in [verification](verification.md). `npm run test:docker` builds and smoke-tests an isolated Compose project on a Docker-capable host and removes only its own test volume afterward. Real OAuth and host TLS remain deployment checks.
