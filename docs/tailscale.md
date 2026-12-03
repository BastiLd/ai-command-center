# Zugriff von unterwegs: Tailscale-HTTPS

Der Server lauscht nur auf `127.0.0.1`. Für den Zugriff vom Handy oder Laptop nutzt du **Tailscale**: Es stellt die App verschlüsselt (HTTPS) unter einer Adresse in deinem privaten Tailnet bereit – nichts wird ins offene Internet geöffnet.

## Einrichtung (PC oder Homeserver)

1. **Tailscale installieren** und anmelden (tailscale.com/download).
2. Im Tailscale-Admin unter *DNS* **MagicDNS** und **HTTPS Certificates** aktivieren.
3. Einen **neutralen Gerätenamen** wählen (kein Klarname) – Zertifikate stehen in öffentlichen Certificate-Transparency-Logs.
4. Die App freigeben:

   ```powershell
   tailscale serve --bg 8420
   ```

   Danach erreichst du sie unter `https://<gerätename>.<tailnet>.ts.net`.
5. Den Namen als erlaubten Host eintragen. Lege dazu im Datenordner (`%LOCALAPPDATA%\AI-Command-Center`) die Datei **`config.env`** an:

   ```
   ACC_ALLOWED_HOSTS=<gerätename>.<tailnet>.ts.net
   ```

   Danach `stop.bat` und `start.bat`. Beim Docker-Setup stattdessen die Umgebungsvariable `ACC_ALLOWED_HOSTS` in `docker-compose.yml` setzen.

## Passkey für die Tailscale-Adresse

Ein Passkey gilt nur für die Adresse, auf der er angelegt wurde. Öffne die App einmal über die Tailscale-Adresse, melde dich an (oder nutze beim allerersten Mal den Einrichtungs-Code) und lege dort in der App **Sicherheit** einen zusätzlichen Passkey an – z.B. in Bitwarden, dann funktioniert er auf allen deinen Geräten.

## Handy

Öffne die Tailscale-Adresse am Handy (Tailscale-App muss verbunden sein) und installiere die App:

- **iPhone:** Safari → Teilen → *Zum Home-Bildschirm*
- **Android:** Chrome → *App installieren*

## Hinweise

- Hintergrund-Prüfungen und Alarme laufen nur, solange der Server läuft. Für Alarme rund um die Uhr ist der Homeserver besser geeignet als der PC.
- Ohne eingerichteten Passkey ist die API über die Tailscale-Adresse gesperrt (nur `localhost` ist bis dahin offen).
