import { describe, it, expect } from "vitest";
import {
  calculateDocumentVat,
  type VatItem,
  vatPercentOn,
  VatRateMissingError,
  vatRatesFromLines,
  vatRatesOn,
} from "@/lib/vat";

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
