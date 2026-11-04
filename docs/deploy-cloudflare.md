# Cloudflare Workers + D1 deployment

This target uses a Worker with static assets, D1, and Better Auth Discord sessions. It is a Wrangler deployment, not a static Pages upload: a static upload cannot run the API or authorization. See [costs and limits](deployment-options.md) before relying on the Free plan.

## Prepare the account and Discord application

Use Node.js 24. From the repository root run `npm run install:ci`. Log in with the pinned local Wrangler CLI, then create a **new** D1 database in the intended account:

```sh
cd apps/web
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js login
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 create anvil-kontor
cd ../..
cp .env.example .env
chmod 600 .env
```

Record the account ID and the returned D1 database ID as `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_D1_DATABASE_ID`. Choose the final HTTPS origin, for example the account's `workers.dev` URL for `anvil-versorgungskontor`, and set `BETTER_AUTH_URL` to that origin without a path. Set `DISCORD_CHANNEL_ID` to the forum/text channel ID for the separate gateway bot. Set `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, and comma-separated `DISCORD_ALLOWED_ROLE_IDS` (Kontor admins) and `DISCORD_MEMBER_ROLE_IDS` (Members). Do not infer the official guild or roles from names.

Register the exact `https://YOUR-HOST/api/auth/callback/discord` redirect in the Discord application's OAuth2 settings. The provider requests `identify`, `email`, and `guilds.members.read`. Kontor roles grant full management, Member roles allow requests and Discord claiming, and active clan roles configured in the UI allow requests only. See [member requests](member-requests.md).

Build commands load an env file only when explicitly selected. Use an absolute path so root and app npm commands agree:

```sh
export KONTOR_ENV_FILE="$PWD/.env"
npm run check
npm run build:cloudflare
npm run cloudflare:dry-run
```

The build generates `apps/web/dist/server/wrangler.json`. Only public configuration/IDs enter `vars`; secrets are uploaded separately. Do not edit generated configuration. Deployment scripts reject missing/placeholder target IDs and a configuration that differs from the selected account, database, origin, or role IDs. Rebuild after changing those values. A dry-run does not validate account access, live OAuth, Free CPU limits, or remote database state.

## First deployment

The following commands change the selected remote account. Use a staging database/origin first. Review the selected IDs and back up any existing database before applying migrations.

```sh
npm run db:migrate:cloudflare
npm run deploy:cloudflare
npm run cloudflare:secret -- BETTER_AUTH_SECRET
npm run cloudflare:secret -- DISCORD_CLIENT_SECRET
npm run cloudflare:secret -- TOKEN_ENCRYPTION_KEY
npm run cloudflare:secret -- BRIDGE_KEY
```

Enter each secret at Wrangler's prompt, never as a command argument. `BETTER_AUTH_SECRET` and `BRIDGE_KEY` need independent cryptographically random values of at least 32 characters. `TOKEN_ENCRYPTION_KEY` is a separate 32-byte key encoded as 64 hex characters. `openssl rand -hex 32` can generate each random value locally. The Discord client secret comes from the Developer Portal. Keep recovery copies securely; secrets are not recoverable from source control.

On a fresh Worker the public catalog can load before secrets are installed; management and OAuth remain unavailable until configuration is complete. For an existing installation, set up and validate secrets during a maintenance/staging rollout before switching traffic. Never deploy this as an in-place change to an existing Sites instance without explicitly migrating identity/configuration.

D1 migrations use Wrangler's ledger. `0001` adds Better Auth tables without deleting the existing state record. Authentication no longer accepts Sites identity headers or first-login ownership. Existing owners must have an explicitly allowed Discord role. Keep the previous `TOKEN_ENCRYPTION_KEY` if retaining encrypted bot credentials; otherwise re-enter the bot token. A different D1 ID means a different dataset, not an automatic import.

## Verify and operate

Check public browsing, an anonymous 401 from `/api/state`, an allowed member's login/order/export/logout flow, a disallowed member, and immediate role revocation. Inspect logs for failures without logging cookies/tokens. Test the bot separately with the app's `BRIDGE_KEY`. The gateway bot still needs an always-on process outside Workers; see [bot alternatives](discord-auth-and-bot.md).

Measure Worker CPU, request counts, D1 row operations, and Discord rate limits under realistic traffic. Authentication and SSR may exceed the Free CPU budget; a successful local build cannot establish free-tier suitability. Background browser polling pauses when a tab is hidden, but active polling and the gateway bot still consume requests.

Before upgrades, export D1 through Wrangler/dashboard and retain the matching app revision and secret recovery material. Rehearse restoration to a separate D1 database. Rollback must account for schema compatibility; an old Worker with a changed schema is not automatically safe. Apply future schema changes with a documented backward-compatible rollout or maintenance window.

No real account, deployment, migration, or OAuth completion was performed by the local implementation work. See [verification](verification.md) for the tests actually run and [Cloudflare D1 backup guidance](https://developers.cloudflare.com/d1/reference/time-travel/).
