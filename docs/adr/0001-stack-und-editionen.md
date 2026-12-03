# ADR 0001 – Stack und zwei Editionen aus einem Code

**Status:** angenommen · 2026-12-03

## Kontext

Die App soll lokal auf einem Windows-PC, am Homeserver und eingeschränkt auf GitHub Pages laufen, für eine Person, ohne SEO-Bedarf, mit vielen Fenstern und viel Client-Zustand.

## Entscheidung

- **Vite + React 19 + TypeScript als SPA**, kein SSR. Zustand (Store), Tailwind v4 mit CSS-Variablen-Tokens, i18next.
- **Hono auf Node** als Backend im selben Repo, gebündelt mit esbuild zu einer einzigen Datei (`dist/server/index.mjs`), die ohne `node_modules` läuft.
- **`node:sqlite`** statt einer nativen SQLite-Bibliothek: keine Kompilierung, keine Binärabhängigkeit.
- **Edition als Build-Konstante** (`VITE_EDITION` aus `.env` bzw. `.env.lite`). Die Lite-Edition nutzt denselben Client ohne Backend.
- **TypeScript 6.0** statt 7.0: typescript-eslint unterstützt 7.x noch nicht.

## Folgen

- Ein Docker-Image ohne Build-Werkzeuge zur Laufzeit; der Windows-Start braucht nur Node.
- Apps müssen angeben, in welchen Editionen sie laufen (`editions` im Manifest).
