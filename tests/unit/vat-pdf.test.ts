import { describe, it, expect, beforeAll } from "vitest";
import { existsSync, writeFileSync } from "fs";
import { join } from "path";
import { generateInvoicePdf, generateQuotePdf } from "@/lib/pdf/invoice-pdf";
import { applyVat, vatLineColumns, vatRatesOn, type VatCode } from "@/lib/vat";

let pdfjs: typeof import("pdfjs-dist/legacy/build/pdf.mjs");
beforeAll(async () => {
  pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
});

type Run = { str: string; y: number };
async function read(buf: Buffer) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
  const pages: Run[][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    pages.push(content.items.flatMap((t) => ("str" in t && t.str.trim() ? [{ str: t.str, y: t.transform[5] }] : [])));
  }
  return { pages, text: pages.map((p) => p.map((r) => r.str).join(" ").replace(/’/g, "'")) };
}

const NUMBER = "CHE-123.456.789";
const customer = {
  customerId: 1, contactInsteadOfCompany: false, company: "Muster AG", contactPerson: "Anna Beispiel",
  street: "Weg", houseNumber: "1", zipCode: "8000", city: "Zürich", country: "CH", email: "a@b.ch",
};
const companyInfo = {
  companyName: "Firma AG", companyHolderName: "Erika Inhaber", companyStreet: "Bahnhofstrasse", companyHouseNumber: "1",
  companyZip: "8000", companyCity: "Zürich", companyCountry: "CH", companyIBAN: "CH9300762011623852957",
  companyEmail: "info@firma.ch", companyPhone: "044 123 45 67",
};
const settings = (pdfTheme: object | null = null) =>
  ({ numberFormat: "de-CH", pdfTheme, useHolderNameOnQR: false, companyInfo }) as never;

type Line = [unitPrice: number, quantity: number, code: VatCode];
function build(lines: Line[], o: { discount?: number; sign?: 1 | -1; extra?: object } = {}) {
  const sign = o.sign ?? 1;
  const result = applyVat({
    items: lines.map(([unitPrice, quantity, vatCode], i) => ({
      name: `Position ${i + 1}`, description: null, unit: "Hour" as const, unitPrice, quantity, vatCode, discountPercent: 0, totalAmount: unitPrice * quantity,
    })),
    discountPercent: o.discount ?? 0, vatNumber: NUMBER, rates: vatRatesOn("2027-01-05"), options: { roundTo5Rappen: true },
  });
  const num = (n: number) => ({ toNumber: () => n, valueOf: () => n });
  return {
    id: 1, documentNumber: "I-27010001", date: new Date("2027-01-05"), dueDate: new Date("2027-02-04"), validUntil: new Date("2027-02-04"),
    customUserText: null, creditNoteForId: null, state: "Sent", customer, discountPercent: o.discount ?? 0,
    totalAmount: sign * result.totalAmount, vatNumber: NUMBER, serviceFrom: new Date("2026-12-01"), serviceTo: new Date("2026-12-31"),
    items: result.items.map((i) => ({ ...i, quantity: sign * i.quantity, totalAmount: sign * i.totalAmount })),
    vatLines: result.vat.lines.map(vatLineColumns).map((l) => ({
      vatCode: l.vatCode, vatPercent: num(l.vatPercent), netAmount: num(sign * l.netAmount), vatAmount: num(sign * l.vatAmount),
    })),
    ...o.extra,
  } as never;
}
const first: Line[] = [[4610, 0.25, "Normal"], [15, 12, "Normal"]];

/** Set VAT_PDF_DIR to keep the files for looking at them. */
function keep(name: string, buf: Buffer) {
  const dir = process.env.VAT_PDF_DIR;
  if (dir && existsSync(dir)) writeFileSync(join(dir, `${name}.pdf`), buf);
  return buf;
}

describe("PDF with VAT", () => {
  it.each(["none", "left", "right"])("prints number, period, rates and the gross total (window %s)", async (addressWindow) => {
    for (const logoPosition of ["left", "right"]) {
      const { text } = await read(keep(`rechnung-${addressWindow}-${logoPosition}`, await generateInvoicePdf(build(first), settings({ addressWindow, logoPosition }))));
      expect(text[0]).toContain(`${NUMBER} MWST`);
      expect(text[0]).toContain("01.12.2026 – 31.12.2026");
      expect(text[0]).toContain("Total exkl. MWST CHF 1'332.50");
      expect(text[0]).toContain("8.1 % MWST von CHF 1'332.50 CHF 107.93");
      expect(text[0]).toContain("Rundung CHF 0.02");
      expect(text[0]).toContain("Gesamtbetrag inkl. MWST CHF 1'440.45");
      // The QR slip asks for exactly the stored total.
      expect(text[1]).toMatch(/1\s440\.45/);
    }
  });

  it("prints discount, one line per rate and a negative rounding on a quote", async () => {
    const doc = build([[100, 1, "Normal"], [50, 1, "Reduced"]], { discount: 10 });
    const { text } = await read(keep("offerte", await generateQuotePdf(doc, settings())));
    expect(text[0]).toContain("Zwischensumme CHF 150.00");
    expect(text[0]).toContain("Rabatt (10.00 %) - CHF 15.00");
    expect(text[0]).toContain("8.1 % MWST von CHF 90.00 CHF 7.29");
    expect(text[0]).toContain("2.6 % MWST von CHF 45.00 CHF 1.17");
    expect(text[0]).toContain("Rundung - CHF 0.01");
    expect(text[0]).toContain("Gesamtbetrag inkl. MWST CHF 143.45");
  });

  it("names zero-rated and exempt items without a tax amount", async () => {
    const { text } = await read(keep("fuenf-codes", await generateInvoicePdf(
      build([[10, 1, "Normal"], [20, 1, "Reduced"], [30, 1, "Lodging"], [40, 1, "ZeroRated"], [50, 1, "Exempt"]]), settings()
    )));
    expect(text[0]).toContain("davon steuerbefreit: CHF 40.00");
    expect(text[0]).toContain("davon von der MWST ausgenommen: CHF 50.00");
    expect(text[0]).toContain("befreit");
  });

  it("mirrors a credit note", async () => {
    const doc = build(first, { sign: -1, extra: { creditNoteForId: 9, creditNoteFor: { documentNumber: "I-1" } } });
    const { text, pages } = await read(keep("gutschrift", await generateInvoicePdf(doc, settings())));
    expect(pages).toHaveLength(1);
    expect(text[0]).toContain("8.1 % MWST von CHF -1'332.50 CHF -107.93");
    expect(text[0]).toContain("Rundung - CHF 0.02");
    expect(text[0]).toContain("Gesamtbetrag inkl. MWST CHF -1'440.45");
  });

  it("keeps the whole totals block on one page, above the margin, however many items there are", async () => {
    const codes: VatCode[] = ["Normal", "Reduced", "Lodging", "ZeroRated", "Exempt"];
    for (let n = 5; n <= 24; n++) {
      const doc = build(Array.from({ length: n }, (_, i): Line => [10.03, 1, codes[i % 5]]), { discount: 3 });
      const { pages } = await read(await generateQuotePdf(doc, settings()));
      const page = pages.find((p) => p.some((r) => r.str.startsWith("Gesamtbetrag inkl.")))!;
      expect(page.some((r) => r.str === "Zwischensumme"), `${n} items`).toBe(true);
      // Default margin 40 pt; text baselines sit above it.
      expect(Math.min(...page.map((r) => r.y)), `${n} items`).toBeGreaterThanOrEqual(40);
    }
  });

  it("takes the number from the document, never from the sender profile or today's settings", async () => {
    const senderProfile = { companyName: "Atelier Erika", companyHolderName: null, companyEmail: null, companyPhone: null, logo: null };
    const { text } = await read(await generateInvoicePdf(build(first, { extra: { senderProfile } }), settings()));
    expect(text[0]).toContain(`Atelier Erika ${NUMBER} MWST`);
  });

  it("does not mention VAT on a document without a number", async () => {
    const doc = build(first, { extra: { vatNumber: null, vatLines: [], totalAmount: 1332.5 } });
    for (const buf of [await generateInvoicePdf(doc, settings()), await generateQuotePdf(doc, settings())]) {
      const { text } = await read(buf);
      expect(text.join(" ")).not.toContain("MWST");
      expect(text[0]).toContain("Gesamtbetrag CHF 1'332.50");
    }
  });
});
