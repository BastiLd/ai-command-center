# Änderungen

## 1.0.0 – 2026-12-03

Erste vollständige Version (alle Phasen des Bauplans).

### Phase 0 – Fundament
- Vite + React 19 + TypeScript, Hono-Backend auf Node, `node:sqlite`, ein eigenständiges Server-Bundle
- Design-Tokens in drei Ebenen, 6 Themes, Boot-Skript gegen Flackern, Deutsch/Englisch
- `start.bat`/`stop.bat`, Docker + Compose, CI, GitHub-Pages-Lite-Version

### Phase 1 – Desktop
- Eigene Fenster-Engine (Ziehen, 8-Kanten-Resize, Einrasten, Magnet-Kanten, Maximieren), automatisches Kacheln, 4 Arbeitsbereiche
- Dock, Befehlspalette (`Strg+K`), Layouts mit Vorlagen und JSON-Export, Pop-out für zweite Monitore, editierbare Tastenkürzel

### Phase 2 – Tool-Kern
- Verschlüsselter Schlüsselbund, Tool-Proxy mit Cache und Rate-Limits, 19 Anbieter-Adapter (Server und Browser)
- Eingabe-Erkennung inkl. entschärfter Schreibweisen, 16 Tool-Apps, Link-Launcher mit Tool-Editor, Netz-Tools

### Phase 3 – Oberflächen & KI
- Kontrollzentrum mit Widgets (Drag & Drop), Hybrid- und Chat-Oberfläche
- KI-Assistent: Claude (Sonnet/Opus/Haiku 5.5) und Ollama, Streaming, Werkzeuge, Rechte-Modi, Datenfilter, Merkzettel, Budget

### Phase 4 – Daten & Homelab
- Verlauf, Fallakten mit Bericht (Markdown/PDF), Dateien, Hash-Ketten-Protokoll
- Verschlüsselte Backups + Wiederherstellung, Löschfristen
- Geräte (Tailscale), Homelab (Portainer, Proxmox, Home Assistant), Status, Alarme (App, Push, ntfy, Telegram, Discord, E-Mail)
- Präsentationsmodus, Shader-Hintergrund, Theme-Editor

### Phase 5 – Release
- Passkey-Login (Bitwarden-kompatibel) mit Einrichtungs-Code, Wiederherstellungs-Codes und `reset-auth`
- PWA: Manifest, Icons, Service Worker (Offline-Oberfläche, Web-Push), Installations-Hinweis für iOS
- Tailscale-HTTPS (`config.env`), Handbuch, API-Schlüssel-Anleitung, rechtliche Hinweise, In-App-Hilfe
