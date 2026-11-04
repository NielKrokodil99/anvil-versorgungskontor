# Anvil-Versorgungskontor der Pagans

Die Gestaltung ist auf die **Pagans (Heiden)** abgestimmt: ein eigenes Langschiff-Schild, eine nordische Flottenillustration, dunkles Holz und Eisen sowie grüne Fraktionsfarben mit dezenten Messingdetails. Beide SVG-Motive sind eigens für dieses Kontor gezeichnet und stellen kein offizielles Spielwappen dar. Die Fraktionsbezeichnung orientiert sich am [offiziellen Wiki](https://anvilempires.wiki.gg/wiki/Empires). Der gespeicherte Kontorname, Clanfreigaben und Aufträge bleiben unabhängig von der Gestaltung erhalten.

Die Website ist öffentlich; Waren und Planer bleiben ohne Anmeldung erreichbar. Mitglieder mit einer Rolle aus `DISCORD_MEMBER_ROLE_IDS` sowie aktive, in der Clanverwaltung freigegebene Clanrollen können nach Discord-Anmeldung eigene Anfragen erstellen und ansehen. Die Kontor-Rolle aus `DISCORD_ALLOWED_ROLE_IDS` verwaltet alle Aufträge, Clans und Einstellungen. Der Bot veröffentlicht die benötigten Artikel als Embed im Auftragskanal. Nur die Mitgliedsrolle erlaubt das Übernehmen in Discord; abschließen darf der Bearbeiter oder die Kontorleitung. Clanrollen allein erlauben keine Übernahme. Allgemeine Discord-Administratorrechte und alte Mitarbeiterrollen erteilen keine Kontorrechte. Details und Upgrade-Schritte stehen unter [Mitgliederanfragen](member-requests.md).

## Sprache

Oben in der Website lässt sich zwischen **DE** und **EN** wechseln. Die Auswahl wird als lokale Anzeigeeinstellung gespeichert. Englisch umfasst Navigation, Auftragsbuch, Bestellformulare, Waren und Rezepte, Partnerverwaltung und Discord-Einrichtung. Englische Artikelnamen verwenden die Spielbezeichnungen; Artikel-IDs und Datenwerte bleiben unverändert. Eigene Clan-Namen, Bestellhinweise und sonstige gespeicherte Eingaben werden nicht übersetzt. Nicht gespeicherte Eingaben in der Einrichtung bleiben beim Sprachwechsel erhalten. Anfragen werden auf der Website erstellt; der Bot verwendet Schaltflächen statt Bestellbefehlen.

## Crafting-Planer

Der Reiter **Crafting-Planer** integriert die bereitgestellte Datei `Bauplaner (4).html`. Die ursprüngliche Datei liegt unverändert unter `apps/web/resources/planner-original.html`. Ihre Daten umfassen 192 Materialien und Gegenstände, 164 Rezepte und 335 Bauplätze mit Stand 02.11.2026. Der Planer bietet Mengen und Ausbaustufen, aggregierte Rohstofflisten, wählbare Rezeptvarianten, Herstellstationen und Produktionsreihenfolgen, drei Crafting-Baumansichten, Abhaken sowie Kopier- und CSV-Exportfunktionen.

Zeitangaben summieren die hinterlegten Herstellzeiten; Sammeln, Transport, Wartezeiten und parallele Fertigung werden nicht eingerechnet. Diese importierte Datengrundlage ist unabhängig vom Wiki-Startkatalog der Bestellverwaltung. Die Planung wird lokal im jeweiligen Browser gespeichert. DE/EN und die grüne Gestaltung sind integriert. Die eingebettete Planeransicht verwendet keine externen Schrift- oder Netzwerkdienste und erhält ausschließlich ihren eigenen Planungsstand.

## Weltkarte

Der Reiter **Weltkarte** zeigt beide Welten aus dem Playtest-Client (Stand 02.11.2026) auf den Kartentexturen des Spiels: Städte und Stadtgebäude, Banditenlager und -festungen, Werften, Spawnpunkte für Beeren & Äste, Beerenbüsche und Angelplätze, Lore-Orte (Statuen, Steinhügel), die Waldverteilung nach Baumtyp sowie benannte Orte (Calligo01) und Gebiete mit Grenzen (Calligo02). Der Tooltip zeigt Typ, Region, Gebiet, Weltkoordinaten und Rasterfeld.

Filter: Jeder Objekttyp lässt sich einzeln ein- und ausblenden (mit „alle“/„keine“), jeder Schalter zeigt die Trefferzahl unter den aktiven Filtern. Die Suche findet Orte, Gebiete und Typen; ein exakter Orts- oder Gebietsname springt dorthin, ein exakter Typname zeigt nur diesen Typ. Zusätzlich lässt sich auf eine Region der Weltdaten oder ein Gebiet einschränken. Welt, Schalter und Filter bleiben im URL-Hash (teilbarer Link) und im Browser gespeichert.

Erzminen, Erzvorkommen (Eisen, Kupfer, Zinn, Kohle, Silber, Stein/Kalkstein) und Höhleneingänge stehen nicht in den Client-Daten; der Server erzeugt sie zur Laufzeit. Minen gibt es in den Höhlen. Die Karte führt diese Typen unter „Nicht in den Spieldaten“ als nicht wählbare Einträge mit Begründung. Herkunft, Abbildung und Dateien beschreibt [Weltkarte](world-map.md).

## Den Discord-Bot im eigenen Kanal testen

1. Im [Discord Developer Portal](https://discord.com/developers/applications) eine Anwendung erstellen und den Bot-Token kopieren. **Interactions Endpoint URL** leer lassen.
2. Ein Testforum erstellen und die [Tags und Berechtigungen](forum-tickets.md) vorbereiten.
3. `DISCORD_GUILD_ID` und `DISCORD_CHANNEL_ID` in der Web-Umgebung setzen. `DISCORD_BOT_TOKEN` gehört in die Bot-Umgebung. Die mitgelieferte Compose-Datei übernimmt die Zuordnung aus `.env`.
4. Beide Dienste mit `docker compose --profile bot up --no-build --detach --wait` erstellen. Der Bot prüft den Token und gibt danach die Einladung in `docker compose logs bot` aus, bevor er den Kanalzugriff prüft.
5. Die Einladung im Protokoll oder auf **Discord & Einrichtung** öffnen. Fehlenden Zugriff prüft der Bot automatisch erneut. Im Docker-Betrieb ist keine zweite Token-Eingabe auf der Website nötig.
6. Auf der Website eine Anfrage erstellen. In Discord Übernehmen, Hilfe, Auflösen und Abschluss testen. Bei verbundenem Bot steht auch der Testauftrag zur Verfügung.
7. Partnerclans auf der Website freigeben. Clanrollen erlauben eigene Anfragen; die Mitgliedsrolle erlaubt zusätzlich das Übernehmen.
8. Optionaler separater Bot: Unter **Alternative: persönliches Bot-Paket** einen Token prüfen, das Paket herunterladen und mit Node.js 24 oder neuer starten.

Das persönliche Bot-Paket enthält seine Zugangsdaten in `bot.env`. Es gehört ausschließlich der Kontorleitung, nicht in ein öffentliches Repository. Nur beim Windows-Paket muss das Bot-Fenster offen bleiben. Im Docker-Betrieb läuft der Bot als Dienst zusammen mit der Website und startet gemäß Compose-Richtlinie neu; kein Windows-PC ist erforderlich.

Nach Änderungen an Server/Kanal den Compose-Bot neu starten. Bei einem Tokenwechsel zusätzlich `DISCORD_BOT_TOKEN` in `.env` aktualisieren und den Dienst mit `docker compose --profile bot up --detach --force-recreate bot` neu erstellen. Wer das Windows-Paket nutzt, lädt stattdessen ein neues Paket herunter und startet es erneut. Die alten Kontor-Bestellbefehle werden beim Botstart entfernt. Webseitenänderungen erscheinen spätestens mit der nächsten Bot-Abfrage im Discord-Kanal.

## Daten und Rechte

Die Datenbank verwendet eine Versionsprüfung beim Speichern. Gleichzeitige Annahmen können dadurch nicht unbemerkt denselben offenen Auftrag überschreiben. Besteller sehen nur eigene Anfragen. Mitglieder übernehmen offene Anfragen; nur der zuständige Bearbeiter oder die Kontorleitung darf abschließen. Stornierungen erfolgen durch die Kontorleitung.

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
