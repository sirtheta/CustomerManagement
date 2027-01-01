import {
  calculateInvoiceTotal,
  calculateItemTotal,
  roundTo5Rappen,
  toRappen,
  type DiscountedItem,
  type TotalOptions,
} from "@/lib/calculations";
import { swissDateString } from "@/lib/date";

/**
 * Swiss VAT, effective method only. Pure (no Prisma runtime import), so forms can preview with the
 * same code the server stores. Amounts are whole Rappen.
 */

/** Plain tuple for zod and dropdowns; `tests/unit/vat.test.ts` checks it against the Prisma enum. */
export const VAT_CODES = ["Normal", "Reduced", "Lodging", "ZeroRated", "Exempt"] as const;
export type VatCode = (typeof VAT_CODES)[number];

export const VAT_CODE_LABELS: Record<VatCode, string> = {
  Normal: "Normalsatz",
  Reduced: "Reduzierter Satz",
  Lodging: "Beherbergung",
  ZeroRated: "Steuerbefreit (z. B. Export)",
  Exempt: "Von der MWST ausgenommen (z. B. Wohnungsmiete)",
};

/** First and last day (`YYYY-MM-DD`, inclusive) a rate applies to; no `to` = until further notice. */
type Rate = { percent: number; from: string; to?: string };

// Source: Art. 25 MWSTG and estv.admin.ch (checked 1 January 2027). The lodging rate is limited by
// law to 31 December 2027; an extension was still before parliament. Add a row when it is enacted.
const RATES: Record<"Normal" | "Reduced" | "Lodging", Rate[]> = {
  Normal: [
    { percent: 7.7, from: "2018-01-01", to: "2023-12-31" },
    { percent: 8.1, from: "2024-01-01" },
  ],
  Reduced: [
    { percent: 2.5, from: "2018-01-01", to: "2023-12-31" },
    { percent: 2.6, from: "2024-01-01" },
  ],
  Lodging: [
    { percent: 3.7, from: "2018-01-01", to: "2023-12-31" },
    { percent: 3.8, from: "2024-01-01", to: "2027-12-31" },
  ],
};

/** Percent per code; a missing code has no known rate. */
export type VatRates = Partial<Record<VatCode, number>>;

export class VatRateMissingError extends Error {
  constructor(public readonly code: VatCode) {
    super(`Für «${VAT_CODE_LABELS[code]}» ist an diesem Datum kein MWST-Satz hinterlegt.`);
  }
}

/** Dates are read as Swiss calendar day: some documents store a time or the local midnight. */
function dayOf(date: Date | string): string {
  return typeof date === "string" ? date.slice(0, 10) : swissDateString(date);
}

/** Rate of a code for a service on that day, or null when none is known. */
export function vatPercentOn(code: VatCode, date: Date | string): number | null {
  if (code === "ZeroRated" || code === "Exempt") return 0;
  const day = dayOf(date);
  const rate = RATES[code].find((r) => r.from <= day && (r.to === undefined || day <= r.to));
  return rate?.percent ?? null;
}

export function vatRatesOn(date: Date | string): VatRates {
  const rates: VatRates = {};
  for (const code of VAT_CODES) {
    const percent = vatPercentOn(code, date);
    if (percent !== null) rates[code] = percent;
  }
  return rates;
}

/** 8.1 to 81: whole per mille, so the tax is computed on integers. */
function perMille(percent: number): number {
  return Math.round(percent * 10);
}

/** Tax on a net amount, rounded to whole Rappen, mirrored for negative amounts. */
function taxOnNet(netRappen: number, percent: number): number {
  const tax = Math.round((Math.abs(netRappen) * perMille(percent)) / 1000);
  return netRappen < 0 && tax !== 0 ? -tax : tax;
}

export type VatItem = DiscountedItem & { vatCode: VatCode };

export type VatLine = { vatCode: VatCode; vatPercent: number; netRappen: number; vatRappen: number };

export type DocumentVat = {
  /** One line per used code, in the order of `VAT_CODES`. */
  lines: VatLine[];
  /** Items after all discounts, without tax. */
  netRappen: number;
  vatRappen: number;
  /** 5-Rappen rounding of the gross total; not part of any tax line. */
  roundingRappen: number;
  totalRappen: number;
};

/**
 * Totals of a document with VAT. Items are net; the document discount is spread over the codes by
 * their share, the remainder goes to the largest group so the nets add up exactly. Grouped by code,
 * not by rate: zero-rated and exempt are both 0 % but must stay apart. Credit notes are calculated
 * with positive amounts and mirrored afterwards, like everywhere else.
 */
export function calculateDocumentVat(
  items: VatItem[],
  discountPercent: number,
  rates: VatRates,
  options: TotalOptions = {}
): DocumentVat {
  const weights = new Map<VatCode, number>();
  for (const item of items) {
    weights.set(item.vatCode, (weights.get(item.vatCode) ?? 0) + toRappen(calculateItemTotal(item)));
  }
  const codes = VAT_CODES.filter((code) => weights.has(code));
  const weightSum = codes.reduce((sum, code) => sum + weights.get(code)!, 0);
  const netRappen = toRappen(calculateInvoiceTotal(items, discountPercent));

  const nets = codes.map((code) =>
    weightSum === 0 ? 0 : Math.round((netRappen * weights.get(code)!) / weightSum)
  );
  if (codes.length > 0) {
    let largest = 0;
    codes.forEach((code, i) => {
      if (Math.abs(weights.get(code)!) > Math.abs(weights.get(codes[largest])!)) largest = i;
    });
    nets[largest] += netRappen - nets.reduce((sum, n) => sum + n, 0);
  }

  const lines = codes.map((vatCode, i): VatLine => {
    const vatPercent = rates[vatCode];
    if (vatPercent === undefined) throw new VatRateMissingError(vatCode);
    return { vatCode, vatPercent, netRappen: nets[i], vatRappen: taxOnNet(nets[i], vatPercent) };
  });

  const vatRappen = lines.reduce((sum, line) => sum + line.vatRappen, 0);
  const grossRappen = netRappen + vatRappen;
  const totalRappen = options.roundTo5Rappen ? toRappen(roundTo5Rappen(grossRappen / 100)) : grossRappen;
  return { lines, netRappen, vatRappen, roundingRappen: totalRappen - grossRappen, totalRappen };
}

/** An item of a credit note has a code its original does not have. */
export const CREDIT_VAT_CODE_ERROR =
  "Diese Position hat einen MWST-Satz, der auf der Rechnung nicht vorkommt.";

export type StoredVat = { vatNumber: string; lines: VatLine[] } | null;

/**
 * Totals, rates per item and VAT lines of a document that is about to be stored. The total is in
 * francs, like everywhere outside this file.
 */
export function applyVat<T extends VatItem>(input: {
  items: T[];
  discountPercent: number;
  vatNumber: string;
  rates: VatRates;
  options: TotalOptions;
}): { items: (T & { vatPercent: number })[]; totalAmount: number; vat: NonNullable<StoredVat> } {
  const { lines, totalRappen } = calculateDocumentVat(
    input.items,
    input.discountPercent,
    input.rates,
    input.options
  );
  return {
    // Every code of an item has a rate here, calculateDocumentVat throws otherwise.
    items: input.items.map((item) => ({ ...item, vatPercent: input.rates[item.vatCode]! })),
    totalAmount: totalRappen / 100,
    vat: { vatNumber: input.vatNumber, lines },
  };
}

/** The day that decides the rate: end of the service, otherwise the document date. */
export function vatDateOf(doc: { date: Date; serviceTo: Date | null }): Date {
  return doc.serviceTo ?? doc.date;
}

type Decimalish = { toNumber(): number };
export type StoredVatLine = {
  vatCode: VatCode;
  vatPercent: Decimalish;
  netAmount: Decimalish;
  vatAmount: Decimalish;
};

/** Stored lines (Prisma decimals in francs) as plain numbers, in the order of `VAT_CODES`. */
export function storedVatLines(rows: StoredVatLine[]): VatLine[] {
  return rows
    .map((row) => ({
      vatCode: row.vatCode,
      vatPercent: row.vatPercent.toNumber(),
      netRappen: toRappen(row.netAmount),
      vatRappen: toRappen(row.vatAmount),
    }))
    .sort((a, b) => VAT_CODES.indexOf(a.vatCode) - VAT_CODES.indexOf(b.vatCode));
}

/** What a document with VAT shows, from the stored values only. The rounding is what remains. */
export function storedDocumentVat(rows: StoredVatLine[], totalAmount: Decimalish): DocumentVat {
  const lines = storedVatLines(rows);
  const netRappen = lines.reduce((sum, line) => sum + line.netRappen, 0);
  const vatRappen = lines.reduce((sum, line) => sum + line.vatRappen, 0);
  const totalRappen = toRappen(totalAmount);
  return { lines, netRappen, vatRappen, roundingRappen: totalRappen - netRappen - vatRappen, totalRappen };
}

/** Rate next to an item: "8.1 %", "befreit" or "ausgen.". */
export function vatItemLabel(code: VatCode, percent: number): string {
  if (code === "ZeroRated") return "befreit";
  if (code === "Exempt") return "ausgen.";
  return `${percent} %`;
}

/** Text of a VAT line in the totals; `taxed` is false for codes that print no tax amount. */
export function vatLineText(line: VatLine, formatAmount: (amount: number) => string): { text: string; taxed: boolean } {
  const net = formatAmount(line.netRappen / 100);
  if (line.vatCode === "ZeroRated") return { text: `davon steuerbefreit: ${net}`, taxed: false };
  if (line.vatCode === "Exempt") return { text: `davon von der MWST ausgenommen: ${net}`, taxed: false };
  return { text: `${line.vatPercent} % MWST von ${net}`, taxed: true };
}

/** Counterpart of `storedVatLines`: the columns of a `DocumentVatLine`. */
export function vatLineColumns(line: VatLine) {
  return {
    vatCode: line.vatCode,
    vatPercent: line.vatPercent,
    netAmount: line.netRappen / 100,
    vatAmount: line.vatRappen / 100,
  };
}

/** The rates printed on a document: a credit note uses those of its original, never today's. */
export function vatRatesFromLines(lines: { vatCode: VatCode; vatPercent: number }[]): VatRates {
  return Object.fromEntries(lines.map((line) => [line.vatCode, line.vatPercent]));
}

/** Tax contained in a gross amount: suggestion for input tax, share of a reminder fee. */
export function includedVatRappen(grossRappen: number, percent: number): number {
  const rate = perMille(percent);
  return Math.round((grossRappen * rate) / (1000 + rate));
}

/**
 * Hard limits of an entered input tax. Deliberately not capped at the normal rate: a customs or
 * courier bill can consist almost entirely of deductible import tax (Art. 28 MWSTG).
 */
export function inputVatError(amountRappen: number, vatRappen: number): string | null {
  if (!Number.isInteger(vatRappen)) return "Bitte einen gültigen Vorsteuerbetrag eingeben.";
  if (vatRappen < 0) return "Die Vorsteuer darf nicht negativ sein.";
  if (vatRappen > amountRappen) return "Die Vorsteuer darf nicht höher sein als der Betrag.";
  return null;
}

/** More tax than the normal rate would contain: probably a typo, unless it is import tax. */
export function isUnusuallyHighInputVat(amountRappen: number, vatRappen: number, date: Date | string): boolean {
  const normal = vatPercentOn("Normal", date);
  return normal !== null && vatRappen > includedVatRappen(amountRappen, normal);
}

/**
 * Rate contained in a reminder fee (part of the consideration, MWST-Info 07 no. 1.1). It follows
 * the invoice; with several taxed rates the normal rate applies, as for ancillary costs
 * (MWST-Info 16 no. 2.4.3). Null = no tax on the fee. `date` = service date of the invoice.
 */
export function feeVatPercent(
  lines: { vatCode: VatCode; vatPercent: number }[],
  date: Date | string
): number | null {
  const taxed = lines.filter((line) => line.vatPercent > 0);
  if (taxed.length === 0) return null;
  return taxed.length === 1 ? taxed[0].vatPercent : vatPercentOn("Normal", date);
}

export type PaymentShare = { netRappen: number; vatRappen: number };

/**
 * Splits the payments of one invoice into net and tax. Cumulative: after every payment the tax so
 * far is `paid * tax / total`, and the payment gets the difference to the step before, so the
 * shares of a settled invoice add up to its tax without a remainder. The base is the invoice less
 * the credit notes sent up to the day of the payment: with mixed rates the remainder can carry
 * quite another share of tax, and later credit notes must not change an earlier year. 5-Rappen
 * rounding counts as net; money beyond the total carries no tax.
 *
 * Pass every payment of the invoice (not only those of a year) and credit notes as positive amounts.
 */
export function splitPayments(
  invoice: { totalRappen: number; vatRappen: number },
  credits: { date: Date; totalRappen: number; vatRappen: number }[],
  payments: { id: number; date: Date; rappen: number }[]
): Map<number, PaymentShare> {
  const shares = new Map<number, PaymentShare>();
  const ordered = [...payments].sort((a, b) => a.date.getTime() - b.date.getTime() || a.id - b.id);
  let paid = 0;
  let taxSoFar = 0;
  for (const payment of ordered) {
    paid += payment.rappen;
    const day = dayOf(payment.date);
    let total = invoice.totalRappen;
    let tax = invoice.vatRappen;
    for (const credit of credits) {
      if (dayOf(credit.date) > day) continue;
      total -= credit.totalRappen;
      tax -= credit.vatRappen;
    }
    const taxNow = total > 0 ? Math.round((Math.min(paid, total) * tax) / total) : 0;
    const vatRappen = taxNow - taxSoFar;
    shares.set(payment.id, { netRappen: payment.rappen - vatRappen, vatRappen });
    taxSoFar = taxNow;
  }
  return shares;
}
