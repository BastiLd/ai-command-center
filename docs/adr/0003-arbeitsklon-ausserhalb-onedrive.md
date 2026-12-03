# ADR 0003 – Arbeitsklon außerhalb von OneDrive

**Status:** angenommen · 2026-12-03

## Kontext

Während des Baus hat OneDrive mehrfach **ältere Dateistände aus der Cloud** (Entwürfe vom 1.12.) in den Projektordner zurückgespielt. Dabei wurden aktuelle Dateien überschrieben und Konfliktkopien (`…-<PC-Name>.…`) angelegt. Git hat den richtigen Stand gesichert, aber laufende Arbeit war gefährdet.

## Entscheidung

- Entwickelt wird in einem **Git-Klon außerhalb von OneDrive** (`C:\dev\ai-command-center`). Die maßgebliche Ablage ist **GitHub**.
- Der OneDrive-Ordner `IT-ZENTRALE\ai-command-center` bleibt ein Klon desselben Repos und wird per `git pull` auf Stand gebracht, sobald OneDrive ruhig ist.
- Die von OneDrive zurückgespielten Dateien wurden nicht gelöscht, sondern nach `IT-ZENTRALE\_onedrive-konflikt-2026-12-03\` verschoben.

## Folgen

- `start.bat` funktioniert in beiden Ordnern. Im OneDrive-Ordner gelten weiterhin die Junctions aus ADR 0002.
- Änderungen immer committen und pushen, bevor im anderen Ordner gearbeitet wird.
