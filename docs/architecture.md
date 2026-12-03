# Architektur – AI Command Center

Dieses Dokument ist der **verbindliche Vertrag** für alle Teile des Projekts. Wer Code schreibt, hält sich an die Namen, Pfade und Schnittstellen hier. Änderungen am Vertrag werden hier zuerst eingetragen.

## 1. Überblick

AI Command Center ist ein Web-Desktop („Web-OS“) für OSINT-Recherche, Security-Checks und Homelab-Verwaltung für **eine Person**.

Es gibt zwei **Editionen** aus demselben Code:

| Edition | Wo | Backend | Inhalt |
|---|---|---|---|
| `full` | Lokal per `start.bat`/`stop.bat` (Node) oder per Docker am Homeserver; Zugriff über `localhost` bzw. Tailscale-HTTPS | Ja (Hono auf Node) | Alles: API-Proxy mit Schlüsseln, KI, Verlauf, Protokoll, Alarme |
| `lite` | GitHub Pages (`/ai-command-center/`) | Nein | Nur, was ohne Backend geht: lokale Werkzeuge, Deep-Links, schlüssellose Dienste mit CORS |

Die Edition ist eine Build-Konstante: `import.meta.env.VITE_EDITION` (`'full' | 'lite'`), im Client über `EDITION` aus `@/client/lib/edition`.

## 2. Verzeichnisstruktur

```
ai-command-center/
  index.html                  Einstieg (lädt public/theme-boot.js synchron, dann src/client/main.tsx)
  public/
    theme-boot.js             Mini-Skript vor dem ersten Paint (Theme/Motion/Sprache setzen) – klassisch, kein Modul
    favicon.svg
  src/
    client/                   React-SPA (Browser)
      main.tsx, App.tsx
      lib/                    kleine Helfer (edition.ts, cn.ts, …)
      theme/                  Token-Schema, 6 Themes, applyTheme()
      styles/index.css        Tailwind-Import, @theme-Mapping, Basis-Styles, Fonts
      i18n/                   i18next-Setup + locales/de.json, en.json
      os/                     Zustand-Stores (settings, windows, …)
      registry/               App-Registry: Typen + Liste aller Apps
      apps/<app-id>/          eine App = Manifest (index.ts) + Fenster-Komponente(n)
      shell/                  Shells (Desktop, Kontrollzentrum, Hybrid, Chat) + gemeinsame UI (TopBar, Window, Dock)
      test/setup.ts           Vitest-Setup (jest-dom)
    server/                   Hono-Backend (Node)
      index.ts                Einstieg: Config, DB, Server starten, Shutdown
      app.ts                  createApp(deps) – Hono-App ohne Seiteneffekte (testbar)
      config.ts               Konfiguration aus Env (zod-validiert)
      db/                     node:sqlite + Migrationen
      middleware/             Sicherheit (Host-Prüfung, Origin/CSRF, Header)
      routes/                 health.ts, system.ts, …
    shared/                   Code für Client UND Server (keine DOM-/Node-APIs)
  scripts/                    Laufzeit-Skripte ohne Abhängigkeiten (laufen VOR npm install)
    launcher.mjs              start | stop | restart | status | setup (für start.bat / stop.bat)
    lib/paths.mjs             Datenordner, Projekt-/Junction-Pfade (kanonisch, auch vom Server importiert)
  tooling/                    Build-Werkzeuge
    vite-plugin-themes.ts     erzeugt CSS aller Themes als virtuelles Modul
    build-server.mjs          bündelt src/server → dist/server/index.mjs (esbuild)
  tests/e2e/                  Playwright-Tests
  docs/                       Doku (deutsch), ADRs in docs/adr/
  start.bat, stop.bat         Windows-Starter
  Dockerfile, docker-compose.yml
```

Build-Ausgaben: `dist/client/` (full), `dist/lite/` (lite), `dist/server/index.mjs` (Server-Bundle, eigenständig ohne `node_modules`).

Die Edition kommt aus `.env` (`VITE_EDITION=full`) bzw. `.env.lite` (`VITE_EDITION=lite`, Modus `--mode lite`). Vite bettet Schriften nie als `data:`-URL ein (CSP `font-src 'self'`).

## 3. Konventionen

- TypeScript 6.0 `strict` (7.0 wird von typescript-eslint noch nicht unterstützt), ESM überall, Import-Alias `@/` → `src/` (z.B. `@/client/theme`).
- Dateien, die die Vite-Konfiguration lädt (`tooling/`, `src/client/theme/**`), importieren relativ **mit** `.ts`-Endung (Vites künftiger nativer Config-Loader verlangt das).
- **Code und Kommentare englisch, Oberfläche zweisprachig** (DE/EN) – sichtbare Texte nur über i18n-Schlüssel, nie hart im Code.
- Keine Default-Exports, außer bei Fenster-Komponenten, die per `React.lazy` geladen werden.
- Externe Daten (API-Antworten, Tool-Ergebnisse) sind **untrusted**: nie `dangerouslySetInnerHTML`, immer als Text rendern.
- Formatierung: Prettier (`singleQuote`, keine Semikolons, Breite 100). Lint: ESLint (typescript-eslint, react-hooks).
- Keine Geheimnisse, keine privaten Daten (Domains, IPs, Namen, E-Mails) im Repo. Persönliches landet nur im Datenordner.

## 4. Design-Tokens und Themes

Drei Ebenen als CSS-Variablen am `<html>`:

**Ebene 1 – Primitive** (pro Theme): `--gray-1` … `--gray-12`, `--accent-1` … `--accent-12` (OKLCH, 1 = Hintergrund-nah, 12 = Text-nah), Schriften `--font-ui`, `--font-code`.

**Ebene 2 – Semantisch** (pro Theme, Pflicht für jedes Theme):

| Variable | Zweck |
|---|---|
| `--bg` | App-Hintergrund |
| `--surface-1` / `--surface-2` / `--surface-3` | Fensterinhalt / erhöht (Titelleiste, Karten) / am höchsten (Menüs, Popover) |
| `--surface-glass` | durchscheinende Fläche (Kontrollzentrum, Dock) |
| `--border-subtle` / `--border-default` / `--border-strong` | Haarlinien / Standard / betont |
| `--text-primary` / `--text-secondary` / `--text-tertiary` | Text in drei Stufen |
| `--text-on-accent` | Text auf `--accent` |
| `--accent` / `--accent-hover` | Akzentfarbe (Primärbutton, Fokus, aktives Fenster) |
| `--accent-subtle` | getönter Hintergrund für Auswahl |
| `--accent-text` | Akzent als Textfarbe auf Flächen |
| `--focus-ring` | Fokusring |
| `--success`, `--warning`, `--danger`, `--info` (+ jeweils `-subtle`) | Status, entsättigt |
| `--elev-window` / `--elev-popover` | Schatten (box-shadow-Werte) |
| `--overlay` | Abdunklung hinter Dialogen |
| `--selection` | Textauswahl |

**Ebene 3 – Komponenten** (Standardwerte in `styles/index.css`, Themes dürfen überschreiben): `--r-control` (6–8px), `--r-window` (10–12px), `--r-tile`, `--r-panel` (16–20px), `--window-titlebar-h` (34px), `--topbar-h` (32px), `--dock-height` (56px), `--dock-blur` (24px), `--shell-gap` (8px).

**Bewegung** (global): `--ease-out: cubic-bezier(.16,1,.3,1)`, `--ease-in-out: cubic-bezier(.65,0,.35,1)`, `--dur-1: 120ms`, `--dur-2: 200ms`, `--dur-3: 320ms`, `--stagger: 30ms`. Bei `[data-motion="off"]` sind alle Dauern `0ms`.

**Attribute am `<html>`:** `data-theme` (Theme-ID), `data-motion` (`off` | `subtle` | `full`), `data-edition` (`full` | `lite`), `data-presentation` (`on` wenn Präsentationsmodus), `lang` (`de` | `en`).

**Theme-IDs:** `graphite` (Standard), `midnight-indigo`, `mono-paper-dark`, `aurora-glass`, `terminal`, `daylight`.

```ts
// src/client/theme/types.ts
export type ThemeId = 'graphite' | 'midnight-indigo' | 'mono-paper-dark' | 'aurora-glass' | 'terminal' | 'daylight'
export type ThemeBackground = 'none' | 'aurora' | 'grid' | 'scanlines'
export interface ThemeDefinition {
  id: ThemeId
  name: { de: string; en: string }
  scheme: 'dark' | 'light'
  themeColor: string               // Hex für <meta name="theme-color">
  fonts: { ui: string; code: string } // CSS font-family Stacks
  primitives: { gray: string[]; accent: string[] } // je genau 12 OKLCH-Werte
  semantic: Record<SemanticToken, string>
  component?: Partial<Record<ComponentToken, string>>
  effects: { background: ThemeBackground; grain: number } // grain 0..0.06
}
```

`@/client/theme` exportiert: `THEMES` (Array aller Definitionen), `THEME_IDS`, `DEFAULT_THEME_ID` (`'graphite'`), `getTheme(id)`, `isThemeId(x)`, `applyTheme(id, options?)` (setzt `data-theme`, `meta[name=theme-color]`, `color-scheme`; mit `options.origin = {x, y}` als kreisförmiger View-Transition-Reveal, falls unterstützt und Motion nicht `off`) sowie die Typen.

Das CSS der Themes erzeugt `tooling/vite-plugin-themes.ts` (Export `accThemes()`) als virtuelles Modul **`virtual:acc-themes.css`** aus den TS-Definitionen: je Theme ein Block `[data-theme="<id>"] { … }`. `src/client/styles/index.css` importiert Tailwind; `main.tsx` importiert `virtual:acc-themes.css`.

**Tailwind-Mapping** (`@theme inline` in `styles/index.css`) – diese Utility-Namen benutzen alle Komponenten:

| Utility-Farbe | Variable |
|---|---|
| `bg`, `surface-1`, `surface-2`, `surface-3`, `glass` | `--bg`, `--surface-1..3`, `--surface-glass` |
| `line-subtle`, `line`, `line-strong` | `--border-subtle`, `--border-default`, `--border-strong` |
| `fg`, `fg-2`, `fg-3`, `on-accent` | `--text-primary`, `--text-secondary`, `--text-tertiary`, `--text-on-accent` |
| `accent`, `accent-hover`, `accent-subtle`, `accent-text` | gleichnamige Variablen |
| `success`, `warning`, `danger`, `info` (+ `-subtle`) | gleichnamige Variablen |

Beispiele: `bg-surface-2 text-fg border border-line-subtle`, `text-fg-2`, `bg-accent text-on-accent`. Radien: `rounded-control`, `rounded-window`, `rounded-tile`, `rounded-panel`. Schatten: `shadow-window`, `shadow-popover`. Schriften: `font-sans` (= `--font-ui`), `font-mono` (= `--font-code`).

## 5. Einstellungen (Settings-Store)

`localStorage`-Schlüssel **`acc.settings.v1`** (JSON), gelesen von `public/theme-boot.js` vor dem ersten Paint und geschrieben vom Store `useSettings` in `@/client/os/settings`:

```ts
interface SettingsState {
  theme: ThemeId          // Standard 'graphite'
  locale: 'de' | 'en'     // Standard 'de'
  motion: 'off' | 'subtle' | 'full' // Standard 'subtle'
  presentation: boolean   // Standard false (wird NICHT persistiert)
  setTheme(id: ThemeId, origin?: { x: number; y: number }): void
  setLocale(l: 'de' | 'en'): void
  setMotion(m: 'off' | 'subtle' | 'full'): void
  setPresentation(on: boolean): void
}
```

Persistiert werden nur `theme`, `locale`, `motion` im Format `{"theme":"graphite","locale":"de","motion":"subtle"}`. Ungültige oder fehlende Werte fallen auf die Standards zurück (Boot-Skript und Store identisch). `prefers-reduced-motion: reduce` erzwingt beim Booten `data-motion="off"`, solange der Nutzer nichts gespeichert hat.

## 6. App-Registry

Apps sind Daten. Shells rendern Manifeste und kennen keine einzelnen Tools.

```ts
// src/client/registry/types.ts
import type { ComponentType, LazyExoticComponent } from 'react'
import type { LucideIcon } from 'lucide-react'
export type Edition = 'full' | 'lite'
export type AppCategory = 'system' | 'network' | 'threat-intel' | 'identity' | 'geo' | 'utilities' | 'devices' | 'homelab' | 'ai' | 'hobby'
export type Capability = 'local' | 'api' | 'deeplink' | 'embed'
export type InputKind = 'ipv4' | 'ipv6' | 'cidr' | 'domain' | 'url' | 'email' | 'md5' | 'sha1' | 'sha256' | 'asn' | 'username' | 'mac' | 'coordinates' | 'text' | 'file' | 'image'
export interface AppWindowProps { windowId: string; initialInput?: string }
export interface AppManifest {
  id: string                       // kebab-case, eindeutig
  titleKey: string                 // i18n-Schlüssel, z.B. 'apps.hash.title'
  descriptionKey: string
  icon: LucideIcon
  category: AppCategory
  capabilities: Capability[]
  editions: Edition[]              // in welchen Editionen verfügbar
  requires?: { backend?: boolean; apiKeys?: string[] }
  accepts?: InputKind[]            // für die Eingabe-Erkennung (Phase 2)
  defaultSize: { w: number; h: number } // px
  minSize?: { w: number; h: number }
  singleton?: boolean
  keywords?: string[]              // Suchbegriffe (Command Palette)
  Window: LazyExoticComponent<ComponentType<AppWindowProps>>
}
```

`@/client/registry` exportiert `APPS: readonly AppManifest[]`, `getApp(id)`, `appsForEdition(edition)`. Jede App liegt in `src/client/apps/<id>/` mit `index.ts` (Manifest, `Window: lazy(() => import('./…Window'))`) und der Fenster-Komponente (Default-Export).

## 7. i18n

i18next + react-i18next, Ressourcen gebündelt in `src/client/i18n/locales/de.json` und `en.json` (identische Schlüssel, verschachtelt). Standard `de`. Namensräume per Präfix: `app.*`, `shell.*`, `settings.*`, `apps.<id>.*`, `common.*`. Ein Unit-Test prüft, dass beide Dateien dieselben Schlüssel haben und jedes Manifest seine Schlüssel findet.

## 8. Server

**Konfiguration** (Env, validiert mit zod in `src/server/config.ts`):

| Variable | Standard | Bedeutung |
|---|---|---|
| `ACC_HOST` | `127.0.0.1` | Bind-Adresse (Docker: `0.0.0.0`) |
| `ACC_PORT` | `8420` | Port |
| `ACC_DATA_DIR` | siehe unten | Datenordner |
| `ACC_ALLOWED_HOSTS` | leer | zusätzliche erlaubte Hostnamen, kommagetrennt (z.B. Tailscale-Name) |
| `ACC_STATIC_DIR` | `<app>/dist/client` | ausgelieferter Client |
| `ACC_LOG_LEVEL` | `info` | `debug` \| `info` \| `warn` \| `error` |

**Datenordner** (`resolveDataDir()` in `scripts/lib/paths.mjs`): `ACC_DATA_DIR`, sonst Windows `%LOCALAPPDATA%\AI-Command-Center`, macOS `~/Library/Application Support/AI-Command-Center`, Linux `$XDG_DATA_HOME/ai-command-center` bzw. `~/.local/share/ai-command-center`. Unterordner: `db/`, `logs/`, `run/`, `backups/`. Liegt **nie** in einem OneDrive-Ordner (der Launcher prüft das).

**Datenbank:** `node:sqlite` (`DatabaseSync`), Datei `db/acc.db`, `journal_mode=WAL`, `foreign_keys=ON`. Migrationen als geordnete Liste `{ id, sql }` in `src/server/db/migrations.ts`; Tabelle `_migrations` merkt sich angewendete IDs.

**Endpunkte (Phase 0):**
- `GET /api/health` → `{ status: 'ok', version, edition: 'full', time }`
- `GET /api/system/info` → `{ version, node, platform, uptimeSec }`
- `POST /api/system/shutdown` → nur von Loopback-Adressen und nur mit Header `X-ACC-Shutdown-Token` (Wert aus der Laufzeitdatei); beendet den Server sauber.

Fehlerformat: `{ error: { code: string, message: string } }`.

**Laufzeitdatei** `run/server.json`: `{ pid, host, port, version, startedAt, shutdownToken }` (zufälliges Token je Start, Dateirechte möglichst nur für den Nutzer).

**Sicherheits-Grundlinie** (Middleware, für alle Anfragen):
1. **Host-Prüfung** gegen DNS-Rebinding: erlaubt sind `localhost`, `127.0.0.1`, `[::1]` und `ACC_ALLOWED_HOSTS` (Port egal). Sonst `421`/`403`.
2. **CSRF:** Für `POST|PUT|PATCH|DELETE` muss `Origin` (falls vorhanden) zu einem erlaubten Host gehören, und der Header `X-ACC-Request: 1` gesetzt sein (der Client setzt ihn immer).
3. **Header:** strenge CSP (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (Kamera, Mikrofon, Standort aus), `Cross-Origin-Opener-Policy: same-origin`.
4. Statische Dateien: gehashte Assets `Cache-Control: public, max-age=31536000, immutable`, `index.html` `no-cache`; SPA-Fallback auf `index.html` für Nicht-`/api`-Pfade.
5. Keine Suchbegriffe oder Schlüssel in Logs.

Bis zum Passkey-Login (Phase 5) bindet der Server standardmäßig nur an `127.0.0.1`.

## 9. Launcher und Windows-Start

`start.bat` / `stop.bat` rufen `node scripts/launcher.mjs <befehl>` auf. Der Launcher nutzt **nur Node-Bordmittel** (läuft auch ohne `node_modules`).

- `start [--no-browser] [--rebuild] [--port N]`: Node-Version prüfen (≥ 24) → falls nötig `setup` → falls nötig bauen (`npm run build`) → läuft schon? dann nur Browser öffnen → Server getrennt starten (`detached`, ohne Fenster, Ausgabe in `logs/server.log`) → auf `/api/health` warten → URL ausgeben und Browser öffnen.
- `stop`: Laufzeitdatei lesen → `POST /api/system/shutdown` mit Token → auf Ende warten → notfalls Prozess beenden → Laufzeitdatei löschen.
- `status`, `restart`.
- `setup`: Liegt das Projekt in einem OneDrive-Ordner (Windows), werden **`node_modules` und `dist` als Verzeichnis-Verknüpfung (Junction)** nach `C:\dev\ai-command-center.local\` gelegt (überschreibbar mit `ACC_LOCAL_DIR`), damit OneDrive sie nicht synchronisiert. Danach `npm ci`. Getestet: OneDrive synchronisiert Inhalte hinter einer Junction nicht.
- `npm <args…>`: führt npm aus. In OneDrive läuft npm im lokalen Ordner auf Kopien von `package.json`/`package-lock.json` (danach zurückkopiert), weil npm eine verknüpfte `node_modules` sonst durch einen echten Ordner ersetzt (siehe ADR 0002). `start` und `setup` verschieben einen echten `node_modules`-/`dist`-Ordner in OneDrive automatisch zurück und verknüpfen neu.
- `start` baut neu, wenn Quellen (`src/`, `public/`, `index.html`, `package.json`, `vite.config.ts`) neuer sind als das Build.

## 10. Skripte

| Skript | Zweck |
|---|---|
| `npm run dev` | Server (tsx watch, Port 8420) + Vite (Port 5173, Proxy `/api` → 8420) |
| `npm run dev:lite` | Vite im Lite-Modus |
| `npm run build` | Client (full) + Server-Bundle |
| `npm run build:lite` | Lite-Client nach `dist/lite` (Basis `/ai-command-center/`) |
| `npm run typecheck` / `lint` / `format` / `format:check` / `test` / `test:e2e` | Prüfungen |
| `npm run preview:lite` | gebaute Lite-Version lokal ansehen |
| `npm start` / `npm run stop` | wie `start.bat` / `stop.bat` |

## 11. Tests

- **Vitest** mit zwei Projekten: `client` (jsdom, `src/client/**/*.test.{ts,tsx}`) und `node` (`src/server/**`, `src/shared/**`, `scripts/**`, `tooling/**` mit `*.test.{ts,mjs}`).
- **Playwright** (`tests/e2e`), startet das gebaute Full-Build mit eigenem Temp-Datenordner auf Port 8421. Berichte und Ergebnisse unter `node_modules/.cache/playwright/`. Lokal kann ein installierter Browser statt des Playwright-Downloads genutzt werden: `PW_CHANNEL=chrome` (oder `msedge`).
- **CI** (`.github/workflows/ci.yml`): Typecheck, Lint, Format, Unit-Tests, beide Builds, E2E sowie ein Docker-Build mit Smoke-Test. `pages.yml` veröffentlicht `dist/lite` auf GitHub Pages.

## 12. Ausbau ab Phase 1 (Kurzüberblick)

Der Vertrag oben beschreibt das Fundament; die späteren Phasen bauen darauf auf:

| Bereich | Wo | Kern |
|---|---|---|
| Fenster-Engine | `src/client/os/windows.ts`, `geometry.ts`, `shell/Window.tsx` | Fokus-Reihenfolge statt z-Index-Zähler; Drag/Resize per Pointer Events und `transform`, Store-Schreibzugriff erst bei `pointerup`; Snap-Zonen und Kacheln als reine Funktionen |
| Persistenz (Browser) | `os/persist.ts` (IndexedDB) | Sitzung `acc.session.v1`, Layouts `acc.layouts.v1`, eigene Tools, Dateien |
| Befehle | `os/commands.ts` | Provider-Registry für Palette und KI; Eingabe-Erkennung in `shared/detect.ts` |
| Tools | `shared/providers.ts`, `shared/adapters.ts`, `server/tools/runner.ts` | Adapter laufen im Server (mit Schlüssel, Cache, Limits) und – wenn `browser: true` – direkt in der Lite-Version |
| KI | `server/ai/*`, `client/ai/*` | manuelle Agent-Schleife (Claude Messages API mit Streaming bzw. Ollama), SSE an den Client, Freigaben über `/api/ai/approve`, Datenfilter `server/ai/filter.ts` |
| Daten | `server/data/*`, `server/routes/data.ts` | Verlauf, Hash-Ketten-Protokoll, Fallakten, Backups (`scripts/lib/backup-format.mjs`), Löschfristen |
| Monitoring | `server/monitor/*` | Statusseiten, TLS, Internet, Tailscale, Homelab, Alarmregeln (Übergänge) und Kanäle |
| Login | `server/auth.ts`, `client/auth/*` | Passkeys (SimpleWebAuthn), Sitzungs-Cookie (HttpOnly, SameSite=Strict), Einrichtungs-Code, Wiederherstellungs-Codes |
| PWA | `vite.config.ts` (vite-plugin-pwa, injectManifest), `src/client/sw.ts` | Precache der Oberfläche, SPA-Fallback, Web-Push; API-Antworten werden nie gecacht |

**Neue Server-Endpunkte:** `/api/tools/*`, `/api/keys/*`, `/api/net/*`, `/api/ai/*`, `/api/history`, `/api/audit*`, `/api/cases*`, `/api/data/*`, `/api/backups*`, `/api/devices`, `/api/homelab*`, `/api/status/*`, `/api/alerts*`, `/api/push/*`, `/api/auth/*`.

**Zusätzliche Server-Konfiguration:** `ACC_OLLAMA_URL` (Standard `http://127.0.0.1:11434`); optionale Datei `<Datenordner>/config.env`, die der Launcher als Umgebungsvariablen übergibt.
