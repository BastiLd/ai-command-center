# Rechtliche Hinweise (Österreich)

> **Kein Rechtsrat.** Diese Hinweise sind eine allgemeine Orientierung für die private Nutzung und ersetzen keine Beratung. Gesetze und Nutzungsbedingungen ändern sich – im Zweifel nachfragen (z.B. bei einer Rechtsberatung oder der Datenschutzbehörde).

## Grundsatz: eigene Systeme

Die App ist für **deine eigenen** Konten, Geräte, IP-Adressen und Domains gedacht, fürs Lernen von OSINT-Methoden und für Hobbys. Viele Werkzeuge sind *Dual-Use*: Was bei eigenen Systemen eine Sicherheitsprüfung ist, kann bei fremden Systemen unzulässig sein.

## Netz-Scans und Zugriffe

- **Port-Checks, Ping, nmap** gegen fremde Systeme können gegen Provider-Regeln (Acceptable Use Policies) verstoßen. Die App beschränkt sich auf Erkennung (keine Exploits, kein Brute-Force) und warnt vor fremden Zielen.
- Strafrechtlich relevant werden können u.a. der **widerrechtliche Zugriff auf ein Computersystem (§ 118a StGB)**, das **missbräuchliche Abfangen von Daten (§ 119a StGB)** und der **Missbrauch von Computerprogrammen oder Zugangsdaten (§ 126c StGB)**. Reine Erkennung öffentlich sichtbarer Dienste ist in der Regel nicht davon erfasst – das Umgehen von Schutzmaßnahmen sehr wohl.

## Personenbezogene Recherche (DSGVO, DSG)

- Die DSGVO gilt nicht für Verarbeitung „durch natürliche Personen zur Ausübung ausschließlich persönlicher oder familiärer Tätigkeiten“ (Art. 2 Abs. 2 lit. c DSGVO). Diese **Ausnahme ist eng** – sobald Daten Dritter systematisch gesammelt, veröffentlicht oder weitergegeben werden, greift sie meist nicht mehr.
- Recherchen über einzelne Personen (Benutzernamen, E-Mail-Adressen, Fotos) können bis zur **beharrlichen Verfolgung (§ 107a StGB)** reichen. Die App stellt solche Werkzeuge bewusst nur als Links mit Hinweisen bereit; nutze sie nur für eigene Konten oder mit Einwilligung.
- **Umgekehrte Bildsuche:** keine Fotos anderer Personen hochladen.
- **Geo-IP** ist eine grobe Schätzung und kein Standort einer Person.

## Funk

Nachrichten, die nicht für dich bestimmt sind, darfst du nach dem **Fernmeldegeheimnis (TKG 2021)** weder aufzeichnen noch weitergeben oder auswerten. Broadcastify gibt es in der App deshalb nur als Link – ohne Mitschnitt und ohne KI-Auswertung. Polizei- und BOS-Funk ist in Österreich digital verschlüsselt und kein „offener“ Funk.

## Flugdaten

ADS-B-Daten von ADSB.lol stehen unter der **ODbL 1.0** (Namensnennung, Share-Alike für abgeleitete Datenbanken). Die App zeigt den Hinweis an.

## Nutzungsbedingungen der Dienste

| Dienst | Wichtig |
|---|---|
| VirusTotal (Public API) | nur nicht-kommerziell, 4 Anfragen/min, 500/Tag; **hochgeladene Dateien werden geteilt** – die App sendet nur Hashes |
| urlscan.io | Scans sind standardmäßig öffentlich – die App stellt „privat“ ein |
| Shodan InternetDB | nur nicht-kommerziell |
| WiGLE | nur nicht-kommerziell, keine Weitergabe der Daten |
| Have I Been Pwned | E-Mail-Suche kostenpflichtig; Passwort-Prüfung per k-Anonymität kostenlos |
| abuse.ch | Auth-Key nötig, kommerzielle Nutzung über Spamhaus |
| Einbetten fremder Seiten | Die meisten Dienste verbieten das (X-Frame-Options). Die App öffnet sie in neuen Tabs und umgeht diese Sperre nicht. |

Mehrere Konten zum Umgehen von Limits sind bei vielen Anbietern verboten.

## KI

- Daten, die du an Claude schickst, verarbeitet Anthropic als Anbieter (Datenfilter beachten). Ollama läuft lokal.
- Im Modus **„Alles erlauben“** führt die KI Aktionen ohne Rückfrage aus. Versteckte Anweisungen in Webseiten, WHOIS-Texten oder Scan-Ergebnissen könnten sie zu ungewollten Aktionen bringen.

## Speicherung

- Daten liegen lokal im Datenordner (`%LOCALAPPDATA%\AI-Command-Center`), nie im Repository.
- **Schul-/Firmen-OneDrive:** Ordner in einem Organisations-OneDrive gehören rechtlich dem Tenant – Admins können zugreifen, und mit dem Konto verschwindet der Ordner. Backups dorthin sind deshalb immer verschlüsselt; die eigentliche Ablage des Codes ist GitHub.
- Löschfristen sind einstellbar (Standard: Verlauf 90 Tage, Protokoll 1 Jahr).
