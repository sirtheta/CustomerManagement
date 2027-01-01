import type { PrismaClient } from "@prisma/client";
import defaultPrisma from "@/lib/prisma";
import { isValidDateString } from "@/lib/date";
import { vatDateOf, vatRatesOn, type VatCode, type VatRates } from "@/lib/vat";

/** VAT number while the company charges VAT; null = switched off. */
export type VatContext = { vatNumber: string } | null;

type VatSettings = { vatEnabled: boolean; companyInfo?: { vatNumber: string | null } | null };

export function vatContextOf(settings: VatSettings | null | undefined): VatContext {
  const vatNumber = settings?.companyInfo?.vatNumber;
  return settings?.vatEnabled && vatNumber ? { vatNumber } : null;
}

export async function loadVatContext(
  db: Pick<PrismaClient, "applicationSettings"> = defaultPrisma
): Promise<VatContext> {
  return vatContextOf(
    await db.applicationSettings.findFirst({
      select: { vatEnabled: true, companyInfo: { select: { vatNumber: true } } },
    })
  );
}

export type ServicePeriod = { serviceFrom: Date | null; serviceTo: Date | null };

const NO_PERIOD: ServicePeriod = { serviceFrom: null, serviceTo: null };

/** "Leistung von/bis" of the form. Only a start = that single day. */
export function parseServicePeriod(formData: FormData): ServicePeriod | { error: string } {
  const read = (key: string) => String(formData.get(key) ?? "").trim();
  const from = read("serviceFrom");
  const to = read("serviceTo") || from;
  if ([from, to].some((day) => day !== "" && !isValidDateString(day))) {
    return { error: "Bitte für «Leistung von/bis» gültige Daten eingeben." };
  }
  if (from && to < from) return { error: "«Leistung bis» darf nicht vor «Leistung von» liegen." };
  const toDate = (day: string) => (day ? new Date(`${day}T00:00:00.000Z`) : null);
  return { serviceFrom: toDate(from), serviceTo: toDate(to) };
}

export type FormVat = ServicePeriod & { vat?: { vatNumber: string; rates: VatRates } };

/** VAT and service period for an invoice or quote saved from its form; both empty while VAT is off. */
export async function resolveFormVat(formData: FormData, date: Date): Promise<FormVat | { error: string }> {
  const context = await loadVatContext();
  if (!context) return NO_PERIOD;
  const period = parseServicePeriod(formData);
  if ("error" in period) return period;
  const rates = vatRatesOn(vatDateOf({ date, serviceTo: period.serviceTo }));
  return { ...period, vat: { vatNumber: context.vatNumber, rates } };
}

type VatState = {
  date: Date;
  serviceTo: Date | null;
  vatNumber: string | null;
  vatLines: { vatCode: VatCode; vatPercent: { toNumber(): number } }[];
};

/** True when saving the document today would give the same VAT number and rates. */
export function isVatCurrent(doc: VatState, context: VatContext): boolean {
  if (!doc.vatNumber || !context) return !doc.vatNumber && !context;
  if (doc.vatNumber !== context.vatNumber) return false;
  const rates = vatRatesOn(vatDateOf(doc));
  return doc.vatLines.every((line) => rates[line.vatCode] === line.vatPercent.toNumber());
}

/**
 * Reason why a draft must not get its number yet, or null. Checked before every
 * `assignDocumentNumber`: a draft from before switching VAT on or off, or before a rate change,
 * would go out with wrong tax. Numbered documents are final and credit notes follow their original.
 */
export function vatDraftBlocker(
  doc: VatState & { documentNumber: string | null; creditNoteForId?: number | null },
  context: VatContext
): string | null {
  if (doc.documentNumber || doc.creditNoteForId != null || isVatCurrent(doc, context)) return null;
  return "Die MWST-Angaben dieses Entwurfs sind nicht mehr aktuell. Bitte den Entwurf öffnen, prüfen und erneut speichern.";
}
