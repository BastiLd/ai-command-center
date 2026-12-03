# API-Schlüssel

Schlüssel trägst du in der App **Schlüsselbund** ein. Sie werden mit AES-256-GCM verschlüsselt im Datenordner gespeichert; der Hauptschlüssel liegt getrennt in `keys/master.key`.

Viele Werkzeuge funktionieren **ohne** Schlüssel: Shodan InternetDB, RIPEstat, DNS (Google DoH), RDAP, crt.sh, Wayback Machine, Pwned Passwords, NVD, CISA KEV, ADSB.lol, Statusseiten.

> Limits und Preise laut Anbieterangaben (Stand Dezember 2026) – vor der Nutzung beim Anbieter prüfen.

| Name im Schlüsselbund | Dienst | Wo bekommen | Kostenlos |
|---|---|---|---|
| `anthropic` | Claude API (KI-Assistent) | console.anthropic.com → API Keys | nein – Abrechnung nach Verbrauch, getrennt vom Claude-Abo |
| `virustotal` | VirusTotal | virustotal.com → Profil → API Key | ja: 4/min, 500/Tag, nicht-kommerziell |
| `urlscan` | urlscan.io (Scans) | urlscan.io → Profil → API Key | ja, Kontingente je Sichtbarkeit; Suche geht ohne Schlüssel |
| `abusech` | URLhaus, ThreatFox, MalwareBazaar | auth.abuse.ch | ja (ein Schlüssel für alle drei) |
| `abuseipdb` | AbuseIPDB | abuseipdb.com → Account → API | ja, Tageslimit |
| `shodan` | Shodan Host-Details | account.shodan.io | Free-Konto ohne Query-Credits; mit akademischer Adresse Membership |
| `greynoise` | GreyNoise Community | viz.greynoise.io → API Key | optional, erhöht das Limit |
| `hibp` | Have I Been Pwned (E-Mail-Suche) | haveibeenpwned.com/API/Key | nein (kostenpflichtig) |
| `nvd` | NVD | nvd.nist.gov → Request API Key | optional, erhöht das Limit |
| `adsblol` | ADSB.lol | api.adsb.lol | optional (höheres Limit) |
| `tailscale` | Tailscale-Geräteliste | login.tailscale.com → Settings → Keys | ja |
| `telegram` | Telegram-Alarme (Bot-Token) | @BotFather | ja |
| `discord` | Discord-Alarme (Webhook-URL) | Server-Einstellungen → Integrationen → Webhooks | ja |
| `ntfy` | ntfy (Access-Token, optional) | ntfy.sh bzw. eigener Server | ja |
| `smtp` | E-Mail-Alarme (SMTP-Passwort) | dein Mail-Anbieter (App-Passwort) | – |
| `portainer`, `proxmox`, `homeassistant` | Homelab-Anbindungen | in der jeweiligen Oberfläche | – |
| `backup-passphrase` | wird in „Backups & Fristen“ gesetzt | – | – |

## Tipps

- Lege Schlüssel mit **minimalen Rechten** an (z.B. Tailscale-Schlüssel nur zum Lesen, Proxmox-Token mit Rolle „PVEAuditor“).
- Nutze für SMTP ein **App-Passwort**, nicht dein Hauptpasswort.
- Der KI-Assistent bekommt Schlüssel nie zu sehen – er ruft die Werkzeuge über das Backend auf.
