# AI Command Center

Ein Web-Desktop („Web-OS“) für OSINT-Recherche, Security-Checks und Homelab-Verwaltung – für **eine Person**, auf die eigenen Konten, Geräte, IPs und Domains ausgerichtet.

> **Stand:** Phase 0 (Fundament) von v1.0. Fenster-Engine, Tools, KI und PWA folgen in den Phasen 1–5.

## Editionen

| Edition | Wo | Inhalt |
|---|---|---|
| **Vollversion** | lokal per `start.bat` oder per Docker am Homeserver | alles, mit Backend (API-Proxy, KI, Verlauf, Alarme) |
| **Lite** | GitHub Pages | nur, was ohne Backend geht: lokale Werkzeuge, Deep-Links, schlüssellose Dienste |

## Schnellstart (Windows)

Voraussetzung: [Node.js](https://nodejs.org) 24 oder neuer.

- **Starten:** `start.bat` doppelklicken. Beim ersten Mal werden Abhängigkeiten installiert und die App gebaut; danach öffnet sich der Browser auf <http://localhost:8420>.
- **Beenden:** `stop.bat`.
- Weitere Befehle: `node scripts/launcher.mjs status | restart | setup`, `start.bat --rebuild`, `start.bat --port 9000`, `start.bat --no-browser`.

Daten (Datenbank, Logs, später Schlüssel und Backups) liegen **nie** im Projektordner, sondern unter `%LOCALAPPDATA%\AI-Command-Center` (änderbar mit `ACC_DATA_DIR`).

### Projekt in OneDrive

Liegt der Ordner in OneDrive, legt der Launcher `node_modules` und `dist` als Verzeichnis-Verknüpfung (Junction) nach `C:\dev\ai-command-center.local\` (änderbar mit `ACC_LOCAL_DIR`), damit OneDrive sie nicht synchronisiert.

**Wichtig:** npm ersetzt eine verknüpfte `node_modules` beim Installieren durch einen echten Ordner. Deshalb npm-Befehle, die Pakete ändern, dort immer über den Launcher ausführen:

```powershell
node scripts/launcher.mjs npm install <paket>
```

Der Launcher führt npm im lokalen Ordner aus, kopiert `package.json`/`package-lock.json` zurück und verschiebt einen versehentlich angelegten `node_modules`-Ordner bei jedem Start automatisch wieder aus OneDrive heraus.

## Homeserver (Docker)

```powershell
docker compose up -d
```

Die App lauscht nur auf `127.0.0.1:8420` des Servers. Von unterwegs per Tailscale: `tailscale serve --bg 8420` und den Tailscale-Namen in `ACC_ALLOWED_HOSTS` eintragen. Optionaler Speedtest: `docker compose --profile speedtest up -d`.

## Entwicklung

| Befehl | Zweck |
|---|---|
| `npm run dev` | Server (Port 8420, Neustart bei Änderungen) + Vite (Port 5173) |
| `npm run dev:lite` | Lite-Edition im Vite-Dev-Server |
| `npm run build` / `build:lite` | Vollversion nach `dist/client` + `dist/server`, Lite nach `dist/lite` |
| `npm run typecheck` / `lint` / `format` | Prüfungen und Formatierung |
| `npm test` | Unit-Tests (Vitest, Client + Node) |
| `npm run test:e2e` | Browser-Tests (Playwright) gegen das gebaute Full-Build. Lokal ohne Browser-Download: `PW_CHANNEL=chrome` |

Architektur und Schnittstellen: [docs/architecture.md](docs/architecture.md) · Entscheidungen: [docs/adr/](docs/adr/).

## Sicherheit

- Der Server bindet standardmäßig nur an `127.0.0.1` und lässt nur bekannte Hostnamen zu (Schutz gegen DNS-Rebinding).
- Zustandsändernde Anfragen brauchen den Header `X-ACC-Request: 1` und einen passenden `Origin` (CSRF-Schutz).
- Strenge Content-Security-Policy, keine eingebetteten fremden Seiten.
- Ergebnisse externer Dienste gelten als nicht vertrauenswürdig und werden nur als Text dargestellt.

## Rechtliches

Die App ist für **eigene** Systeme, Konten und Domains gedacht. Netz-Scans fremder Systeme, Recherchen über Dritte und das Mitschneiden von Funk können rechtlich problematisch sein. Nutzungsbedingungen der angebundenen Dienste (z.B. „nur nicht-kommerziell“) gelten zusätzlich.

## Lizenz

[MIT](LICENSE)
