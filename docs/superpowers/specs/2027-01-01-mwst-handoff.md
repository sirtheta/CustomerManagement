# Handoff: MWST für MWST-pflichtige Betriebe

Stand: 1. Januar 2027. Status: **Design vom Auftraggeber freigegeben, kein Code geschrieben.** Umsetzungsplan: `docs/superpowers/plans/2027-01-01-mwst.md`.

Diese Fassung wurde am 1. Januar 2027 gegen den Code (`199bca9`, v1.13.0) und gegen amtliche Texte geprüft und korrigiert. Was geändert wurde, steht am Ende unter «Prüfprotokoll».

## Auftrag

Betriebe, die im MWST-Register eingetragen sind, sollen mit der App korrekte Rechnungen, Offerten und Gutschriften mit MWST ausstellen können und ihre Vorsteuer erfassen. Für alle anderen ändert sich nichts: gleiche Belege, gleiche Beträge, keine neuen Felder.

Heute ist die MWST bewusst ausgeklammert (`FEATURE_ANALYSE.md`, Punkt 9 und R1; Hinweis in `SettingsForm.tsx`). Dieser Entscheid wird mit der Umsetzung aufgehoben.

**So starten:** PR 1 im Umsetzungsplan. Die Arbeit betrifft die ganze App und gehört in mehrere PRs. Fachliche Rückfragen immer mit einem Zahlenbeispiel und einer Empfehlung stellen, ohne Buchhaltungswissen vorauszusetzen.

## Entscheide des Auftraggebers (1. Januar 2027)

| Thema | Entscheid |
|---|---|
| Methode | Nur effektive Methode. In den Einstellungen steht, dass der Saldosteuersatz nicht unterstützt ist |
| Leistungsdatum | Optionale Felder «Leistung von/bis»; leer gilt das Rechnungsdatum. Das Enddatum bestimmt den Satz |
| Ausgaben | Vorsteuer wird im ersten Ausbau mitgebaut |
| Erfassung der Vorsteuer | Bruttobetrag wie heute, Satz wählen; die App schlägt den MWST-Betrag vor, er lässt sich gemäss Beleg ändern |
| Positionen ohne MWST | Zwei Codes: steuerbefreit (z. B. Export) und ausgenommen (z. B. Wohnungsmiete) |
| Mahngebühren | **Inkl. MWST** (neuer Entscheid nach der Prüfung, MWST-Info 07, Ziff. 1.1): Der Kunde zahlt gleich viel, die Mahnung nennt den enthaltenen Satz. Der frühere Entscheid «ohne MWST» ist aufgehoben |
| Verzugszins | Ohne MWST (bestätigt, MWST-Info 07, Ziff. 1.2) |

## Nicht Teil des ersten Ausbaus

- MWST-Abrechnung und Übermittlung an die ESTV
- Saldosteuersatz
- Anteilige Vorsteuerkürzung bei gemischter Nutzung (der Betrag lässt sich von Hand senken)
- Preiseingabe inkl. MWST, Fremdwährungen, Bezugsteuer
- MWST auf bestehenden Belegen nachtragen

## Fachliche Regeln

| Regel | Folge für die App |
|---|---|
| Nur Eingetragene dürfen MWST ausweisen; wer es unberechtigt tut, schuldet sie grundsätzlich (Art. 27 MWSTG) | Schalter standardmässig aus. Ist er aus, steht nirgends «MWST» auf einem Beleg |
| Sätze 2027: 8.1 % normal, 2.6 % reduziert, 3.8 % Beherbergung | Sätze zentral mit Gültigkeit von/bis. Der Beherbergungssatz ist bis 31.12.2027 befristet (Art. 25 Abs. 4 MWSTG); danach ohne hinterlegten Satz klare Meldung statt falscher Rechnung |
| Massgebend ist das Datum der Leistung, nicht das Rechnungsdatum | Felder «Leistung von/bis»; das Enddatum bestimmt den Satz. Leistungen über einen Satzwechsel auf zwei Rechnungen aufteilen |
| Rechnung nennt Leistungserbringer mit MWST-Nummer, Empfänger, Datum oder Zeitraum der Leistung, Art der Leistung, Entgelt, Satz und Steuerbetrag (Art. 26 MWSTG) | MWST-Nummer, Leistungszeitraum und Aufstellung pro Satz im PDF |
| Vorsteuer ist abziehbar, soweit die Ausgabe der steuerbaren oder befreiten Tätigkeit dient; für ausgenommene Leistungen in der Regel nicht | Kein automatischer Abzug ohne Eingabe; Hinweis im Ausgabenformular |

### Was belegt ist

| Aussage | Beleg | Stand |
|---|---|---|
| 8.1 / 2.6 / 3.8 % | [ESTV, Steuersätze](https://www.estv.admin.ch/de/mwst-steuersaetze-schweiz) (aktualisiert am 29.12.2026); Art. 25 MWSTG | belegt, seit 1.1.2024 |
| 7.7 / 2.5 / 3.7 % bis 31.12.2023 | ältere ESTV-Seite (Sätze seit 1.1.2018), nur als Suchtreffer gesehen | belegt für den Zeitraum ab 2018 |
| Beherbergungssatz befristet bis 31.12.2027 | Art. 25 Abs. 4 MWSTG; [ESTV, 15.4.2026](https://www.estv.admin.ch/de/newnsb/YeHeAeRjBLyDNc7n_u0ZD) | belegt. Verlängerung im Parlament hängig: Ständerat bis 2035, Nationalrat am 28.9.2026 nur bis 2031 ([parlament.ch](https://www.parlament.ch/de/services/news/Seiten/2026/20260928165216338194158159026_bsd110.aspx)); ein späterer Entscheid wurde nicht gefunden |
| Erhöhung am 29.11.2026 abgelehnt | Medien und Kantone, z. B. [swissinfo](https://www.swissinfo.ch/ger/abstimmungen/resultate-der-abstimmung-vom-29-november-2026-in-der-schweiz/92358185) | Sekundärquelle; die ESTV-Seite nennt danach unverändert 8.1 / 2.6 / 3.8 % |
| Angaben auf der Rechnung | Art. 26 Abs. 2 MWSTG; MWST-Info 16, Ziff. 2.2 | belegt. Das Leistungsdatum ist nur nötig, wenn es vom Rechnungsdatum abweicht |
| Mehrere Sätze: pro Position oder gruppiert, mit Aufstellung | MWST-Info 16, Ziff. 2.4.2 | belegt (Empfehlung der ESTV) |
| Schreibweise «CHE-123.456.789 MWST» | Beispiele in MWST-Info 16 | belegt |
| Wer nicht eingetragen ist, darf nicht auf die Steuer hinweisen; zu viel ausgewiesene Steuer ist geschuldet | Art. 27 Abs. 1 und 2 MWSTG | belegt |
| Leistung über einen Satzwechsel: jeder Teil zu seinem Satz | Art. 115 i. V. m. Art. 112 Abs. 2 und 3 MWSTG | belegt; deshalb zwei Rechnungen |
| Keine Vorsteuer für ausgenommene Leistungen, Korrektur bei gemischter Nutzung | Art. 29 Abs. 1 und Art. 30 MWSTG | belegt |
| Einfuhrsteuer ist abziehbar | Art. 28 Abs. 1 Bst. c MWSTG | belegt |
| Verzugszins (Art. 104 OR) ohne MWST | MWST-Info 07, Ziff. 1.2; Art. 18 Abs. 2 Bst. i MWSTG | belegt |
| **Mahngebühren gehören zum Entgelt** | MWST-Info 07, Ziff. 1.1 | belegt; der Entscheid wurde angepasst |
| Standard ist die Abrechnung nach Rechnungsstellung, nach Zahlungseingang nur auf Antrag | Art. 39 und 40 MWSTG | belegt, siehe «Zwei Abrechnungsarten» |

Gelesen wurden: MWSTG mit Stand 1.1.2025 als Informationsfassung der ESTV ([PDF](https://www.estv.admin.ch/dam/de/sd-web/sc4WgPZIIElS/21019-mwstg-mit-aenderungen-de.pdf), nicht die amtliche Fassung; fedlex.admin.ch liess sich nicht automatisch lesen), [MWST-Info 07](https://www.swissvat.ch/fileadmin/user_upload/MI_07_17.09.2025.pdf) (17.9.2025) und [MWST-Info 16](https://www.swissvat.ch/fileadmin/user_upload/MI16_06.02.2025.pdf) (6.2.2025), beides ESTV-Publikationen als Kopie bei swissvat.ch. Spätere Änderungen sind nicht ausgeschlossen.

## Vorgeschlagenes Design

### Grundsatz

`totalAmount` auf Rechnung und Offerte **bleibt der zu zahlende Bruttobetrag**. Damit stimmen QR-Schein, Zahlungen, Bankabgleich, Mahnungen, offene Posten und `{totalAmount}` in Mails ohne Anpassung. Positionen (`Item.totalAmount`, `unitPrice`) sind netto.

### Datenmodell

| Modell | Neu |
|---|---|
| `ApplicationSettings` | `vatEnabled Boolean @default(false)` |
| `CompanyInformation` | `vatNumber String?`, normalisiert als `CHE-123.456.789`, gedruckt mit Zusatz «MWST» |
| `Service`, `TemplateItem` | `vatCode` (Normal, Reduced, Lodging, ZeroRated = steuerbefreit, Exempt = ausgenommen), Standard Normal |
| `Item` | `vatCode` und `vatPercent` (fest gespeichert); beide `null` auf Belegen ohne MWST |
| `Invoice`, `Quote` | `vatNumber String?`; `null` = Beleg ohne MWST. Dazu `serviceFrom` und `serviceTo` (`DateTime?`, UTC-Mitternacht wie alle Kalendertage) |
| `Expense` | `vatCode?`, `vatPercent?`, `vatAmount Decimal?`. `amount` bleibt brutto. `vatAmount` `null` = nicht erfasst, 0 = bewusst keine Vorsteuer |
| `DocumentVatLine` (neu) | `invoiceId?`, `quoteId?`, `vatCode`, `vatPercent`, `netAmount`, `vatAmount`; `onDelete: Cascade`; je Beleg höchstens eine Zeile pro Code (`@@unique`) |

`vatNumber` und `DocumentVatLine` halten fest, was auf dem Beleg steht. Spätere Änderungen an Einstellungen oder Sätzen verändern alte Belege nicht. Anzeige, PDF und Auswertungen lesen diese Werte und rechnen nie neu.

Für ZeroRated und Exempt ist der Satz 0 %; beide erscheinen als eigene `DocumentVatLine`, damit eine spätere MWST-Abrechnung sie trennen kann.

Katalog und Vorlagen speichern nur den Code. Der Prozentsatz wird beim Erstellen oder Speichern eines Entwurfs serverseitig bestimmt, **nie vom Client übernommen**.

### Berechnung (neu `lib/vat.ts`, reine Funktionen)

1. Positionen netto wie bisher (`calculateItemTotal`).
2. Nach **Code** gruppieren (nicht nach Satz: steuerbefreit und ausgenommen haben beide 0 % und müssen getrennt bleiben) und den Belegrabatt auf die Gruppen verteilen. Die Summe muss exakt dem rabattierten Nettobetrag entsprechen; der Rest geht an die grösste Gruppe (Muster: `allocatePayment`).
3. MWST pro Gruppe rechnen und auf Rappen runden (ganzzahlig in Rappen, damit keine Fliesskommafehler entstehen).
4. Brutto = Netto + MWST. Erst dieses Total wird bei `roundTotalTo5Rappen` auf 5 Rappen gerundet.

Gutschriften rechnen mit positiven Beträgen und werden danach gespiegelt, wie heute.

| Testfall | Netto | MWST | Brutto | Auf 5 Rappen |
|---|---|---|---|---|
| 4610 × 0.25 + 12 × 15.00, 8.1 % | 1'332.50 | 107.93 | 1'440.43 | 1'440.45 (Rundung +0.02) |
| 100.00 zu 8.1 % und 50.00 zu 2.6 %, 10 % Rabatt | 90.00 / 45.00 | 7.29 / 1.17 | 143.46 | 143.45 (Rundung −0.01) |

### Vorsteuer

- Vorschlag = Brutto × Satz / (100 + Satz), auf Rappen gerundet. Beispiel: 540.50 zu 8.1 % ergibt 40.50, netto 500.00.
- Der Satz richtet sich nach dem Ausgabendatum. Ein von Hand geänderter Betrag bleibt stehen, bis Betrag oder Satz geändert wird.
- Serverseitig geprüft: nicht negativ und höchstens der Ausgabenbetrag. Liegt der Betrag über dem Steueranteil zum Normalsatz, zeigt das Formular nur einen Hinweis. Eine harte Grenze dort würde Zoll- und Kurierrechnungen sperren: Ein Beleg über 65.00 kann 50.00 abziehbare Einfuhrsteuer enthalten.
- Die Felder erscheinen nur bei eingeschalteter MWST. Ist sie aus, bleiben gespeicherte Werte unverändert.
- Ausgaben aus dem Bankimport (`app/(app)/invoices/import/actions.ts`) erhalten **keine** geratene Vorsteuer. Die Ausgabenliste kennzeichnet «Vorsteuer nicht erfasst».
- Auswertungen ziehen netto ab (`amount − vatAmount`); ohne erfasste Vorsteuer den vollen Betrag.

### Einstellungen

- Feld «MWST-Nummer» bei den Firmendaten, geprüft mit `normalizeUid` und `isValidUid` (`lib/customer-uid.ts`).
- Hinweis neben dem Schalter: nur effektive Methode, kein Saldosteuersatz.
- Schalter «MWST-pflichtig» als `ImmediateCheckbox` über `setSetting` und `IMMEDIATE_SETTINGS`, mit Audit-Eintrag.
- Einschalten nur mit gespeicherter, gültiger Nummer; solange der Schalter an ist, lässt sie sich nicht leeren. Muster: `holderNameOnQrBlocker`, serverseitig in `setSetting` und `saveSettings`.
- Absenderprofile überschreiben die MWST-Nummer nie (gleich wie Adresse und IBAN).

### Mahngebühren

Die ESTV zählt Mahngebühren zum Entgelt. Entscheid: Der Kunde zahlt gleich viel wie heute, auf der Mahnung steht neu «Mahngebühr (inkl. 8.1 % MWST) CHF 20.00»; darin stecken 1.50 MWST. Schliesst das Entgelt die Steuer ein, genügt die Angabe des Satzes (Art. 26 Abs. 2 Bst. f). Satz: der Satz der Rechnung; bei mehreren Sätzen der Normalsatz (MWST-Info 16, Ziff. 2.4.3, Nebenkosten); bei nur befreiten oder ausgenommenen Positionen kein Hinweis. Dass die Gebühr dem Satz der Leistung folgt, ist nur mit einer Sekundärquelle belegt. Verzugszins bleibt ohne MWST.

Grenze: Die App bucht Mahngebühren nicht. Ihre MWST erscheint deshalb in keiner Auswertung; das Handbuch weist darauf hin.

### Zwei Abrechnungsarten

Die App zählt Einnahmen bei Zahlungseingang. Die MWST ist normalerweise aber schon mit der Rechnung geschuldet (Art. 39 und 40). Die MWST-Spalten in Journal und Jahresübersicht heissen deshalb «nach Zahlungseingang»; wer nach Rechnungsstellung abrechnet, nimmt den Rechnungsexport mit Netto und MWST pro Rechnung. Eine MWST-Abrechnung ist beides nicht.

### PDF

Nur wenn der Beleg `vatNumber` hat: MWST-Nummer im Absender, Leistungszeitraum (falls erfasst), Satz pro Position und dieser Totalblock: Zwischensumme, Rabatt, Total exkl. MWST, MWST pro Satz mit Nettobasis, Rundung, **Gesamtbetrag inkl. MWST**. Ohne `vatNumber` bleibt das PDF unverändert.

## Betroffene Stellen

### Positionen werden an mehreren Orten Feld für Feld kopiert

Ein vergessenes Feld fällt beim Kompilieren nicht auf, wenn es optional ist oder einen Standardwert hat.

- `lib/document-actions.ts`: `createItems`, `createDocumentWithItems` und `updateDocumentWithItems` (löscht Positionen und legt sie neu an; dasselbe für die MWST-Zeilen)
- `lib/credit-notes.ts`: `createCreditNoteDraft` (Sätze und MWST-Zeilen des Originals übernehmen, gespiegelt) sowie `negateDocumentInput`; Gegenstück ist `serializeInvoiceForForm` in `lib/invoice-form.ts`
- `app/(app)/quotes/actions.ts`: `convertQuoteToInvoice`
- `lib/subscriptions.ts`: `checkSubscriptions`
- `lib/work-billing.ts` (`buildBillingLines`, `billingTotal`, `toItemData`) und `lib/work-invoicing.ts`
- `app/(app)/invoices/templates/actions.ts`: Speichern als Vorlage und Bearbeiten
- `lib/service-catalog.ts`: `saveItemsToCatalog`; `app/(app)/services/actions.ts` und `ServiceForm.tsx`
- Leistungszeitraum: Gutschrift und Offerte → Rechnung übernehmen ihn; Abos setzen die verrechnete Periode, die Zeiterfassung den ersten und letzten Einsatztag
- `prisma/seed.ts`, `scripts/seed-manual-demo.ts` und `scripts/marketing-prepare.ts` (Testdaten)
- `lib/invoice-form.ts`, `InvoiceForm.tsx` (`toItemData` **und** `handleTemplateLoad`), `QuoteForm.tsx`, `components/items-editor.tsx` (`emptyItem`, `fromService`, Totalvorschau) samt Schema, `components/items-view.tsx`
- Seiten, die Positionen von Hand umformen: `quotes/[id]/edit/page.tsx`, `quotes/[id]/page.tsx`, `invoices/[id]/page.tsx`, `invoices/pending/page.tsx`, `invoices/templates/page.tsx`, `invoices/templates/[id]/page.tsx`, `TemplateEditForm.tsx`, `time/open/[customerId]/page.tsx` und `BillForm.tsx` (Vorschau des Totals)

### MWST-Zeilen laden

Jeder Loader, der eine Rechnung oder Offerte ans PDF gibt, muss `vatLines` einschliessen: `app/api/invoices/[id]/pdf`, `app/api/quotes/[id]/pdf`, `app/api/reminders/[id]/pdf`, `lib/document-actions.ts` (Rechnung und Offerte), `lib/pending-email-send.ts`, `invoices/reminders/actions.ts`. `senderProfile` ist im Typ optional und wird deshalb bei Vergessen still ignoriert; `vatLines` wird in `InvoiceWithDetails`/`QuoteWithDetails` **Pflichtfeld**, damit der Compiler es meldet.

### Beträge und Auswertungen

| Stelle | Änderung |
|---|---|
| `lib/form-parsers.ts`, `lib/calculations.ts`, `lib/total-options.ts` | Total inkl. MWST, MWST-Zeilen mitliefern |
| `accounting/lib/income-statement-queries.ts`, `lib/journal.ts`, `lib/year-package.ts`, `app/api/export/accounting` | Umsatz und Ausgaben netto, MWST und Vorsteuer separat |
| `analytics/lib/analytics-queries.ts`, `analytics/components/drilldown-drawer.tsx`, `dashboard/page.tsx` | Umsatz und Ausgaben netto, auch Topkunden, Monatswerte, Durchschnittsrechnung und Drilldowns. Die `payment.aggregate`-Summen (Jahresumsatz, Dashboard) gehen netto nicht mehr und müssen die Zahlungen laden |
| `accounting/actions.ts` (`parseExpenseForm`, `ECHO_FIELDS`), `ExpenseForm.tsx` | Satz und Vorsteuer erfassen |
| `app/api/export/invoices`, `app/api/export/quotes` | Spalten Netto und MWST; bestehende Spalten nicht umdeuten |
| `app/api/settings/pdf-preview/route.ts` | Muster mit MWST, wenn eingeschaltet |
| `lib/receivables.ts`, `lib/payments.ts`, `lib/import/`, `lib/reminders.ts`, `lib/search.ts`, `lib/mail-templates.ts`, `lib/customer-history.ts`, Budget-API, Listen, QR-Schein | Bleiben brutto; nur mit Tests absichern |

Einnahmen werden nach `Payment.date` gebucht, Teilzahlungen sind möglich. Es braucht deshalb eine gemeinsame Funktion, die eine Zahlung in Netto und MWST aufteilt. Über alle Zahlungen einer Rechnung muss die Summe auf den Rappen stimmen.

- **Kumuliert rechnen:** Nach jeder Zahlung gilt «MWST bisher = bezahlt bisher × MWST / Total», gerundet; der Anteil der Zahlung ist die Differenz zur vorherigen. So geht die Summe ohne Restposten auf.
- **Gutschriften abziehen:** Basis ist der Beleg abzüglich der bis zum Zahlungstag versendeten Gutschriften, sonst wird es bei gemischten Sätzen falsch. Beispiel: 100.00 zu 8.1 % und 100.00 zu 2.6 % (Total 210.70), die erste Position wird gutgeschrieben (108.10), der Kunde zahlt 102.60. Darin stecken 2.60 MWST; im Verhältnis der ursprünglichen Rechnung wären es falsche 5.21.
- **5-Rappen-Rundung** zählt zum Netto (Netto = Zahlung − MWST). Überzahlungen enthalten keine MWST.

## Fallstricke

1. **`splitTotals`** leitet die Rundung aus der Differenz zwischen Positionen und `totalAmount` ab. Ohne Anpassung stünde die ganze MWST als «Rundung» im PDF.
2. **`alignCreditToOriginal`** vergleicht das gespeicherte Total mit dem Total der Positionen. Mit MWST gälte jedes Original als gerundet. Der Vergleich muss brutto erfolgen; eine Angleichung gehört in die Rundung, nicht in die MWST. **Zusätzlich** braucht es die Angleichung bei MWST-Belegen auch ohne 5-Rappen-Rundung: Die MWST wird pro Beleg gerundet, Teilgutschriften gehen deshalb nicht mehr von selbst auf. Beispiel: 3 × 10.05 zu 8.1 % ergibt 32.59, drei Gutschriften zu je 10.86 ergeben 32.58; die Rechnung bliebe mit 0.01 für immer offen (im umgekehrten Fall würde die letzte Gutschrift abgelehnt).
3. **`allocatePayment`** gewichtet nach Nettopositionen. Bei gemischten Sätzen muss zuerst die MWST weg, dann wird der Nettoanteil verteilt.
4. **Entwürfe beim Umschalten:** Ein vor dem Einschalten erstellter Entwurf hat keine MWST. Vor der Nummernvergabe prüfen und mit klarer Meldung zum erneuten Speichern auffordern. Gilt auch für `sendPendingInvoice`, den automatischen Aboversand und Satzwechsel. Nummern werden an **sechs** Stellen vergeben, alle brauchen die Prüfung: `sendDocument` (Offerte und Rechnung), `sendPendingInvoice`, `updateInvoiceStatus` (von Hand «Versendet» oder «Bezahlt»), `updateQuoteStatus` und `convertLocked` in `quotes/actions.ts`.
5. **Gutschriften** folgen immer dem Original, nie den aktuellen Einstellungen.
6. **Offerte zu Rechnung:** Passt der MWST-Stand der Offerte nicht mehr zu den Einstellungen, neu rechnen und deutlich anzeigen, statt still zu kopieren.
7. **Archivierte PDFs** werden nie neu erzeugt.
8. **Migration:** nur neue Spalten und eine neue Tabelle, `User` nicht anfassen (siehe CLAUDE.md zur Sortierung). `scripts/startup.js` wendet sie in Docker an. Von Hand als `ALTER TABLE … ADD COLUMN` schreiben (Muster: `20261206100000_invoice_paid_on_issue`): Prisma baut bei Pflichtspalten mit Standardwert sonst ganze Tabellen neu (so geschehen in `20261011165017_add_work_entries`). `migrations-match-schema.test.ts` prüft das Ergebnis.
9. **Kalendertag für den Satz:** `Invoice.date` ist nicht überall UTC-Mitternacht. `convertLocked` und `createCreditNoteDraft` speichern die aktuelle Uhrzeit, `checkSubscriptions` die lokale Mitternacht; am 1. Januar ist das in UTC noch der 31. Dezember. Den Tag deshalb immer mit `swissDateString(date)` bestimmen, nie mit `toISOString()`.
10. **Gutschrift und Codes:** Das Formular darf auf einer Gutschrift keinen anderen Satz einführen. Der Server nimmt den Satz aus den MWST-Zeilen des Originals; ein Code, der dort fehlt, wird abgelehnt.
11. **Platz im PDF:** `document-pdf.ts` reserviert nach der Tabelle rund 60 pt für den Totalblock. Mit MWST ist er höher und liefe über den Seitenrand; die Reserve muss aus der Zeilenzahl berechnet werden. Die Spalte für den Satz geht zulasten der Beschreibung.

## Noch fachlich zu bestätigen (Treuhänder oder ESTV)

1. Mahngebühren: MWST-Anteil wie unter «Mahngebühren» beschrieben (Satz folgt der Rechnung).
2. Welcher Hinweis auf dem Beleg bei steuerbefreiten und ausgenommenen Positionen nötig ist. In MWST-Info 16 steht dazu keine Vorgabe; ein Beispiel dort führt eine solche Position mit 0,0 % auf. Vorschlag: «steuerbefreit» und «von der MWST ausgenommen», ohne Steuerbetrag.
3. Wie ein Betrieb mit ausgenommenen Leistungen die Vorsteuer aufteilt (der Grundsatz ist mit Art. 29 und 30 belegt).
4. Ob der Beherbergungssatz ab 2028 weiter gilt (vor dem 1. Januar 2028 prüfen).
5. Das Beispiel-PDF vor dem Freischalten.

## Aufteilung in PRs

1. **Grundlage:** `lib/vat.ts` mit Tests, Schema, Migration. Nichts sichtbar.
2. **Belege:** Rechnungen, Offerten, Gutschriften, Katalog, Vorlagen, Abos, Zeiterfassung, PDF.
3. **Vorsteuer:** Ausgabenformular, Ausgabenliste, Bankimport.
4. **Auswertungen und Exporte:** Umsatz und Ausgaben netto, MWST und Vorsteuer getrennt.
5. **Freischalten:** Schalter und MWST-Nummer in den Einstellungen, Handbuch, Hinweis in `SettingsForm.tsx`, `FEATURE_ANALYSE.md`, CLAUDE.md.

Alle PRs gehen zuerst auf `develop` und werden dort auf der Testinstanz geprüft; `main` erhält alles gemeinsam. **Kein Release darf Rechnungen mit MWST, aber falsche Auswertungen erlauben.** Auf `develop` kommt der Schalter deshalb schon nach PR 2, damit man testen kann.

## Fertig, wenn

- Mit ausgeschaltetem Schalter laufen alle bestehenden Tests ohne geänderte Erwartungen.
- Beide Testfälle oben stimmen in Formular, Datenbank, PDF und QR-Betrag überein.
- Eine volle Gutschrift gleicht die Rechnung auf den Rappen aus, auch wenn die 5-Rappen-Rundung dazwischen umgestellt wurde.
- Teilzahlungen ergeben zusammen exakt die MWST der Rechnung; der Rest ist Netto samt Rundung.
- Drei Teilgutschriften zu je 10.05 netto gleichen eine Rechnung über 30.15 netto (8.1 %) vollständig aus.
- Verkauf 1'000.00 + 81.00 MWST und Ausgabe 540.50 mit 40.50 Vorsteuer ergeben im Ergebnis 500.00.
- Liegt das Leistungsende vor einem Satzwechsel und das Rechnungsdatum danach, gilt der alte Satz.
- Ein Satzwechsel oder das Ausschalten verändert keinen versendeten Beleg.
- Jeder Weg zu einer Rechnung ist getestet: Formular, Offerte, Abo, Vorlage, Zeiterfassung, Gutschrift.
- `npm test`, `npm run test:integration`, `npm run lint`, `npx tsc --noEmit` und `npm run build` sind grün.
- Ein Beispiel-PDF wurde angeschaut und fachlich bestätigt.

## Prüfprotokoll (1. Januar 2027)

**Stimmt:** alle genannten Dateien und Funktionen gibt es; `splitTotals`, `alignCreditToOriginal` und `allocatePayment` verhalten sich wie beschrieben; beide Zahlenbeispiele und das Vorsteuerbeispiel sind nachgerechnet.

**Korrigiert:** Gruppierung nach Code statt Satz; Obergrenze der Vorsteuer; Aufteilung von Zahlungen (Gutschriften, Rundung); Mahngebühren; Befristung des Beherbergungssatzes.

**Ergänzt:** sechs Stellen der Nummernvergabe, Loader für `vatLines`, von Hand umgeformte Positionen auf den Seiten, Rappendifferenz bei Teilgutschriften, Kalendertag, Platz im PDF, handgeschriebene Migration, Abrechnungsarten.
