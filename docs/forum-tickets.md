# Discord forum tickets (0.6.0)

New website requests can become individual Discord forum posts. The starter message lists the items, mentions the requester once, and provides claim, completion and support buttons. The website links to the ticket and shows its help flag. The database owns request state; reactions and manually edited tags never grant claims or complete requests.

Only self-service requests created through `/api/requests` carry a verified requester identity. Admin-created orders retain their free-text buyer name but never identify or ping the creating admin as the buyer. Older records without requester provenance are not retroactively treated as verified: they receive no buyer mention, and clan-only requester help rights require a verified requester. Member and Kontor permissions remain available. No identity is inferred from a display name.

## Setup

1. Create a **Forum** channel in the configured community server. Set its ID as `DISCORD_CHANNEL_ID` in the web environment. The server comes from `DISCORD_GUILD_ID`; the app displays both values. Regular text and announcement channels remain supported (Discord types 0 and 5); existing messages stay in their original channel when this setting changes. Restart the bot after changing the channel.
2. Create these tags exactly once, with these names. Emoji are optional and separate:

   | Tag | Applied when |
   | --- | --- |
   | `Noch nicht erledigt` | The request is open or being fulfilled |
   | `Erledigt` | Fulfilment is complete |
   | `Brauche Hilfe` | An unfinished request has an active help flag |
   | `In Bearbeitung` (optional) | A Member has claimed an unfinished request |
   | `Storniert` (optional) | The request was cancelled |

   German tag names remain required with the English portal. Unrelated tags are preserved. Discord allows five tags per post; leave room for the status/help tags. If the forum requires a tag on every post, also create `Storniert` so cancelled posts can synchronize. Mark status tags as moderated if only the bot and moderators should edit them. Do not rename or remove them while tickets are active.
3. Give the bot **View Channel**, **Send Messages**, **Embed Links**, **Read Message History**, **Send Messages in Threads**, and **Manage Threads** in the forum. The generated invite includes these permissions; existing installations must grant the additional thread permissions. Administrator and privileged gateway intents are not required.
4. Give requesters, Members and approved clan users permission to view the forum and send messages in threads. Website clan approval does not modify Discord permissions. Tickets are public to people with forum access, not private per-requester tickets.
5. For support alerts, make the configured Kontor roles mentionable (or deliberately grant the bot mention permissions in this channel). The bot restricts mentions to those role IDs and never uses `@everyone`. Actual delivery depends on Discord/user notification settings.
6. After this feature is released, update **web and bot together**, preserve the database volume and secrets, then test creation, claiming, help, resolution and completion with real server roles. For a separately hosted bot, refresh its package too. Run only one gateway instance per bot.

Forum support itself needs no SQL migrations. Since 0.7.1, `DISCORD_CHANNEL_ID` configures the destination in the web environment; an unset value retains the legacy stored channel. Ticket bindings and help state extend the existing revisioned domain record on all storage backends. The usual Docker update commands apply once the release is published:

```sh
docker compose --profile bot pull
docker compose --profile bot up --no-build --detach --wait
```

Use the same PostgreSQL override as usual if applicable. On Workers, update the web application and the separately hosted gateway process. The currently published `latest` image does not acquire this feature merely because the feature branch exists.

## Actions and permissions

- **Anfrage übernehmen:** Member role required, with a Kontor override. Concurrent attempts have one winner. Approved clan roles alone still cannot claim.
- **Als erledigt markieren:** only the current claimant with the Member role, or a Kontor admin. Completion clears help, replaces unfinished tags with `Erledigt`, and removes action buttons. Discussion remains available until Discord archives it.
- **Brauche Hilfe:** opens an optional reason field (500 characters). Members, Kontor admins, and the requester with current website permission can flag an unfinished request. Another clan-only user cannot flag someone else's request. The claimant remains assigned.
- **Hilfe auflösen:** current claimant with the Member role, or a Kontor admin. Admins can also resolve help from the website. A repeated active help request is rejected; a new help request has a one-minute cooldown. Each help request has a persisted staff-notification attempt, with recovery of confirmed existing notices.

Button/modal submissions fetch fresh Discord membership. The bridge derives privileges from configured roles and checks the exact stored thread/message. Tags, reactions, generic Discord administrator permission and forged privilege fields cannot bypass these checks.

## Recovery

Forum creation has no message-nonce deduplication parameter. Before posting, the app saves a unique ticket key and atomically reserves creation. The key appears at the end of the thread title; keep it intact until creation is confirmed. Thread/message IDs are saved before further edits. After an ambiguous timeout or storage failure, the bot searches active and archived posts owned by this bot instead of blindly creating another post.

Failed synchronization uses a persisted per-order cooldown: one minute, then two, four, eight, and up to fifteen minutes between attempts. Restarts preserve the deadline. During the cooldown the bot performs no per-order Discord lookups/edits or retry-state writes. A real order change or explicit admin ticket retry bypasses the old-version cooldown; successful synchronization clears it. This applies to ticket creation, ambiguous help notices and other synchronization errors.

Version 0.7.3 fixes definite creation rejections accidentally incrementing the order version and discarding the corresponding sync error/backoff. Automatic reservation release now preserves the version; manual admin recovery still increments it deliberately. Failed attempts also emit `Discord order sync failed` in `docker compose --profile bot logs bot`, with the order number, HTTP status, Discord code and operation with resource IDs removed. Plain Compose logs may omit the profiled bot service. Discord code 50001 means missing access; check the bot's effective access to the configured forum, including channel/category restrictions. An invite's requested permissions do not override channel restrictions.

If no post can be confirmed, the stored request displays a synchronization error. After at least one minute, a Kontor admin can use **Allow ticket creation again** in its website details. Check active and archived posts first; proceed only if the ticket does not exist. The bot searches again before an explicitly authorized retry. Definite Discord client failures can retry after permissions/configuration are fixed. A deleted bound ticket is not automatically replaced; investigate or create a replacement request deliberately.

Support notices use a separate persisted reservation and footer marker. After a lost response, the bot checks message history before acknowledging delivery. An unresolved ambiguous attempt is not automatically re-sent. Check the thread; if necessary, resolve and request help again after the cooldown. Do not delete notification markers during recovery.

A startup refresh temporarily opens an unlocked archived ticket and restores its archived state, including if message/tag editing fails. An actual change to an unfinished request may reopen it for discussion; already archived closed requests are re-archived afterward. The bot never automatically unlocks moderator-locked threads. Errors remain visible until synchronization succeeds.

Back up the database before upgrading. To roll back to software without forum support, stop the bot and restore the matching pre-upgrade database/image together; older code cannot maintain forum/help state. Do not reset the live volume.

References: Discord's [forum creation and tag API](https://docs.discord.com/developers/resources/channel#start-thread-in-forum-or-media-channel), [thread permissions](https://docs.discord.com/developers/topics/threads#permissions), and [interactions](https://docs.discord.com/developers/interactions/receiving-and-responding). Automated tests use fixture Discord responses; live visibility, mentions and notification delivery still need a server smoke test.
