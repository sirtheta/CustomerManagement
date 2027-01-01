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
