import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ItemsEditor, { type EditorVat, type ItemData } from "@/components/items-editor";
import ItemsView from "@/components/items-view";
import { VatSummary } from "@/components/vat-summary";
import { parseDocumentItems } from "@/lib/form-parsers";
import { storedDocumentVat, vatRatesOn, type VatCode } from "@/lib/vat";

const item = (unitPrice: number, quantity: number, vatCode?: VatCode): ItemData => ({
  name: "Position", description: "", unit: "Piece", unitPrice, quantity, discountPercent: 0,
  totalAmount: unitPrice * quantity, customText: "", categoryId: null, vatCode,
});
/** Visible text with the thousands separator normalised. */
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/’|&#x27;/g, "'").replace(/\s+/g, " ");
const editor = (items: ItemData[], vat?: EditorVat, documentDiscountPercent = 0) =>
  text(renderToStaticMarkup(
    createElement(ItemsEditor, { services: [], initialItems: items, showDiscount: true, roundTo5Rappen: true, documentDiscountPercent, vat })
  ));
const now = { rates: vatRatesOn("2027-01-01") };

describe("items editor with VAT", () => {
  it.each([
    { items: [item(4610, 0.25, "Normal"), item(15, 12, "Normal")], discount: 0, total: "1'440.45", tax: ["8.1 % MWST von CHF 1'332.50: CHF 107.93"], rounding: "CHF 0.02" },
    { items: [item(100, 1, "Normal"), item(50, 1, "Reduced")], discount: 10, total: "143.45", tax: ["8.1 % MWST von CHF 90.00: CHF 7.29", "2.6 % MWST von CHF 45.00: CHF 1.17"], rounding: "-CHF 0.01" },
  ])("previews what the server stores: $total", ({ items, discount, total, tax, rounding }) => {
    const preview = editor(items, now, discount);
    for (const line of tax) expect(preview).toContain(line);
    expect(preview).toContain(`Rundung: ${rounding}`);
    expect(preview).toContain(`Total inkl. MWST: CHF ${total}`);

    const fd = new FormData();
    fd.set("itemsJson", JSON.stringify(items));
    fd.set("discountPercent", String(discount));
    const stored = parseDocumentItems(fd, { roundTo5Rappen: true, vat: { vatNumber: "x", ...now } });
    expect(stored.totalAmount.toFixed(2)).toBe(total.replace("'", ""));
  });

  it("follows the rates of the service date and explains a missing one", () => {
    expect(editor([item(100, 1)], { rates: vatRatesOn("2023-12-31") })).toContain("7.7 % MWST von CHF 100.00: CHF 7.70");
    expect(editor([item(100, 1, "Lodging")], { rates: vatRatesOn("2028-01-01") })).toContain("kein MWST-Satz hinterlegt");
  });

  it("shows nothing about VAT while it is off, even for an item with a code", () => {
    const plain = editor([item(100, 1, "Reduced")]);
    expect(plain).not.toContain("MWST");
    expect(plain).toContain("Gesamt: CHF 100.00");
  });
});

describe("stored VAT on detail pages", () => {
  const d = (n: number) => ({ toNumber: () => n });

  it("prints the stored lines and never recalculates", () => {
    const vat = storedDocumentVat([{ vatCode: "Normal", vatPercent: d(7.7), netAmount: d(100), vatAmount: d(7.7) }], d(107.7));
    const html = text(renderToStaticMarkup(createElement(VatSummary, { vat })));
    expect(html).toContain("7.7 % MWST von CHF 100.00: CHF 7.70");
    expect(html).not.toContain("Rundung");
  });

  it("adds the column only when an item has a code", () => {
    const row = { id: 1, name: "a", description: null, unit: "Piece" as const, quantity: 1, unitPrice: 1, totalAmount: 1 };
    const view = (extra: object) => text(renderToStaticMarkup(createElement(ItemsView, { items: [{ ...row, ...extra }] })));
    expect(view({})).not.toContain("MWST");
    expect(view({ vatCode: "Normal", vatPercent: 8.1 })).toContain("8.1 %");
    expect(view({ vatCode: "Exempt", vatPercent: 0 })).toContain("ausgen.");
  });
});
