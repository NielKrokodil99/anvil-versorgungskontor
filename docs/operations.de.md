# Anvil-Versorgungskontor der Pagans

Die Gestaltung ist auf die **Pagans (Heiden)** abgestimmt: ein eigenes Langschiff-Schild, eine nordische Flottenillustration, dunkles Holz und Eisen sowie grüne Fraktionsfarben mit dezenten Messingdetails. Beide SVG-Motive sind eigens für dieses Kontor gezeichnet und stellen kein offizielles Spielwappen dar. Die Fraktionsbezeichnung orientiert sich am [offiziellen Wiki](https://anvilempires.wiki.gg/wiki/Empires). Der gespeicherte Kontorname, Clanfreigaben und Aufträge bleiben unabhängig von der Gestaltung erhalten.

Die Website ist öffentlich. Besucher können Waren, Rezepte und den Crafting-Planer ohne Anmeldung verwenden. Das Auftragsbuch, Partnerfreigaben und Bot-Einstellungen sind weiterhin ausschließlich für die Kontorleitung zugänglich, nach Discord-Anmeldung mit einer freigegebenen Rolle auf dem konfigurierten Community-Server. Eine Anmeldung allein erteilt keine Verwaltungsrechte. Die Website-Rollenfreigabe wird über `DISCORD_ALLOWED_ROLE_IDS` beim Deployment gesetzt; jede freigegebene Rolle erhält alle Verwaltungsrechte. Die Mitarbeiter-/Clanrollen des Bots sind davon getrennt. Partner bestellen über Discord mit ihrer freigeschalteten Clanrolle. Aufträge, Partnerclans und Einstellungen werden gemeinsam in der Online-Datenbank gespeichert, nicht im Browser.

## Sprache

Oben in der Website lässt sich zwischen **DE** und **EN** wechseln. Die Auswahl wird als lokale Anzeigeeinstellung gespeichert. Englisch umfasst Navigation, Auftragsbuch, Bestellformulare, Waren und Rezepte, Partnerverwaltung und Discord-Einrichtung. Englische Artikelnamen verwenden die Spielbezeichnungen; Artikel-IDs und Datenwerte bleiben unverändert. Eigene Clan-Namen, Bestellhinweise und sonstige gespeicherte Eingaben werden nicht übersetzt. Nicht gespeicherte Eingaben in der Einrichtung bleiben beim Sprachwechsel erhalten. Discord-Slash-Befehle behalten ihre bestehenden Namen.

## Crafting-Planer

Der Reiter **Crafting-Planer** integriert die bereitgestellte Datei `Bauplaner (4).html`. Die ursprüngliche Datei liegt unverändert unter `apps/web/resources/planner-original.html`. Ihre Daten umfassen 192 Materialien und Gegenstände, 164 Rezepte und 335 Bauplätze mit Stand 02.11.2026. Der Planer bietet Mengen und Ausbaustufen, aggregierte Rohstofflisten, wählbare Rezeptvarianten, Herstellstationen und Produktionsreihenfolgen, drei Crafting-Baumansichten, Abhaken sowie Kopier- und CSV-Exportfunktionen.

Zeitangaben summieren die hinterlegten Herstellzeiten; Sammeln, Transport, Wartezeiten und parallele Fertigung werden nicht eingerechnet. Diese importierte Datengrundlage ist unabhängig vom Wiki-Startkatalog der Bestellverwaltung. Die Planung wird lokal im jeweiligen Browser gespeichert. DE/EN und die grüne Gestaltung sind integriert. Die eingebettete Planeransicht verwendet keine externen Schrift- oder Netzwerkdienste und erhält ausschließlich ihren eigenen Planungsstand.

## Den Discord-Bot im eigenen Kanal testen

1. Auf der Website **Discord & Einrichtung** öffnen.
2. Im [Discord Developer Portal](https://discord.com/developers/applications) eine Anwendung erstellen und unter **Bot** den Token kopieren. **Interactions Endpoint URL** leer lassen; keine privilegierten Intents aktivieren.
3. Als Kontorleitung anmelden, den Token unter **Discord & Einrichtung** eingeben und **Bot prüfen & Einladung erstellen** klicken. Der Token wird vor dem Speichern verschlüsselt.
4. Den erzeugten Einladungslink öffnen und den Bot auf den eigenen Server einladen.
5. Einen normalen Textkanal wie **#kontor-test** erstellen. Für den Bot Kanal ansehen, Nachrichten senden, Links einbetten und Nachrichtenverlauf anzeigen erlauben.
6. In Discord den Entwicklermodus aktivieren. Server-ID und Kanal-ID per Rechtsklick kopieren, auf der Website eintragen und speichern. Als Discord-Administrator sind keine zusätzlichen Mitarbeiterrollen für den eigenen Test nötig.
7. **Docker:** Der Bot ist im selben Image enthalten. `DISCORD_BOT_TOKEN` in `.env` setzen und `docker compose --profile bot up --build --detach --wait` ausführen. Website und Bot laufen gemeinsam auf demselben Server. **Optionaler Windows-Betrieb:** Das persönliche Bot-Paket herunterladen, entpacken und `Start-Bot.cmd` mit Node.js 24 oder neuer öffnen.
8. Im Discord-Testkanal **/testauftrag** verwenden. Der markierte Testauftrag braucht keine echte Ware. Annehmen, Bearbeitung starten, Bereit melden und Abschließen testen. Alternativ erzeugt die Website bei verbundenem Bot einen Testauftrag per Knopfdruck.
9. Partnerclans auf der Website mit ihrer Discord-Rollen-ID freigeben. Diese Mitglieder können **/bestellen** verwenden. Das Auftragsbuch auf der Website und die Discord-Aufträge sind miteinander verbunden.

Das persönliche Bot-Paket enthält seine Zugangsdaten in `bot.env`. Es gehört ausschließlich der Kontorleitung, nicht in ein öffentliches Repository. Nur beim Windows-Paket muss das Bot-Fenster offen bleiben. Im Docker-Betrieb läuft der Bot als Dienst zusammen mit der Website und startet gemäß Compose-Richtlinie neu; kein Windows-PC ist erforderlich.

Nach Änderungen an Server/Kanal den Compose-Bot neu starten. Bei einem Tokenwechsel zusätzlich `DISCORD_BOT_TOKEN` in `.env` aktualisieren und den Dienst mit `docker compose --profile bot up --detach --force-recreate bot` neu erstellen. Wer das Windows-Paket nutzt, lädt stattdessen ein neues Paket herunter und startet es erneut. Serverbefehle werden beim Botstart eingerichtet. Webseitenänderungen erscheinen spätestens mit der nächsten Bot-Abfrage im Discord-Kanal.

## Daten und Rechte

Die Datenbank verwendet eine Versionsprüfung beim Speichern. Gleichzeitige Annahmen können dadurch nicht unbemerkt denselben offenen Auftrag überschreiben. Besteller dürfen nur eigene offene Aufträge stornieren; zuständige Mitarbeiter und Administratoren führen die Bearbeitung fort.

Der JSON-Export enthält Aufträge, Verlauf, Clans und öffentliche Einstellungen. Er enthält weder den verschlüsselten Bot-Token noch den geschützten Website-Zugang des Bots. Der Startkatalog enthält 125 Artikel und 60 Rezeptvarianten mit Wiki-Quellen. Unbekannte Rezepte bleiben Beschaffungsbedarf.

Die erste Version begrenzt das Auftragsbuch auf 1.500 Aufträge bzw. die zulässige Datensatzgröße; bei Erreichen ist eine Archivierung erforderlich. Der Katalog wird nicht automatisch vom Wiki aktualisiert.

## Entwicklung

Die folgenden Befehle werden im Verzeichnis `apps/web/` ausgeführt. Befehle vom Repository-Stamm und die vollständige Einrichtung stehen unter [Entwicklung](development.md).

- `node prepare-source.mjs`: Oberfläche und Bot-Quelldaten aus den enthaltenen Vorlagen vorbereiten. Keine Zugangsdaten einbetten.
- `node --test test/domain.test.mjs`: Regeln des Online-Auftragsbuchs prüfen.
- `node node_modules/typescript/bin/tsc --noEmit`: Typprüfung.
- Die Hostingabläufe und Vinext-Befehle stehen in der [Runtime-Referenz](sites-runtime.md). Lokale Migrationen werden vom Repository-Stamm mit `npm run db:migrate:local` ausgeführt.

Benötigte geheime Hostingwerte werden über die Hostingverwaltung gesetzt: `BETTER_AUTH_SECRET`, `DISCORD_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY` und `BRIDGE_KEY`; die vollständige Konfiguration steht in `.env.example` und den Deployment-Anleitungen. Sie gehören nicht in den Quellcode. Datenbankschema und Migrationen liegen unter `db/` und `drizzle/`.

## Hosting und Zugangsdaten

Die Einrichtung für [Docker Compose mit SQLite oder PostgreSQL](deploy-docker.md) und [Cloudflare Workers mit D1](deploy-cloudflare.md) ist separat dokumentiert. Docker kann den Bot optional als eigenen Dienst starten. Ein Sites-Service-Token wird für diese Deployment-Wege nicht benötigt.
