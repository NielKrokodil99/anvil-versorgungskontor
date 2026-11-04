# Website requests and Discord fulfilment

Requests start on the website. The gateway bot posts an embed listing the required items in the configured channel. A community member claims the request with **Anfrage übernehmen** (claim), then uses **Als erledigt markieren** (mark as finished). The website and embed show the updated status.

Forum tickets are planned for 0.6.0: a forum channel creates one post per new request, with requester mentions, status tags and help actions. Existing text-channel messages remain supported. See [forum ticket setup and recovery](forum-tickets.md).

## Permission model

All role checks are scoped to `DISCORD_GUILD_ID`. Pending membership screening, missing membership, expired credentials and failed authorization checks grant no access.

| Account | Public catalog/planner | Create and view own requests | Claim in Discord | Finish a claim | Admin portal |
| --- | --- | --- | --- | --- | --- |
| Anonymous or unapproved | Yes | No | No | No | No |
| Approved clan role | Yes | Yes, for its active clan | No | No | No |
| Member role | Yes | Yes, for the community clan and any approved clan roles held | Yes | Own claim only | No |
| Kontor role | Yes | Yes | Yes | Any claim | Yes |

`DISCORD_ALLOWED_ROLE_IDS` retains its existing name and is the **Kontor administration** allowlist. `DISCORD_MEMBER_ROLE_IDS` is the new comma-separated **Member** allowlist. Do not put ordinary Member roles in the admin variable. Either list may contain multiple role IDs; the Member list may be empty if only approved clans should submit requests.

Kontor admins manage clan names, role IDs and active status under **Partner clans**. An active clan role grants request access immediately, without a new OAuth sign-in or deployment. Disabling the clan or removing the Discord role revokes that permission on the next request. A clan role never grants claiming or administration. Holding both a Member and a clan role grants both sets of permissions.

Requesters see only their own requests, allowed clan names, catalog and recipes. They cannot access management state, exports, settings, bot packages or another person's request details. Buyer identity comes from the signed-in Discord account; submitted buyer names/IDs cannot impersonate another user. Discord channel viewers can see the posted request embed, so choose the channel's visibility accordingly.

The gateway refreshes guild membership when a button or support modal is submitted. The bridge independently derives permissions from those roles, verifies the guild and stored message/channel association, and accepts claim, complete and scoped support actions. General Discord administrator permission and legacy bot staff roles no longer grant application access. Claiming uses the existing database compare-and-swap protection, so concurrent attempts have one winner. Only the current claimant with the Member role, or a Kontor admin, can complete the request. Admins can also cancel and manage requests on the website.

## Upgrade from 0.3.x

1. Back up the database and keep your existing secrets and volume. No database reset or cross-provider migration is required.
2. Keep only Kontor/admin role IDs in `DISCORD_ALLOWED_ROLE_IDS`. Set `DISCORD_MEMBER_ROLE_IDS` to the community Member role ID(s).
3. Update custom Compose files to pass the new variable to **web**:

   ```yaml
   DISCORD_MEMBER_ROLE_IDS: ${DISCORD_MEMBER_ROLE_IDS:-}
   ```

   The bot obtains the role policy through its authenticated bridge; it does not need a separate copy of the role variables. Cloudflare operators set the new variable in their build environment and rebuild/deploy the Worker.

4. Update **both web and bot** to the same release. Recreate them with Compose so environment changes take effect:

   ```sh
   docker compose --profile bot pull
   docker compose --profile bot up --no-build --detach --wait
   ```

   Include your PostgreSQL override on both commands if applicable. For separately hosted bots, update the bot files/package too. The new bridge intentionally rejects the old bot's create/transition operations.

5. Keep the bot guild aligned with `DISCORD_GUILD_ID` and select the notification channel in the admin portal. On startup the bot removes its old `bestellen`, `auftrag`, `meine-auftraege` and `testauftrag` guild commands, preserving unrelated commands. Existing active request messages are refreshed with claim/finish buttons; legacy intermediate statuses can still be completed.
6. Test one Member account, one clan-only account, one denied account and one Kontor admin. Submit through **My requests**, claim from Discord, reject completion by a different member, and complete as the claimant. Revoke roles/clan approval and verify access is removed. The admin portal still provides a marked test-order button.

Existing orders remain intact. Requests previously entered by staff are owned by that staff account; this release does not guess or reassign their owners. Notification failures leave requests stored for retry. The bot remains a gateway process; Workers deployments still need a separate host for it.

Bot behavior uses Discord's [interaction payload and response API](https://docs.discord.com/developers/interactions/receiving-and-responding) and [guild member lookup](https://docs.discord.com/developers/resources/guild#get-guild-member). Automated tests use fixture Discord responses and cannot validate a live server's credentials or permissions.
