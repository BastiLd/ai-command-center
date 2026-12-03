# AI Command Center

Ein Web-Desktop („Web-OS“) für OSINT-Recherche, Security-Checks und Homelab-Verwaltung – für **eine Person**, ausgerichtet auf die eigenen Konten, Geräte, IPs und Domains.

- **Vier Oberflächen** auf einem gemeinsamen Zustand: Desktop (freie Fenster, Einrasten, automatisches Kacheln, 4 Arbeitsbereiche), Kontrollzentrum (Widgets), Hybrid, KI-Chat
- **Über 30 Apps**: Lookup mit Typ-Erkennung, IP-Analyse, DNS & Mail-Sicherheit, Zertifikate, Webarchiv, URL-Check, Datei-Check, Leak-Check, Schwachstellen (NVD/KEV), EXIF, Werkzeugkasten, Link-Launcher mit eigenen Tools, Netz-Tools, Flugradar, Geo & Sonne, Fallakten, Verlauf, Dateien, Protokoll, Backups, Geräte, Homelab, Status, Alarme, Theme-Editor …
- **KI-Assistent**: Claude (Sonnet 5.5 Standard) oder lokal Ollama, mit Werkzeugzugriff, Rechte-Modi, Datenfilter, Merkzettel und Budget
- **Sicherheit**: Passkey-Login (Bitwarden-kompatibel), verschlüsselter Schlüsselbund, fälschungssicheres Protokoll, strenge CSP, verschlüsselte Backups
- **PWA**: installierbar auf PC, Android und iPhone, Offline-Oberfläche, Web-Push

> Dokumentation: [Handbuch](docs/handbuch.md) · [API-Schlüssel](docs/api-schluessel.md) · [Tailscale-HTTPS](docs/tailscale.md) · [Rechtliche Hinweise (AT)](docs/rechtliches.md) · [Architektur](docs/architecture.md) · [Entscheidungen](docs/adr/) · [Änderungen](CHANGELOG.md)

## Editionen

| Edition | Wo | Inhalt |
|---|---|---|
| **Vollversion** | lokal per `start.bat` oder per Docker am Homeserver | alles, mit Backend |
| **Lite** | [GitHub Pages](https://bastild.github.io/ai-command-center/) | nur, was ohne Backend geht: lokale Werkzeuge, Deep-Links, schlüssellose Dienste mit CORS – keine KI, keine Schlüssel |

## Schnellstart (Windows)

Voraussetzung: [Node.js](https://nodejs.org) 24 oder neuer.

1. `start.bat` doppelklicken. Beim ersten Mal werden Abhängigkeiten installiert und die App gebaut; danach öffnet sich <http://localhost:8420>.
2. Das Start-Fenster zeigt einen **Einrichtungs-Code** – damit legst du deinen ersten Passkey an und bekommst Wiederherstellungs-Codes.
3. Beenden mit `stop.bat`.

Weitere Befehle (`node scripts/launcher.mjs …`): `status`, `restart`, `setup`, `restore <datei.accbak>`, `reset-auth`, `npm <args>`. Optionen für `start.bat`: `--rebuild`, `--port 9000`, `--no-browser`.

Daten (Datenbank, Schlüssel, Logs, Backups) liegen **nie** im Projektordner, sondern unter `%LOCALAPPDATA%\AI-Command-Center` (änderbar mit `ACC_DATA_DIR`). Einstellungen für den Server können dort in `config.env` stehen (z.B. `ACC_ALLOWED_HOSTS`).

### Projekt in OneDrive

Liegt der Ordner in OneDrive, legt der Launcher `node_modules` und `dist` als Verzeichnis-Verknüpfung nach `C:\dev\ai-command-center.local\`. npm ersetzt eine verknüpfte `node_modules` beim Installieren durch einen echten Ordner – Paketänderungen deshalb dort immer über den Launcher:

```powershell
node scripts/launcher.mjs npm install <paket>
```

Siehe [ADR 0002](docs/adr/0002-onedrive-und-node-modules.md) und [ADR 0003](docs/adr/0003-arbeitsklon-ausserhalb-onedrive.md).

## Homeserver (Docker)

```powershell
docker compose up -d
```

Die App lauscht nur auf `127.0.0.1:8420`. Von unterwegs per Tailscale: siehe [Tailscale-HTTPS](docs/tailscale.md). Optionaler Speedtest: `docker compose --profile speedtest up -d`.

## Entwicklung

| Befehl | Zweck |
|---|---|
| `npm run dev` | Server (Port 8420, Neustart bei Änderungen) + Vite (Port 5173) |
| `npm run dev:lite` | Lite-Edition im Vite-Dev-Server |
| `npm run build` / `build:lite` | Vollversion nach `dist/client` + `dist/server`, Lite nach `dist/lite` |
| `npm run typecheck` / `lint` / `format` | Prüfungen und Formatierung |
| `npm test` | Unit-Tests (Vitest, Client + Node) |
| `npm run test:e2e` | Browser-Tests (Playwright). Lokal ohne Browser-Download: `PW_CHANNEL=chrome` |
| `node tooling/make-icons.mjs` | PWA-Icons aus dem SVG neu erzeugen |

## Sicherheit

- Server bindet standardmäßig an `127.0.0.1`, akzeptiert nur bekannte Hostnamen (DNS-Rebinding-Schutz), CSRF-Header für schreibende Anfragen, strenge Content-Security-Policy.
- Ohne eingerichteten Passkey ist die API nur über `localhost` erreichbar; danach braucht jede Anfrage eine Sitzung.
- API-Schlüssel AES-256-GCM-verschlüsselt, Hauptschlüssel getrennt von der Datenbank; Backups mit eigener Passphrase (scrypt + AES-256-GCM).
- Ergebnisse externer Dienste gelten als nicht vertrauenswürdig (nur als Text dargestellt, für die KI markiert).
- Netz-Tools nur zur Erkennung (kein Exploit, kein Brute-Force), Warnung bei fremden Zielen.

## Rechtliches

Die App ist für **eigene** Systeme, Konten und Domains gedacht. Details und Grenzen: [Rechtliche Hinweise (Österreich)](docs/rechtliches.md) – kein Rechtsrat.

## Lizenz

[MIT](LICENSE)
