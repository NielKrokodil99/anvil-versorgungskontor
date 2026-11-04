# Discord identity and the Sites-independent bot

The owner approved Better Auth Discord authentication on 2026-11-04. Both deployment targets implement the same policy. Read the runtime deployment guide for the implemented setup and verification status.

## Website authentication

Better Auth handles the OAuth redirect, callback, session cookies, and account persistence. The callback is `/api/auth/callback/discord` under the configured application origin. Register that exact URL in Discord's Developer Portal. Keep the client secret and session-signing secret in server-side environment configuration. [Better Auth Discord provider](https://better-auth.com/docs/authentication/discord)

Discord login establishes identity; it does not prove permission to operate this Kontor. Every protected request checks membership in the configured official community guild and compare Discord role IDs with the configured allowlist. Display names and role names are not identifiers. Use the OAuth `guilds.members.read` scope to read the signed-in user's guild membership server-side. Deny absent membership, missing roles, expired credentials, malformed responses, and unavailable authorization checks. [Discord user API](https://docs.discord.com/developers/resources/user#get-current-user-guild-member)

Account linking is disabled. The Kontor allowlist grants management; the Member allowlist grants website requests and Discord claiming. Active clan roles grant website requests only. See the [permission matrix](member-requests.md). There is no membership cache, so revocation takes effect on the next protected request. Do not trust incoming `oai-authenticated-*` headers on either direct deployment. First-login ownership assignment must not replace explicit Discord authorization. Public catalog/planner access can remain anonymous.

After Discord sign-in, a signed-in visitor without request permission sees a German/English dialog explaining the required community membership and approved role. They can ask the server administrators to check their membership/role, sign out to switch accounts, or continue using the public catalog and planner. The dialog appears again on a full page load while access is denied; ordinary visitor navigation leaves it dismissed. Anonymous visitors and approved members do not see it. A failed Discord authorization lookup remains an availability error, not a missing-role explanation.

Test successful membership, wrong guild, disallowed roles, revocation, session expiry/logout, direct API calls, token refresh failure, cross-origin writes, and Discord outages. Real OAuth completion still needs owner-controlled credentials and an authorized test member; mocks cannot verify the live Discord configuration.

## What replaces the Sites service token?

Direct deployments now use a dedicated application bridge credential over HTTPS, validated by the app itself. Older bot installations may still send a Sites credential; the new bundle does not require or contain one. It is independent of human OAuth sessions. Retain the limited bridge-operation allowlist, request validation, and domain rules; never expose the credential to browser JavaScript or logs. Rotate it if a downloaded personal bot bundle is disclosed.

On Docker, the bot can run as a separate optional Compose service and reach the app on the private container network. The web process owns database access; the bot does not mount the SQLite volume. On Workers, this same bot runs on a separate always-on host. Workers + D1 being free does not provide that host.

## Alternative: remove the gateway daemon

Discord can deliver slash-command interactions to an HTTPS endpoint. A Worker could verify each request's Ed25519 signature and timestamp, handle verification pings, and respond or defer within three seconds. This is a bot transport rewrite, not an OAuth feature or a drop-in deployment of the existing gateway script. [Discord interaction delivery](https://docs.discord.com/developers/interactions/receiving-and-responding)

For that future path, persist interaction IDs for idempotency, share command authorization/domain rules, and use a durable outbox with retries for order-message updates. Mutation-triggered dispatch replaces continuous order polling; scheduled recovery handles failed deliveries. Never let an acknowledged background task be the only copy of an unsent update. Test duplicate deliveries, invalid signatures, stale requests, Discord rate limits, and restart/retry behavior.

The initial two-path deployment keeps the gateway bot to preserve current behavior. An HTTP-interactions rewrite can later remove its always-on hosting requirement.


## Why the Discord settings page remains

Bundling the gateway bot in the Docker image provides its executable and runtime. The settings page still stores the bot’s guild and notification channel, shows its connection status, and sends test orders. Kontor roles use `DISCORD_ALLOWED_ROLE_IDS`; Member roles use `DISCORD_MEMBER_ROLE_IDS`. Clan approvals in the portal grant requests only. The bot reads these operational settings through the shared application bridge.

Docker operators start the included service with the Compose `bot` profile and provide `DISCORD_BOT_TOKEN` in their host environment. The UI’s token-check/invitation tool and the optional ZIP download remain available; the ZIP is an alternative for a separate host, including the Workers deployment path. It is no longer presented as the default Docker startup step. Restart the bot after changing its guild/channel; recreate it with Compose after changing its environment token.
