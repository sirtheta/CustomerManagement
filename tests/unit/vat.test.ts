import { describe, it, expect } from "vitest";
import { VatCode as PrismaVatCode } from "@prisma/client";
import {
  calculateDocumentVat,
  feeVatPercent,
  includedVatRappen,
  inputVatError,
  isUnusuallyHighInputVat,
  splitPayments,
  VAT_CODES,
  type VatItem,
  vatPercentOn,
  VatRateMissingError,
  vatRatesFromLines,
  vatRatesOn,
} from "@/lib/vat";

it("lists exactly the codes of the Prisma enum", () => {
  expect([...VAT_CODES].sort()).toEqual(Object.values(PrismaVatCode).sort());
});

describe("vatPercentOn", () => {
  it.each([
    ["Normal", "2027-01-01", 8.1],
    ["Reduced", "2027-01-01", 2.6],
    ["Lodging", "2027-01-01", 3.8],
    ["Normal", "2024-01-01", 8.1],
    ["Normal", "2023-12-31", 7.7],
    ["Reduced", "2023-12-31", 2.5],
    ["Lodging", "2023-12-31", 3.7],
    ["ZeroRated", "2027-01-01", 0],
    ["Exempt", "2027-01-01", 0],
  ] as const)("%s on %s is %f", (code, day, percent) => {
    expect(vatPercentOn(code, day)).toBe(percent);
  });

  it("knows no lodging rate after its statutory end", () => {
    expect(vatPercentOn("Lodging", "2027-12-31")).toBe(3.8);
    expect(vatPercentOn("Lodging", "2028-01-01")).toBeNull();
    expect(vatRatesOn("2028-01-01")).toEqual({ Normal: 8.1, Reduced: 2.6, ZeroRated: 0, Exempt: 0 });
  });

  it("knows no rates before 2018", () => {
    expect(vatPercentOn("Normal", "2017-12-31")).toBeNull();
  });

  it("uses the Swiss calendar day, not the UTC day", () => {
    // Local midnight of 1 January 2024 in Zurich is still 31 December in UTC.
    expect(vatPercentOn("Normal", new Date("2023-12-31T23:00:00.000Z"))).toBe(8.1);
    expect(vatPercentOn("Normal", new Date("2023-12-31T00:00:00.000Z"))).toBe(7.7);
  });
});

const rates2027 = vatRatesOn("2027-01-01");
const item = (vatCode: VatItem["vatCode"], quantity: number, unitPrice: number, discountPercent = 0): VatItem => ({
  vatCode, quantity, unitPrice, discountPercent,
});

describe("calculateDocumentVat", () => {
  it("adds the tax to the net total and rounds the gross total only", () => {
    const items = [item("Normal", 4610, 0.25), item("Normal", 12, 15)];
    expect(calculateDocumentVat(items, 0, rates2027)).toEqual({
      lines: [{ vatCode: "Normal", vatPercent: 8.1, netRappen: 133250, vatRappen: 10793 }],
      netRappen: 133250, vatRappen: 10793, roundingRappen: 0, totalRappen: 144043,
    });
    const rounded = calculateDocumentVat(items, 0, rates2027, { roundTo5Rappen: true });
    expect(rounded).toMatchObject({ vatRappen: 10793, roundingRappen: 2, totalRappen: 144045 });
  });

  it("spreads the document discount over mixed rates", () => {
    const vat = calculateDocumentVat([item("Normal", 1, 100), item("Reduced", 1, 50)], 10, rates2027, { roundTo5Rappen: true });
    expect(vat.lines).toEqual([
      { vatCode: "Normal", vatPercent: 8.1, netRappen: 9000, vatRappen: 729 },
      { vatCode: "Reduced", vatPercent: 2.6, netRappen: 4500, vatRappen: 117 },
    ]);
    expect(vat).toMatchObject({ roundingRappen: -1, totalRappen: 14345 });
  });

  it("keeps zero-rated and exempt items apart although both are 0 %", () => {
    const vat = calculateDocumentVat([item("Exempt", 1, 20), item("ZeroRated", 1, 30)], 0, rates2027);
    expect(vat.lines).toEqual([
      { vatCode: "ZeroRated", vatPercent: 0, netRappen: 3000, vatRappen: 0 },
      { vatCode: "Exempt", vatPercent: 0, netRappen: 2000, vatRappen: 0 },
    ]);
    expect(vat.totalRappen).toBe(5000);
  });

  it("always splits the discounted net total without a remainder", () => {
    for (let discount = 0; discount <= 100; discount += 7) {
      const vat = calculateDocumentVat(
        [item("Normal", 3, 33.33), item("Reduced", 7, 1.01, 5), item("Lodging", 1, 0.05), item("Exempt", 1, 99.99)],
        discount, rates2027, { roundTo5Rappen: true }
      );
      expect(vat.lines.reduce((s, l) => s + l.netRappen, 0)).toBe(vat.netRappen);
      expect(vat.netRappen + vat.vatRappen + vat.roundingRappen).toBe(vat.totalRappen);
      expect(Math.abs(vat.roundingRappen)).toBeLessThanOrEqual(2);
      expect(vat.totalRappen % 5).toBe(0);
    }
  });

  it("handles documents without items", () => {
    expect(calculateDocumentVat([], 0, rates2027)).toEqual({
      lines: [], netRappen: 0, vatRappen: 0, roundingRappen: 0, totalRappen: 0,
    });
  });

  it("refuses a code without a rate instead of billing 0 %", () => {
    expect(() => calculateDocumentVat([item("Lodging", 1, 100)], 0, vatRatesOn("2028-01-01"))).toThrow(VatRateMissingError);
  });

  it("recalculates with the stored rates of an original", () => {
    const old = calculateDocumentVat([item("Normal", 1, 100)], 0, vatRatesOn("2023-12-31"));
    expect(vatRatesFromLines(old.lines)).toEqual({ Normal: 7.7 });
    expect(calculateDocumentVat([item("Normal", 1, 50)], 0, vatRatesFromLines(old.lines)).vatRappen).toBe(385);
  });
});

describe("tax included in a gross amount", () => {
  it("suggests the input tax of an expense", () => {
    expect(includedVatRappen(54050, 8.1)).toBe(4050);
    expect(includedVatRappen(2000, 8.1)).toBe(150);
    expect(includedVatRappen(10000, 0)).toBe(0);
  });

  it("accepts input tax from 0 up to the amount (import tax bills are mostly tax)", () => {
    expect(inputVatError(6500, 0)).toBeNull();
    expect(inputVatError(6500, 5000)).toBeNull();
    expect(inputVatError(6500, 6500)).toBeNull();
    expect(inputVatError(6500, -1)).toBe("Die Vorsteuer darf nicht negativ sein.");
    expect(inputVatError(6500, 6501)).toBe("Die Vorsteuer darf nicht höher sein als der Betrag.");
    expect(inputVatError(6500, NaN)).toBe("Bitte einen gültigen Vorsteuerbetrag eingeben.");
  });

  it("flags more tax than the normal rate allows, as a hint only", () => {
    expect(isUnusuallyHighInputVat(54050, 4050, "2027-01-01")).toBe(false);
    expect(isUnusuallyHighInputVat(54050, 4051, "2027-01-01")).toBe(true);
  });
});

describe("feeVatPercent", () => {
  const line = (vatCode: VatItem["vatCode"], vatPercent: number) => ({ vatCode, vatPercent });

  it("follows the only rate of the invoice", () => {
    expect(feeVatPercent([line("Reduced", 2.6)], "2027-01-01")).toBe(2.6);
    expect(feeVatPercent([line("Reduced", 2.6), line("Exempt", 0)], "2027-01-01")).toBe(2.6);
  });

  it("uses the normal rate when the invoice has several", () => {
    expect(feeVatPercent([line("Reduced", 2.6), line("Lodging", 3.8)], "2027-01-01")).toBe(8.1);
  });

  it("has no tax for invoices without taxed items or without VAT", () => {
    expect(feeVatPercent([line("ZeroRated", 0), line("Exempt", 0)], "2027-01-01")).toBeNull();
    expect(feeVatPercent([], "2027-01-01")).toBeNull();
  });
});

describe("splitPayments", () => {
  const day = (d: string) => new Date(`${d}T00:00:00.000Z`);
  const sumVat = (shares: Map<number, { vatRappen: number }>) => [...shares.values()].reduce((s, x) => s + x.vatRappen, 0);

  it("splits a full payment", () => {
    const shares = splitPayments({ totalRappen: 108100, vatRappen: 8100 }, [], [{ id: 1, date: day("2027-02-01"), rappen: 108100 }]);
    expect(shares.get(1)).toEqual({ netRappen: 100000, vatRappen: 8100 });
  });

  it("adds up to the exact tax over any partial payments, rounding stays in the net", () => {
    const invoice = { totalRappen: 144045, vatRappen: 10793 };
    for (const size of [1, 7, 333, 9999, 50000]) {
      const payments = [];
      for (let left = invoice.totalRappen, id = 1; left > 0 && id <= 400; id++) {
        const rappen = id === 400 ? left : Math.min(size, left);
        payments.push({ id, date: day("2027-02-01"), rappen });
        left -= rappen;
      }
      const shares = splitPayments(invoice, [], payments);
      expect(sumVat(shares)).toBe(10793);
      for (const p of payments) {
        const share = shares.get(p.id)!;
        expect(share.netRappen + share.vatRappen).toBe(p.rappen);
      }
    }
  });

  it("takes sent credit notes out first (mixed rates)", () => {
    // 100.00 at 8.1 % and 100.00 at 2.6 %; the first item is credited, the rest is paid.
    const shares = splitPayments(
      { totalRappen: 21070, vatRappen: 1070 },
      [{ date: new Date("2027-02-01T14:30:00.000Z"), totalRappen: 10810, vatRappen: 810 }],
      [{ id: 1, date: day("2027-02-01"), rappen: 10260 }]
    );
    expect(shares.get(1)).toEqual({ netRappen: 10000, vatRappen: 260 });
  });

  it("ignores later credit notes, so a closed year does not change", () => {
    const shares = splitPayments(
      { totalRappen: 21070, vatRappen: 1070 },
      [{ date: day("2028-01-10"), totalRappen: 10810, vatRappen: 810 }],
      [
        { id: 1, date: day("2027-12-20"), rappen: 5000 },
        { id: 2, date: day("2028-02-01"), rappen: 5260 },
      ]
    );
    expect(shares.get(1)).toEqual({ netRappen: 4746, vatRappen: 254 });
    expect(sumVat(shares)).toBe(260);
  });

  it("orders by date, then id, whatever the input order", () => {
    const shares = splitPayments({ totalRappen: 3, vatRappen: 1 }, [], [
      { id: 2, date: day("2027-02-02"), rappen: 1 },
      { id: 3, date: day("2027-02-02"), rappen: 1 },
      { id: 1, date: day("2027-02-01"), rappen: 1 },
    ]);
    expect([1, 2, 3].map((id) => shares.get(id)!.vatRappen)).toEqual([0, 1, 0]);
  });

  it("puts no tax into an overpayment or an invoice without VAT", () => {
    const over = splitPayments({ totalRappen: 10810, vatRappen: 810 }, [], [{ id: 1, date: day("2027-02-01"), rappen: 12000 }]);
    expect(over.get(1)).toEqual({ netRappen: 11190, vatRappen: 810 });
    const plain = splitPayments({ totalRappen: 10000, vatRappen: 0 }, [], [{ id: 1, date: day("2027-02-01"), rappen: 10000 }]);
    expect(plain.get(1)).toEqual({ netRappen: 10000, vatRappen: 0 });
  });
});
