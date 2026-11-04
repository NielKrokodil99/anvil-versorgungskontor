# Deployment options and costs

Reviewed 2026-11-04. Target: two supported deployments with the same UI, domain rules, and Discord authorization: Cloudflare Workers + D1, and self-hosted Docker Compose + SQLite. PostgreSQL is an optional self-hosted backend. Implementation status and exact commands belong in the deployment guides; this document explains the choice.

## Is Workers + D1 free?

Yes, within the Free plan's quotas. The relevant published allowances are:

| Resource | Free allowance |
| --- | --- |
| Dynamic Worker requests | 100,000 per day |
| Worker CPU | 10 ms per invocation |
| D1 rows read | 5 million per day |
| D1 rows written | 100,000 per day |
| D1 storage | 500 MB per database; 5 GB across the account |

The Workers Paid plan starts at USD 5/month and has usage charges beyond included allowances. D1 Free quota exhaustion causes errors rather than automatic paid overages. CPU is execution time, not time waiting for Discord or the database. Prices are in USD; domain registration and hosting the existing bot are separate considerations. Sources: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Worker limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

Small user numbers alone do not guarantee a free deployment. At the current intervals, one continuously connected bot makes about 8,640 order polls plus 5,760 heartbeats per day. Each continuously active operator tab adds up to 10,800 refreshes/day. Eight such tabs plus the bot would reach about 100,800 requests before actual order operations. These are estimates from the source timers, not measured production usage; browser throttling, failures, and reconnects change totals. Background tab polling now pauses; backoff/change notifications remain future improvements. These counts describe continuously visible tabs and connected bots. Measure SSR, authentication, and large state updates against the CPU limit in staging.

## Comparison

| | Workers + D1 | Docker + SQLite | Docker + PostgreSQL |
| --- | --- | --- | --- |
| Application host | Cloudflare | Your existing server or rented host | Your existing server or rented host |
| Database | Managed SQLite-compatible D1 | SQLite file on a persistent local volume | PostgreSQL service or external server |
| Database server to operate | No | No | Yes, unless externally managed |
| Typical fit here | No server administration; possible free hosting | Small community with an available host | Existing PostgreSQL infrastructure or future concurrency needs |
| Existing gateway bot | Still needs a running process | Optional service on the same host | Optional service on the same host |
| Backups/updates | D1 exports/recovery plus application releases | Operator manages app, volume backups, and host | Operator manages app, database backups, and host |

SQLite has no separate database service cost, but the computer, persistent storage, backups, and uptime are not automatically free. For this scale, SQLite is a reasonable default when a host is already available. PostgreSQL should remain optional, not an installation prerequisite. SQLite serializes writes; a separate database server becomes useful for multiple application instances or sustained concurrent writes. [SQLite deployment guidance](https://www.sqlite.org/whentouse.html)

## Shared application design

```mermaid
flowchart LR
  Browser --> App[Shared UI and API]
  App --> Auth[Better Auth / Discord OAuth]
  Auth --> Policy[Configured guild and role policy]
  App --> Store[State storage interface]
  Store --> D1[Cloudflare D1]
  Store --> SQLite[SQLite volume]
  Store --> PG[Optional PostgreSQL]
  Bot[Discord gateway bot] -->|Scoped bridge credential| App
```

A runtime selects one storage adapter; databases are not synchronized automatically. SQLite/PostgreSQL portability requires dialect-specific migrations and contract tests, not merely changing a connection URL. The existing revisioned state payload can be retained for the first deployment migration; normalization is a separate, versioned improvement.

No paid upgrade, account creation, production migration, or existing-data transfer is implied by adding deployment support. The owner has authorized implementation of Discord authentication and both deployment paths. Live rollout still needs the actual target account/host, application origin, Discord OAuth app, guild ID, and allowed role IDs.
