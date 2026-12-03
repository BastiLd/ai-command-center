# Handbuch

AI Command Center ist ein Web-Desktop für OSINT-Recherche, Security-Checks und dein Homelab. Alles ist auf **deine eigenen** Konten, Geräte, IPs und Domains ausgerichtet.

## Starten und beenden

- **PC:** `start.bat` doppelklicken, beenden mit `stop.bat`. Die App läuft auf <http://localhost:8420>.
- **Beim allerersten Start** zeigt das Start-Fenster einen **Einrichtungs-Code**. Mit ihm legst du deinen ersten Passkey an (siehe „Anmeldung“).
- **Homeserver:** `docker compose up -d` (siehe README).

## Die vier Oberflächen

Oben links wählst du die Oberfläche (Tastenkürzel `Alt+Umschalt+M`):

| Oberfläche | Wofür |
|---|---|
| **Desktop** | Freie Fenster wie unter Windows: ziehen, an Kanten einrasten (Hälften, Viertel, maximieren), Größe ändern. Mit dem Kachel-Symbol oben ordnet sich alles automatisch an (Haupt + Stapel, Raster, Spalten). |
| **Kontrollzentrum** | Widgets im Raster: Uhr, Schnell-Lookup, Schalter, Statusseiten, Geräte, neue Schwachstellen, Alarme … „Bearbeiten“ zum Verschieben, Größe ändern, Hinzufügen. |
| **Hybrid** | Widget-Leiste links, Fenster rechts. |
| **KI-Chat** | Chat links, Fenster rechts – die KI kann Apps und Layouts für dich öffnen. |

Am Handy fallen Desktop und Hybrid automatisch auf das Kontrollzentrum zurück; Fenster öffnen sich dort bildschirmfüllend.

## Arbeitsbereiche, Layouts, Befehlspalette

- **4 Arbeitsbereiche** (Ziffern oben, `Alt+Umschalt+1…4`). Jeder hat eigene Fenster und eigenen Kachelmodus.
- **Befehlspalette** `Strg+K`: Apps öffnen, Fenster einrasten, Themes wechseln, Layouts laden. **Füge einfach eine IP, Domain, URL, einen Hash oder eine CVE ein** – die Palette erkennt den Typ und schlägt passende Apps und Links vor. Entschärfte Schreibweisen wie `hxxps://evil[.]com` werden erkannt.
- **Layouts:** Vorlagen „Phishing-Check“, „Eigener Sicherheits-Check“, „OSINT-Recherche“, „Homelab-Leitstand“, „Flugradar“, „Morgen-Check“ – oder speichere deine eigene Anordnung (App „Layouts“, Export als JSON).
- **Zweiter Monitor:** Das Pfeil-Symbol in der Titelleiste öffnet ein Fenster als eigenes Browserfenster.
- Alle Tastenkürzel lassen sich in den Einstellungen ändern.

## Werkzeuge

| App | Inhalt |
|---|---|
| Lookup | Alles einfügen, Typ wird erkannt, schnelle Fakten + passende Apps |
| IP-Analyse | Offene Dienste (Shodan InternetDB), Routing (RIPEstat), Geo, RDAP, Reverse DNS, GreyNoise, AbuseIPDB, VirusTotal, Shodan |
| DNS & Mail | Alle DNS-Einträge, SPF/DMARC/MTA-STS/DNSSEC-Bewertung, Whois (RDAP) |
| Zertifikate (CT) | Subdomains aus Certificate Transparency (crt.sh) |
| Webarchiv | Wayback Machine: neuester Snapshot, Zeitleiste |
| URL-Check | urlscan.io (Suche + Sandbox-Scan, **standardmäßig privat**), URLhaus, VirusTotal, ThreatFox, Einbett-Prüfung |
| Datei-Check | Datei **lokal** hashen, nur der Hash geht an VirusTotal / MalwareBazaar |
| Leak-Check | Passwort per k-Anonymität (nur 5 Zeichen des Hashes verlassen das Gerät), eigene E-Mail bei HIBP |
| Schwachstellen | CVE-Details (NVD), aktiv ausgenutzt (CISA KEV), neue KEV-Einträge |
| EXIF-Viewer | Foto-Metadaten lokal lesen, Kopie ohne Metadaten speichern |
| Werkzeugkasten | Base64/Hex/URL, JWT, Subnetz, Zeitstempel, QR-Code |
| Link-Launcher | Dienste ohne API per Link, **eigene Tools** mit URL-Vorlagen |
| Netz-Tools | Ping, Port-Check, Wake-on-LAN, nmap (nur Erkennung) |
| Flugradar | Flugzeuge in der Nähe (ADSB.lol) |
| Geo & Sonne | Sonnenstand/Schattenwinkel, Geolokations-Checkliste |

Jedes Ergebnis lässt sich mit dem Ordner-Symbol in die **aktive Fallakte** übernehmen. Ergebnisse kommen aus dem Cache, wenn sie frisch genug sind (Symbol „aus Cache“, Aktualisieren-Knopf daneben).

## Schlüsselbund

Viele Dienste brauchen einen (meist kostenlosen) API-Schlüssel. Trag ihn in der App **Schlüsselbund** ein – er wird verschlüsselt gespeichert und nie an den Browser zurückgegeben. Woher du welchen Schlüssel bekommst: [API-Schlüssel](api-schluessel.md).

## KI-Assistent

- **Claude** (Standard: Sonnet 5.5, wählbar Opus 5.5 / Haiku 5.5) mit deinem Anthropic-API-Schlüssel, oder **Ollama** lokal (erst ein Modell laden: `ollama pull llama3.1:8b`).
- **Rechte-Modi** (Umschalt+Tab im Eingabefeld): *Fragen* (jede Aktion bestätigen) · *Auto-Lesen* (reine Abfragen automatisch) · *Plan* (nur Vorschlag) · *Alles erlauben*.
- **Datenfilter** je Anbieter: nur technische Daten / pseudonymisiert / alles. Standard: Claude „nur technisch“, Ollama „alles“.
- **Merkzettel:** bestätigte Fakten über dein Setup, die die KI kennt.
- **Budget:** Kostenanzeige und Warnung ab einem Monatsbetrag.
- Ergebnisse von Tools gelten für die KI als **nicht vertrauenswürdig** – trotzdem: Im Modus „Alles erlauben“ können versteckte Anweisungen in Webseiten die KI zu ungewollten Aktionen bringen.

## Daten

- **Verlauf:** jede Abfrage, durchsuchbar.
- **Fallakten:** Indikatoren, Notizen, Ergebnisse; Export als Markdown oder PDF (Drucken).
- **Dateien:** virtuelles Dateisystem im Browser.
- **Protokoll:** fälschungssicher (Hash-Kette) – „Prüfen“ zeigt, ob etwas verändert wurde.
- **Backups & Fristen:** tägliche Sicherung, verschlüsselte Kopien in weitere Ordner (z.B. OneDrive), verschlüsselter Export, Löschfristen.
- **Wiederherstellen:** Server stoppen, dann `node scripts/launcher.mjs restore <datei.accbak>`.

## Homelab, Status, Alarme

- **Geräte:** Tailscale-Geräteliste (API-Schlüssel „tailscale“), eigene Domains/IPs, Links zu „Wo ist?“.
- **Homelab:** Portainer, Proxmox, Home Assistant (Fritz!Box vorerst Beispieldaten). Bis du etwas einrichtest, siehst du Beispieldaten.
- **Status:** Internet, Server, Zertifikate deiner Domains, öffentliche Statusseiten.
- **Alarme:** Regeln (Statusseite, Gerät offline, neue KEV-Lücke für dein Produkt, Zertifikat läuft ab, Website down), Kanäle: App, Web-Push, ntfy, Telegram, Discord, E-Mail. Geprüft wird alle 15 Minuten, **solange der Server läuft**.

## Anmeldung (Passkey)

1. Beim ersten Start zeigt das Start-Fenster einen **Einrichtungs-Code**.
2. Öffne die App, gib den Code ein und lege den Passkey an – z.B. in **Bitwarden** (Browser-Erweiterung oder App).
3. Du bekommst **10 Wiederherstellungs-Codes** – sicher aufbewahren (z.B. in Bitwarden als Notiz).
4. Weitere Passkeys (Handy, zweiter Browser, Tailscale-Adresse) legst du in der App **Sicherheit** an. Ein Passkey gilt immer nur für die Adresse, auf der er angelegt wurde (z.B. `localhost` *oder* `dein-pc.tailnet.ts.net`).

Notfall: `node scripts/launcher.mjs reset-auth` (Server vorher stoppen) entfernt alle Passkeys; beim nächsten Start gibt es einen neuen Einrichtungs-Code.

## Handy & Installation

- **Android/Chrome/Edge:** „Installieren“ im Hinweis oder im Browser-Menü.
- **iPhone/iPad:** In Safari *Teilen → Zum Home-Bildschirm*. Push-Benachrichtigungen funktionieren nur aus der installierten App.
- Zugriff von unterwegs: [Tailscale-HTTPS](tailscale.md).

## Präsentationsmodus

`Alt+Umschalt+P` oder das Augen-Symbol: verpixelt IPs, E-Mails, Schlüssel und andere markierte Werte und schaltet Benachrichtigungen stumm.

## Lite-Version

Unter <https://bastild.github.io/ai-command-center/> läuft eine Version ohne Backend: lokale Werkzeuge, Deep-Links und Dienste, die direkte Browser-Abfragen erlauben. Keine KI, keine Schlüssel, kein Login.
