import type { PrismaClient } from "@prisma/client";
import { isValidUid, normalizeUid } from "@/lib/customer-uid";
import { isVatCurrent, type VatContext } from "@/lib/vat-document";

type Company = { vatNumber?: string | null } | null | undefined;

/** Why VAT cannot be switched on yet (null = it can). Checked against the stored number, because the switch saves on click. */
export function vatBlocker(company: Company): string | null {
  return company?.vatNumber && isValidUid(company.vatNumber)
    ? null
    : "Zuerst eine gültige MWST-Nummer eintragen und speichern.";
}

/** VAT number typed into the settings form, normalised; empty = null, which is refused while VAT is on. */
export function parseVatNumber(input: string, vatEnabled: boolean): { vatNumber: string | null } | { error: string } {
  if (!input.trim()) {
    return vatEnabled
      ? { error: "Die MWST-Nummer steht auf allen Belegen. Zuerst die MWST ausschalten, dann kann das Feld geleert werden." }
      : { vatNumber: null };
  }
  if (!isValidUid(input)) {
    return { error: "Ungültige MWST-Nummer. Bitte Format und Ziffern prüfen." };
  }
  return { vatNumber: normalizeUid(input) };
}

/** Unnumbered drafts that `vatDraftBlocker` would hold back under `context` until they are saved again. */
export async function countOutdatedDrafts(
  db: Pick<PrismaClient, "invoice" | "quote">,
  context: VatContext,
  { includeQuotes }: { includeQuotes: boolean }
): Promise<number> {
  const select = {
    date: true,
    serviceTo: true,
    vatNumber: true,
    vatLines: { select: { vatCode: true, vatPercent: true } },
  } as const;
  const [invoices, quotes] = await Promise.all([
    db.invoice.findMany({ where: { state: "Draft", documentNumber: null, creditNoteForId: null }, select }),
    includeQuotes ? db.quote.findMany({ where: { state: "Draft", documentNumber: null }, select }) : [],
  ]);
  return [...invoices, ...quotes].filter((doc) => !isVatCurrent(doc, context)).length;
}
