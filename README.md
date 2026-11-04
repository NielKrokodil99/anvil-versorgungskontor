<p align="center">
  <img src="apps/web/public/art/pagan-mark.svg" width="80" height="96" alt="Pagans longship crest">
</p>

<h1 align="center">Pagans · Supply Hall</h1>

<p align="center">
  <strong>A supply hall for your Anvil Empires community.</strong><br>
  Request supplies on the web, claim the work in Discord, and keep your clan supplied.
</p>

<p align="center">
  <a href="https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/workflows/ci.yml"><img src="https://github.com/NielKrokodil99/anvil-versorgungskontor/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="https://github.com/NielKrokodil99/anvil-versorgungskontor/releases/latest"><img src="https://img.shields.io/github/v/release/NielKrokodil99/anvil-versorgungskontor?color=56824d&amp;label=release" alt="Latest stable release"></a>
  <a href="https://github.com/NielKrokodil99/anvil-versorgungskontor/pkgs/container/anvil-versorgungskontor"><img src="https://img.shields.io/badge/container-GHCR-56824d?logo=docker&amp;logoColor=white" alt="Container image on GHCR"></a>
  <a href="docs/development.md"><img src="https://img.shields.io/badge/Node.js-24-56824d?logo=nodedotjs&amp;logoColor=white" alt="Requires Node.js 24"></a>
  <a href="#features"><img src="https://img.shields.io/badge/languages-English%20%2F%20German-b59b63" alt="English and German interface"></a>
</p>

<p align="center">
  <a href="#quick-start-with-docker">Quick start</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="docs/deploy-cloudflare.md">Cloudflare guide</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="docs/operations.de.md">Deutsches Handbuch</a>
</p>

---

Built for the **Pagans (Heiden)**, the **Kontor der Heiden** combines a public goods catalog and crafting planner with a protected order book and a Discord order bot. Its interface draws on longships, dark timber, iron, and green faction colors with brass accents.

Visitors can browse and plan without an account. Members and approved partner clans sign in with Discord to create requests and track their own orders. The Kontor role grants administration.

## Features

- **Goods and recipes** — browse the public catalog and inspect crafting requirements.
- **Crafting planner** — calculate raw materials, production steps, recipe variants, and estimated crafting times, with three tree views and plans saved in your browser.
- **Shared order book** — coordinate pickup, delivery, and market-sale orders with your team.
- **Discord integration** — post website requests as embeds; members claim and finish them with Discord buttons. Approve requester clan roles in the management UI.
- **Role-based management access** — Better Auth handles Discord sign-in; the server checks community membership and allowed role IDs on every protected request.
- **English and German** — switch languages in the app; your preference is saved, while player names and order text stay unchanged.
- **Mobile and keyboard support** — responsive layouts, accessible dialogs, and automated headless Chromium/axe checks. See the [accessibility scope](docs/accessibility.md) for coverage and remaining manual checks.

The bundled planner data contains **192 items, 164 recipes, and 335 building sites**, dated **2 November 2026**. These describe the included dataset, not a live game-data feed.

## Choose your deployment

| | Docker Compose | Cloudflare Workers |
| --- | --- | --- |
| **Application** | Node.js on your own host | Worker with static assets |
| **Storage** | Persistent SQLite volume; optional PostgreSQL | Cloudflare D1 |
| **Discord gateway bot** | Included in the same image; optional Compose service | Runs on a separate always-on host |
| **Setup guide** | [Docker deployment](docs/deploy-docker.md) | [Workers + D1 deployment](docs/deploy-cloudflare.md) |

Both paths use the same UI, API, and Discord access policy. The Docker image includes **both the website and the bot**; they run as separate services in one Compose stack. No Windows machine is needed. The downloadable Windows bot package remains an optional alternative.

See [deployment tradeoffs](docs/deployment-options.md) for hosting considerations and [GitHub hosting](docs/github-hosting.md) for container tags and why the full application cannot run on GitHub Pages.

## Quick start with Docker

Use Docker Engine and Docker Compose v2 on a `linux/amd64` host for the published image.

### 1. Get the configuration

```sh
git clone https://github.com/NielKrokodil99/anvil-versorgungskontor.git
cd anvil-versorgungskontor
cp .env.example .env
chmod 600 .env
```

Edit `.env` and select the stable container image:

```ini
KONTOR_IMAGE=ghcr.io/nielkrokodil99/anvil-versorgungskontor:latest
BETTER_AUTH_URL=https://kontor.example.org
```

`BETTER_AUTH_URL` is **your application's public origin**. Better Auth is built into the app; it does not need a separate authentication server. Replace the example with your own HTTPS address.

Fill in the Discord OAuth credentials and community server ID. Set `DISCORD_ALLOWED_ROLE_IDS` to the Kontor admin role IDs and `DISCORD_MEMBER_ROLE_IDS` to the Member role IDs (comma-separated). Generate a separate value for each of `BETTER_AUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, and `BRIDGE_KEY` by running this command three times:

```sh
openssl rand -hex 32
```

Register your application's exact OAuth callback in the Discord Developer Portal:

```text
https://kontor.example.org/api/auth/callback/discord
```

Keep `.env` private and retain the same secrets across restarts. The [Docker guide](docs/deploy-docker.md) explains every variable, reverse-proxy setup, PostgreSQL, and backups.

### 2. Start the website

```sh
docker compose config --quiet
docker compose pull web
docker compose up --no-build --detach --wait web
```

The default host binding is `127.0.0.1:3000`. Configure your HTTPS reverse proxy as described in the [deployment guide](docs/deploy-docker.md), then open your public URL and sign in with an approved Discord account.

### 3. Start the included bot

Set `DISCORD_GUILD_ID`, `DISCORD_CHANNEL_ID` (the forum or text channel ID), and `DISCORD_BOT_TOKEN` in `.env`. The supplied Compose file passes server/channel configuration to web and the token only to bot. Then run:

```sh
docker compose --profile bot pull
docker compose --profile bot up --no-build --detach --wait
```

After token validation, open the invitation printed by `docker compose logs bot` or shown under **Discord & setup**. The bot retries missing access automatically. Prepare the [forum tags and permissions](docs/forum-tickets.md); no token or IDs need entering again in the app. Existing stored channels remain a fallback when `DISCORD_CHANNEL_ID` is unset.

Use a dedicated test channel. Submit a website request, claim its embed with the Member role, then mark it finished. The admin portal also has a test-order button. Web and bot share the order book through the internal API; the bot does not open the database directly.

## Discord access

Discord sign-in confirms identity. Management access additionally requires membership in the configured community server and at least one role listed in `DISCORD_ALLOWED_ROLE_IDS`. Each allowed role grants full website management access.

Users without an approved role see a dialog explaining the requirement and can sign out or continue browsing as visitors. Member roles grant requests and Discord claiming; active clan roles grant website requests only. Requesters see their own orders, while the Kontor role grants management. See the [permission matrix and upgrade steps](docs/member-requests.md). See [Discord authentication and bot setup](docs/discord-auth-and-bot.md).

## Updates and versioning

The website and bundled tooling share one **Semantic Versioning** release. Stable releases publish a numbered container tag and update `latest`; prereleases and main-branch builds do not update `latest`. Pin a version or image digest when you need explicit upgrade control.

Back up your database before updating. For a stack using `latest`, pull and recreate the enabled services:

```sh
docker compose --profile bot pull
docker compose --profile bot up --no-build --detach --wait
```

For a web-only installation, use the `web` commands from the quick start. PostgreSQL deployments must include their Compose override on every command; follow the [Docker runbook](docs/deploy-docker.md).

The app footer displays the running version. Clicking it checks for a newly deployed build; an update notice offers **Reload now** or **Later**. Saved plans, language preferences, and sessions are preserved. Updating the container or Worker remains an operator action—the browser notice does not deploy software.

[Release process](docs/releases.md) · [Changelog](CHANGELOG.md) · [Container tags](docs/github-hosting.md#container-workflow)

## Local development

Use **Node.js 24** and npm. From the repository root:

```sh
npm run install:ci
npm run generate
npm run check
npm run dev:test
```

The disposable preview runs at **http://127.0.0.1:5173**, with a temporary SQLite database and fixture Discord responses. It needs no live Discord credentials. Stop it with **Ctrl+C** to clean up its temporary database and sessions.

In another terminal, run the API and browser checks:

```sh
npm run test:api
npm run test:browser
```

Browser checks require Chrome or Chromium; set `CHROME_BIN` for a custom executable path. The [development guide](docs/development.md) covers Worker development, production Node startup, storage tests, and the full command reference.

```text
apps/web/       Application, API, bot, UI sources, and tests
docs/           Architecture, deployment, and operations guides
ai/             Maintainer and coding-agent context
scripts/        Release and generated-source checks
.github/        CI and container publishing workflows
```

## Documentation and contributing

| Guide | What you will find |
| --- | --- |
| [Documentation index](docs/README.md) | All project guides in one place |
| [Architecture](docs/architecture.md) | Runtime, storage, and authentication design |
| [Roadmap](docs/roadmap.md) | Planned work and current boundaries |
| [Verification record](docs/verification.md) | Test results and verification limits |
| [Contributing](CONTRIBUTING.md) | Development and contribution conventions |
| [Security](SECURITY.md) | Reporting vulnerabilities and handling credentials |
| [German operations manual](docs/operations.de.md) | Setup and operations in German |
