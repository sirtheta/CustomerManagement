# Nemicomp Quote & Invoice

[![CI/CD](https://github.com/sirtheta/CustomerManagement/actions/workflows/release.yml/badge.svg)](https://github.com/sirtheta/CustomerManagement/actions/workflows/release.yml)

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)

Eine selbst gehostete **Kundenverwaltung für Schweizer Kleinunternehmen**. Verwalte
Kunden, schreibe Offerten und Rechnungen mit korrektem **Schweizer QR-Zahlteil**,
versende sie per E-Mail und behalte offene Zahlungen, Mahnungen und deinen Umsatz im Blick
— alles in einer einzigen, datenschutzfreundlichen Web-Anwendung auf deinem eigenen Server.

> Die Benutzeroberfläche ist vollständig **auf Deutsch**.

---

## Funktionen

- 👥 **Kundenverwaltung** mit Firmen-/Kontaktdaten, Kundennummer, UID, abweichender Rechnungsadresse und -E-Mail, eigener Zahlungsfrist und Datei-Uploads pro Kunde; Kunden mit Rechnungen werden archiviert statt gelöscht
- 📄 **Offerten & Rechnungen** mit klarem Status-Workflow (Entwurf → Versendet → Bezahlt …)
- 🇨🇭 **Schweizer QR-Rechnung** als fertiges PDF inkl. IBAN und Firmenlogo, optional mit Rundung auf 5 Rappen; bei Ausstellung schon (bar) bezahlte Rechnungen ohne Zahlteil, mit Vermerk «dankend erhalten»
- 🧮 **MWST** (optional, effektive Methode): Sätze pro Position und nach Leistungsdatum, Aufstellung auf dem PDF, Vorsteuer auf Ausgaben, Auswertungen und Exporte ohne MWST
- ↩️ **Gutschriften** zu versendeten Rechnungen, die den offenen Betrag reduzieren
- 💳 **Zahlungen & Teilzahlungen** pro Rechnung, mit Liste der offenen Posten (inkl. Altersstruktur und CSV)
- 🏦 **Bankimport (CAMT.053)**: Kontoauszug hochladen, Zahlungen den Rechnungen zuordnen und Belastungen als Ausgaben übernehmen
- 🔁 **Abos (wiederkehrende Rechnungen, monatlich, quartalsweise, jährlich)** werden automatisch erstellt und auf Wunsch direkt versendet
- ⏰ **Zahlungserinnerungen / Mahnwesen** in vier Stufen mit eigenem Mahnbeleg (optional mit Mahngebühr und Verzugszins)
- ✉️ **E-Mail-Versand** von Rechnungen, Offerten und Mahnungen direkt aus der App (eigener SMTP-Server)
- 🗄️ **PDF-Archiv**: jede versendete Rechnung und Mahnung wird unverändert mit Prüfsumme abgelegt
- ✅ **Aufgaben & Kundenverlauf**: Wiedervorlagen pro Kunde (z. B. automatisch «Offerte nachfassen») und eine Chronik aller Dokumente, Zahlungen und Notizen
- 🔔 **Benachrichtigungen** über überfällige Posten, fällige Aufgaben und Rechnungsentwürfe, die auf Freigabe warten, per E-Mail oder Telegram
- 💰 **Buchhaltung & GuV** mit Ausgaben-Erfassung und visualisierter Gewinn-/Verlust-Rechnung (Einnahmen − Ausgaben pro Monat)
- 📊 **Auswertungen** zu Umsatz, Rechnungsstatus, Kategorien und Top-Kunden
- 🗂️ **Vorlagen & Dienstleistungen** für schnelles Erstellen wiederkehrender Positionen
- 🔍 **Volltextsuche** über Kunden, Rechnungen und Offerten
- 👤 **Benutzer & Rollen** (Admin, Editor, Viewer) mit optionaler **2-Faktor-Authentifizierung** und Passwort-zurücksetzen per E-Mail
- 📝 **Audit-Log** protokolliert alle wichtigen Änderungen (fälschungserkennend verkettet)
- 🧩 **Module**: Offerten, Abos, Mahnwesen, Bankimport, Buchhaltung, Auswertungen und Aufgaben lassen sich einzeln ausblenden
- 💾 **Nächtliche Datenbank-Backups** und Log-Dateien, als Admin direkt in der App herunterladbar
- 📤 **CSV-Export** von Kunden, Rechnungen und Offerten sowie ein **Jahrespaket (ZIP)** für die Steuererklärung (Journal, Jahresübersicht, offene Posten, archivierte Rechnungs-PDFs)
- 📖 **Benutzerhandbuch** direkt in der App, erreichbar über das Benutzermenü

---

## Schnellstart (Docker)

Du brauchst nur [Docker](https://docs.docker.com/get-docker/) mit Compose. Ein fertiges
Image wird automatisch bereitgestellt — kein eigener Build nötig.

```bash
# 1. compose-Datei und Beispiel-Konfiguration holen
mkdir customer-management && cd customer-management
curl -O https://raw.githubusercontent.com/sirtheta/CustomerManagement/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/sirtheta/CustomerManagement/main/.env.example

# 2. .env anpassen — mindestens AUTH_SECRET und AUTH_URL setzen
#    Secret erzeugen:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# 3. Starten
docker compose up -d
```

Die App läuft anschliessend unter `http://localhost:3000` (bzw. deiner `AUTH_URL`).
Beim ersten Start wird automatisch ein Admin-Konto angelegt; ist kein Passwort gesetzt,
wird ein einmaliges Passwort ins Log geschrieben — nach dem ersten Login sofort ändern.

Deine Daten liegen persistent im Ordner `./data`: die SQLite-Datenbank, hochgeladene
Dokumente, das PDF-Archiv (`archive/`), die nächtlichen Backups (`backups/`) und die Logs
(`logs/`). Sichere diesen Ordner, am besten auch ausserhalb des Servers. Hinweise zu
Update und Wiederherstellung stehen in [DEPLOYMENT.md](DEPLOYMENT.md).

---

## Konfiguration

Die wichtigsten Umgebungsvariablen in der `.env`:

| Variable | Beschreibung |
| --- | --- |
| `AUTH_SECRET` | Zufälliger Schlüssel zum Signieren der Sessions (min. 32 Zeichen) |
| `AUTH_URL` | Öffentliche URL der Anwendung (z. B. `https://kunden.meine-firma.ch`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Zugangsdaten des ersten Admin-Kontos (optional) |
| `NOTIFY_CRON_SCHEDULE` | Zeitplan für Benachrichtigungen (Standard: täglich 08:00) |
| `TRUST_PROXY_HEADERS` | Anzahl Reverse-Proxies vor der App (z. B. `1`), damit Rate-Limiting (Login, Passwort-Reset) und Login-Logs die echte Client-IP verwenden. Hinter Nginx Proxy Manager: `1` |
| `BUDGET_INTEGRATION_API_KEY` | Shared Secret für die Anbindung der Budget-App (ohne Wert deaktiviert) |

Alle weiteren Optionen (Session-Dauer, Backup- und Log-Aufbewahrung, PDF-Archiv-Pfad usw.)
sind in der [`.env.example`](.env.example) dokumentiert.

Firmendaten, Logo, SMTP-Zugang, Nummern-Präfixe und Benachrichtigungen werden bequem
in der App unter **Einstellungen** verwaltet — nicht über Umgebungsvariablen.

---

## Technologie

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Prisma + SQLite · NextAuth.
Das fertige Image wird nur für `arm64` gebaut (z. B. Raspberry Pi 5); für `amd64` das
Image aus dem Repository selbst bauen (`docker build -t customer-management .`) und in der
`docker-compose.yml` als `image:` eintragen.

Entwickler:innen finden die Anleitung zum lokalen Aufsetzen, zur Architektur und zum
Datenmodell in [CLAUDE.md](CLAUDE.md).

---

## Lizenz

Diese Software steht unter der [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0).
Das bedeutet: Du darfst den Code frei nutzen, verändern und weitergeben. Wer jedoch eine
(auch modifizierte) Version über ein Netzwerk als Dienst anbietet, muss den Quellcode
dieser Version ebenfalls unter der AGPL-3.0 offenlegen.
