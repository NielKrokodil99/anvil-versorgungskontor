# Discord identity and the Sites-independent bot

The owner approved Better Auth Discord authentication on 2026-11-04. Both deployment targets implement the same policy. Read the runtime deployment guide for the implemented setup and verification status.

## Website authentication

Better Auth handles the OAuth redirect, callback, session cookies, and account persistence. The callback is `/api/auth/callback/discord` under the configured application origin. Register that exact URL in Discord's Developer Portal. Keep the client secret and session-signing secret in server-side environment configuration. [Better Auth Discord provider](https://better-auth.com/docs/authentication/discord)

Discord login establishes identity; it does not prove permission to operate this Kontor. Every protected request checks membership in the configured official community guild and compare Discord role IDs with the configured allowlist. Display names and role names are not identifiers. Use the OAuth `guilds.members.read` scope to read the signed-in user's guild membership server-side. Deny absent membership, missing roles, expired credentials, malformed responses, and unavailable authorization checks. [Discord user API](https://docs.discord.com/developers/resources/user#get-current-user-guild-member)

Account linking is disabled. The Kontor allowlist grants management; the Member allowlist grants website requests and Discord claiming. Active clan roles grant website requests only. See the [permission matrix](member-requests.md). There is no membership cache, so revocation takes effect on the next protected request. Do not trust incoming `oai-authenticated-*` headers on either direct deployment. First-login ownership assignment must not replace explicit Discord authorization. Public catalog/planner access can remain anonymous.

After Discord sign-in, a signed-in visitor without request permission sees a German/English dialog explaining the required community membership and approved role. They can ask the server administrators to check their membership/role, sign out to switch accounts, or continue using the public catalog and planner. The dialog appears again on a full page load while access is denied; ordinary visitor navigation leaves it dismissed. Anonymous visitors and approved members do not see it. A failed Discord authorization lookup remains an availability error, not a missing-role explanation.

Test successful membership, wrong guild, disallowed roles, revocation, session expiry/logout, direct API calls, token refresh failure, cross-origin writes, and Discord outages. Real OAuth completion still needs owner-controlled credentials and an authorized test member; mocks cannot verify the live Discord configuration.

## Troubleshooting membership-check failures

Version 0.7.2 reduces normal background membership checks from every eight seconds to at most once per minute, and spaces them further when Discord reports a low remaining budget. On Node/Docker, one server-side queue per guild/account serializes checks and shares known cooldowns across browser tabs. During a cooldown, new protected requests fail closed without calling Discord again. Background polls defer automatically; order submissions require an explicit retry and are never silently replayed. No environment changes are required. After updating, reload every open Kontor tab so old polling code stops. An existing Discord cooldown still has to expire; redeploying cannot clear it. See the architecture document for replica/Worker limits.

A 503 from `/api/bootstrap` can mean the app cannot verify the signed-in user's Discord membership. It does not by itself mean the account lacks an allowed role. Anonymous bootstrap can still work because it does not call Discord. A successful request to Discord's public `/gateway` endpoint from the web container confirms basic connectivity, but does not test the authenticated membership endpoint or its rate limit.

Version 0.7.1 adds a `code` and, where available, `upstreamStatus` to the error response. Version 0.6.0 reports only the generic message. Updated builds also emit `Discord membership check failed` diagnostics in the web service logs containing the category, HTTP status, retry delay and recognized network error code. These diagnostics omit credentials, user/guild IDs and raw response bodies.

| Code | Meaning |
| --- | --- |
| `DISCORD_RATE_LIMITED` | Discord returned 429; wait for the forwarded `Retry-After` delay. |
| `DISCORD_TIMEOUT` | The membership request or response body exceeded its deadline. |
| `DISCORD_UNREACHABLE` | The membership request or body failed at the network layer. |
| `DISCORD_UPSTREAM_ERROR` | Discord returned another unexpected HTTP error; inspect `upstreamStatus`. |
| `DISCORD_INVALID_RESPONSE` | Discord's successful response could not be parsed or did not contain the expected member identity and roles. |

Rate-limit delays use Discord's `Retry-After` header or `retry_after` body field, rounded up to seconds; a missing/invalid delay falls back to 60 seconds. Startup and background bootstrap requests in that page wait until the deadline. Opening a new page resets that page's retry state. No successful permission result is cached, and recovery checks current roles again. Mutations are never automatically replayed. Other membership availability errors carry a short retry delay too. See [Discord's rate-limit guidance](https://docs.discord.com/developers/topics/rate-limits#exceeding-a-rate-limit).

## What replaces the Sites service token?

Direct deployments now use a dedicated application bridge credential over HTTPS, validated by the app itself. Older bot installations may still send a Sites credential; the new bundle does not require or contain one. It is independent of human OAuth sessions. Retain the limited bridge-operation allowlist, request validation, and domain rules; never expose the credential to browser JavaScript or logs. Rotate it if a downloaded personal bot bundle is disclosed.

On Docker, the bot can run as a separate optional Compose service and reach the app on the private container network. The web process owns database access; the bot does not mount the SQLite volume. On Workers, this same bot runs on a separate always-on host. Workers + D1 being free does not provide that host.

## Alternative: remove the gateway daemon

Discord can deliver slash-command interactions to an HTTPS endpoint. A Worker could verify each request's Ed25519 signature and timestamp, handle verification pings, and respond or defer within three seconds. This is a bot transport rewrite, not an OAuth feature or a drop-in deployment of the existing gateway script. [Discord interaction delivery](https://docs.discord.com/developers/interactions/receiving-and-responding)

For that future path, persist interaction IDs for idempotency, share command authorization/domain rules, and use a durable outbox with retries for order-message updates. Mutation-triggered dispatch replaces continuous order polling; scheduled recovery handles failed deliveries. Never let an acknowledged background task be the only copy of an unsent update. Test duplicate deliveries, invalid signatures, stale requests, Discord rate limits, and restart/retry behavior.

The initial two-path deployment keeps the gateway bot to preserve current behavior. An HTTP-interactions rewrite can later remove its always-on hosting requirement.


## Environment-based bot setup

The web environment supplies `DISCORD_GUILD_ID` and `DISCORD_CHANNEL_ID`; bot receives these operational settings through its authenticated bridge. `DISCORD_CHANNEL_ID` takes precedence over the stored channel; existing installations with an unset variable keep their stored channel. The app displays the effective configuration and allows the Kontor name to be edited. Custom Compose files must pass the new channel variable to web. Workers builds include it in the public configuration variables as well.

`DISCORD_BOT_TOKEN` stays in the gateway process environment. On startup the bot validates it, constructs an invite using the returned application ID, and prints the URL before checking channel access. It reports the application ID and validation state through the protected bridge so the admin page can construct the same invite. Tokens are not sent through heartbeat or stored in web data for this flow. Missing access/configuration is retried automatically; only one gateway process should run per bot.

The setup page retains connection status, the invitation, forum setup instructions and a test-order button. The optional personal ZIP workflow remains inside a separate details section; that legacy option validates and encrypts a token in web storage for the downloaded package. Docker does not need it. After changing server/channel configuration, recreate web and restart bot; after changing the bot token, recreate bot. Keep Interactions Endpoint URL empty.
