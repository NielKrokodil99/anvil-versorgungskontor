# Pagans · Kontor der Heiden

Öffentliche Website mit geschützter Verwaltung und Discord-Auftragsbot für Anvil Empires.

Gestaltet für die **Pagans (Heiden)**: nordische Langschiff-Motive, dunkles Holz und Eisen sowie grüne Fraktionsfarben mit dezenten Messingdetails.

Eine frühere Version wurde unter https://anvil-versorgungskontor.tiledcoast.chatgpt.site veröffentlicht. Die hier dokumentierten Änderungen sind noch nicht dorthin ausgerollt. Besucher können Waren, Rezepte und den Crafting-Planer ohne Anmeldung öffnen. Auftragsbuch, Partnerfreigaben und Bot-Einstellungen sind ausschließlich für die Kontorleitung zugänglich.

Der Quellcode liegt unter [apps/web](apps/web). Die deutsche Einrichtung steht im [Betriebshandbuch](docs/operations.de.md).

## Website und Bot gemeinsam betreiben

Das Docker-Image enthält **Website und Discord-Bot**. Beide laufen auf demselben Server als Dienste eines Compose-Stacks; Windows und ein zusätzlicher Hostinganbieter sind dafür nicht nötig. Nach der [Docker-Einrichtung](docs/deploy-docker.md) den Bot-Token als `DISCORD_BOT_TOKEN` in `.env` setzen und Server/Kanal in der Verwaltung speichern:

```sh
docker compose --profile bot up --build --detach --wait
```

Für ein bereits veröffentlichtes GHCR-Image gelten die [Pull-/Start-Befehle](docs/github-hosting.md#run-a-published-image). Web und Bot verwenden dasselbe Image und Auftragsbuch, können aber unabhängig neu starten. Das zusätzliche Windows-ZIP ist eine optionale Alternative. Nur beim Workers-Deployment braucht der derzeitige Gateway-Bot einen Prozess außerhalb von Cloudflare Workers.

## Discord testen

1. Als Kontorleitung anmelden und **Discord & Einrichtung** öffnen.
2. Bot-Token direkt dort eingeben, prüfen und den erzeugten Einladungslink öffnen.
3. Server-ID und einen separaten Testkanal wie **#kontor-test** speichern.
4. Bei Docker den mitgelieferten Bot über das Profil `bot` starten. Alternativ das persönliche Windows-Bot-Paket herunterladen und **Start-Bot.cmd** mit Node.js 24 oder neuer öffnen.
5. Im Discord-Testkanal **/testauftrag** verwenden.

Die Website und der Bot teilen sich das Online-Auftragsbuch. Der Bot muss für Discord laufen. Bot-Token, persönliche Bot-Pakete und Auftragsdaten gehören nicht in dieses Repository.

## Sprache

Die Website bietet **DE / EN** mit gespeicherter Sprachauswahl. Eigene Namen und Bestelltexte bleiben unverändert.

## Crafting-Planer

Ein eigener Reiter integriert den bereitgestellten Bauplaner mit Rohstoffbedarf, Herstellschritten, Rezeptvarianten, drei Baumansichten und Zeitabschätzungen. Grundlage: 192 Items, 164 Rezepte und 335 Bauplätze aus der mitgelieferten Datei mit Stand 02.11.2026. Die Planung wird im Browser gespeichert und unterstützt DE/EN.

## Version und Updates

Die Fußzeile zeigt die laufende Version. Ein Klick prüft auf Updates; nach einer neuen Bereitstellung erscheint außerdem automatisch ein Hinweis mit **Jetzt neu laden** und **Später**. Vor dem Neuladen offene Formulare speichern. Gespeicherte Baupläne, Sprache und Anmeldung bleiben erhalten. Das Docker-Image bzw. den Worker aktualisiert weiterhin der Betreiber; siehe [Release- und Update-Ablauf](docs/releases.md).

## Entwicklung und Projektstruktur

Node.js 24 und npm verwenden. Einstieg: `npm run install:ci`, `npm run check`, `npm run build`, `npm run dev:test`.

- [Entwicklung und Befehle](docs/development.md)
- [Architektur](docs/architecture.md) und [Roadmap](docs/roadmap.md)
- [SemVer und Releases](docs/releases.md) · [Changelog](CHANGELOG.md)
- [Barrierefreiheit und Browserprüfung](docs/accessibility.md)
- [Mitwirken](CONTRIBUTING.md) · [Sicherheit](SECURITY.md)
- [Agent-Kontext](ai/README.md)

## Bereitstellung

Zwei Wege verwenden dieselbe Discord-Anmeldung mit Better Auth und serverseitiger Rollenprüfung:

- [Cloudflare Workers + D1](docs/deploy-cloudflare.md): Wrangler-Build, Migrationen und Secrets; innerhalb der Free-Kontingente kostenlos möglich.
- [Self-hosted Docker Compose](docs/deploy-docker.md): SQLite auf persistentem Volume, optional PostgreSQL und Discord-Bot als zusätzlicher Dienst.

[GitHub-Container und GitHub-Pages-Grenzen](docs/github-hosting.md) · [Kostenvergleich](docs/deployment-options.md) · [Discord-Zugriff und Bot-Alternativen](docs/discord-auth-and-bot.md) · [Prüfergebnisse und Grenzen](docs/verification.md).

Vor einem Live-Start sind OAuth-Anwendung, Community-Server-ID, erlaubte Rollen und Zieladresse zu konfigurieren. `.env.example` beschreibt die Variablen; Zugangsdaten gehören ausschließlich in die lokale Umgebung bzw. Cloudflare Secrets.
