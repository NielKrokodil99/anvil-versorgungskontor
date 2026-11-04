# Pagans · Kontor der Heiden

Öffentliche Website mit geschützter Verwaltung und Discord-Auftragsbot für Anvil Empires.

Gestaltet für die **Pagans (Heiden)**: nordische Langschiff-Motive, dunkles Holz und Eisen sowie grüne Fraktionsfarben mit dezenten Messingdetails.

Die Website ist bereits unter https://anvil-versorgungskontor.tiledcoast.chatgpt.site veröffentlicht. Besucher können Waren, Rezepte und den Crafting-Planer ohne Anmeldung öffnen. Auftragsbuch, Partnerfreigaben und Bot-Einstellungen sind ausschließlich für die Kontorleitung zugänglich.

Der Quellcode liegt unter [apps/web](apps/web). Die deutsche Einrichtung steht im [Betriebshandbuch](docs/operations.de.md).

## Discord testen

1. Als Kontorleitung anmelden und **Discord & Einrichtung** öffnen.
2. Bot-Token direkt dort eingeben, prüfen und den erzeugten Einladungslink öffnen.
3. Server-ID und einen separaten Testkanal wie **#kontor-test** speichern.
4. Persönliches Bot-Paket herunterladen, entpacken und **Start-Bot.cmd** starten. Voraussetzung: Node.js 24 oder neuer.
5. Im Discord-Testkanal **/testauftrag** verwenden.

Die Website und der Bot teilen sich das Online-Auftragsbuch. Der Bot muss für Discord laufen. Bot-Token, persönliche Bot-Pakete und Auftragsdaten gehören nicht in dieses Repository.

## Sprache

Die Website bietet **DE / EN** mit gespeicherter Sprachauswahl. Eigene Namen und Bestelltexte bleiben unverändert.

## Crafting-Planer

Ein eigener Reiter integriert den bereitgestellten Bauplaner mit Rohstoffbedarf, Herstellschritten, Rezeptvarianten, drei Baumansichten und Zeitabschätzungen. Grundlage: 192 Items, 164 Rezepte und 335 Bauplätze aus der mitgelieferten Datei mit Stand 02.11.2026. Die Planung wird im Browser gespeichert und unterstützt DE/EN.

## Entwicklung und Projektstruktur

Node.js 24 und npm verwenden. Einstieg: `npm run install:ci`, `npm run check`, `npm run build`, `npm run db:migrate:local`, `npm run dev`.

- [Entwicklung und Befehle](docs/development.md)
- [Architektur](docs/architecture.md) und [Roadmap](docs/roadmap.md)
- [SemVer und Releases](docs/releases.md) · [Changelog](CHANGELOG.md)
- [Barrierefreiheit und Browserprüfung](docs/accessibility.md)
- [Mitwirken](CONTRIBUTING.md) · [Sicherheit](SECURITY.md)
- [Agent-Kontext](ai/README.md)

SQLite als eigenständiges Backend und Better Auth mit Discord-Rollenfreigaben sind geplante Ausbaustufen. Aktuell nutzt die Anwendung D1 und die Anmeldung des Hostingdienstes.
