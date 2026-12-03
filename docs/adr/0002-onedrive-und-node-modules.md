# ADR 0002 – node_modules außerhalb von OneDrive

**Status:** angenommen · 2026-12-03

## Kontext

Der Projektordner liegt in OneDrive. `node_modules` (≈ 270 MB, zehntausende Dateien) und Build-Ausgaben sollen nicht synchronisiert werden. OneDrive synchronisiert Inhalte hinter einer Verzeichnis-Verknüpfung (Junction) nicht – **aber npm ersetzt eine verknüpfte `node_modules` bei `npm install`/`npm ci` durch einen echten Ordner** (beim Bau von Phase 0 beobachtet).

## Entscheidung

- `node_modules` und `dist` sind Junctions nach `C:\dev\ai-command-center.local\`.
- Paketänderungen laufen über `node scripts/launcher.mjs npm …`: npm arbeitet im lokalen Ordner auf Kopien von `package.json`/`package-lock.json`, die danach zurückkopiert werden.
- Der Launcher repariert bei jedem Start einen echten `node_modules`-Ordner in OneDrive (Umbenennen auf demselben Laufwerk, danach neue Junction).

## Folgen

- Direktes `npm install` im Projektordner funktioniert, verschiebt die Dateien aber kurz in OneDrive; der nächste Start räumt auf.
- In CI, Docker und außerhalb von OneDrive gilt der normale npm-Ablauf.
