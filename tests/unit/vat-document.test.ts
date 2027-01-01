import { describe, it, expect } from "vitest";
import { Prisma } from "@prisma/client";
import { applyVat, storedVatLines, vatDateOf, vatRatesOn, type VatItem } from "@/lib/vat";
import {
  loadVatContext,
  parseServicePeriod,
  vatContextOf,
  vatDraftBlocker,
  type VatContext,
} from "@/lib/vat-document";

const on: VatContext = { vatNumber: "CHE-123.456.789" };
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);
const dec = (n: number) => new Prisma.Decimal(n);

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

describe("vatContextOf / loadVatContext", () => {
  it("is null while the switch is off, without number or without settings", () => {
    expect(vatContextOf(null)).toBeNull();
    expect(vatContextOf({ vatEnabled: false, companyInfo: { vatNumber: "CHE-123.456.789" } })).toBeNull();
    expect(vatContextOf({ vatEnabled: true, companyInfo: { vatNumber: null } })).toBeNull();
  });

  it("carries the number while the switch is on", async () => {
    const settings = { vatEnabled: true, companyInfo: { vatNumber: "CHE-123.456.789" } };
    expect(vatContextOf(settings)).toEqual(on);
    const db = { applicationSettings: { findFirst: async () => settings } } as never;
    expect(await loadVatContext(db)).toEqual(on);
  });
});

describe("vatDateOf", () => {
  it("prefers the end of the service over the document date", () => {
    expect(vatDateOf({ date: day("2024-01-10"), serviceTo: day("2023-12-31") })).toEqual(day("2023-12-31"));
    expect(vatDateOf({ date: day("2024-01-10"), serviceTo: null })).toEqual(day("2024-01-10"));
  });
});

describe("parseServicePeriod", () => {
  it("accepts an empty period, a full one and a single day", () => {
    expect(parseServicePeriod(form({}))).toEqual({ serviceFrom: null, serviceTo: null });
    expect(parseServicePeriod(form({ serviceFrom: "2026-11-01", serviceTo: "2026-11-30" }))).toEqual({
      serviceFrom: day("2026-11-01"),
      serviceTo: day("2026-11-30"),
    });
    expect(parseServicePeriod(form({ serviceFrom: "2026-11-01", serviceTo: "" }))).toEqual({
      serviceFrom: day("2026-11-01"),
      serviceTo: day("2026-11-01"),
    });
    expect(parseServicePeriod(form({ serviceTo: "2026-11-30" }))).toEqual({
      serviceFrom: null,
      serviceTo: day("2026-11-30"),
    });
  });

  it("refuses an end before the start and invalid dates", () => {
    expect(parseServicePeriod(form({ serviceFrom: "2026-11-02", serviceTo: "2026-11-01" }))).toHaveProperty("error");
    expect(parseServicePeriod(form({ serviceFrom: "2026-02-31" }))).toHaveProperty("error");
  });
});

describe("applyVat", () => {
  it("adds the rate to every item and returns the gross total in francs", () => {
    const items: (VatItem & { name: string })[] = [
      { name: "a", quantity: 1, unitPrice: 100, vatCode: "Normal" },
      { name: "b", quantity: 1, unitPrice: 50, vatCode: "Reduced" },
    ];
    const result = applyVat({
      items,
      discountPercent: 10,
      vatNumber: "CHE-123.456.789",
      rates: vatRatesOn("2027-01-01"),
      options: { roundTo5Rappen: true },
    });
    expect(result.totalAmount).toBe(143.45);
    expect(result.items.map((i) => [i.name, i.vatPercent])).toEqual([["a", 8.1], ["b", 2.6]]);
    expect(result.vat.vatNumber).toBe("CHE-123.456.789");
    expect(result.vat.lines.map((l) => [l.netRappen, l.vatRappen])).toEqual([[9000, 729], [4500, 117]]);
  });
});

describe("storedVatLines", () => {
  it("turns stored decimals into Rappen, in the fixed order of the codes", () => {
    expect(
      storedVatLines([
        { vatCode: "Reduced", vatPercent: dec(2.6), netAmount: dec(-45), vatAmount: dec(-1.17) },
        { vatCode: "Normal", vatPercent: dec(8.1), netAmount: dec(-90), vatAmount: dec(-7.29) },
      ])
    ).toEqual([
      { vatCode: "Normal", vatPercent: 8.1, netRappen: -9000, vatRappen: -729 },
      { vatCode: "Reduced", vatPercent: 2.6, netRappen: -4500, vatRappen: -117 },
    ]);
  });
});

describe("vatDraftBlocker", () => {
  const draft = {
    documentNumber: null,
    date: day("2027-01-05"),
    serviceTo: null,
    vatNumber: "CHE-123.456.789",
    vatLines: [{ vatCode: "Normal" as const, vatPercent: dec(8.1) }],
  };

  it("lets current drafts pass, with and without VAT", () => {
    expect(vatDraftBlocker(draft, on)).toBeNull();
    expect(vatDraftBlocker({ ...draft, vatNumber: null, vatLines: [] }, null)).toBeNull();
  });

  it("stops a draft from before switching on or off, with another number or another rate", () => {
    const message = expect.stringContaining("nicht mehr aktuell");
    expect(vatDraftBlocker({ ...draft, vatNumber: null, vatLines: [] }, on)).toEqual(message);
    expect(vatDraftBlocker(draft, null)).toEqual(message);
    expect(vatDraftBlocker(draft, { vatNumber: "CHE-987.654.321" })).toEqual(message);
    expect(vatDraftBlocker({ ...draft, serviceTo: day("2023-12-31") }, on)).toEqual(message);
  });

  it("never stops numbered documents or credit notes", () => {
    expect(vatDraftBlocker({ ...draft, documentNumber: "I-1" }, null)).toBeNull();
    expect(vatDraftBlocker({ ...draft, creditNoteForId: 3 }, null)).toBeNull();
  });
});
