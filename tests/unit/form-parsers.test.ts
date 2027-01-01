import { describe, it, expect } from "vitest";
import { parseDocumentItems } from "@/lib/form-parsers";
import { DocumentItemsError } from "@/lib/document-items-error";
import { vatRatesOn } from "@/lib/vat";

function makeFormData(itemsJson: string): FormData {
  const fd = new FormData();
  fd.append("itemsJson", itemsJson);
  return fd;
}

const validItem = {
  name: "Beratung",
  description: "",
  unit: "Hour" as const,
  unitPrice: 100,
  quantity: 2,
  totalAmount: 200,
  customText: "",
  categoryId: null,
};

describe("parseDocumentItems", () => {
  it("parses valid items and computes total", () => {
    const fd = makeFormData(JSON.stringify([validItem]));
    const { items, totalAmount } = parseDocumentItems(fd);
    expect(items).toHaveLength(1);
    expect(totalAmount).toBe(200);
  });

  it("returns empty items and 0 total for empty array", () => {
    const fd = makeFormData("[]");
    const { items, totalAmount } = parseDocumentItems(fd);
    expect(items).toHaveLength(0);
    expect(totalAmount).toBe(0);
  });

  it("returns empty items and 0 total when field is absent", () => {
    const fd = new FormData();
    const { items, totalAmount } = parseDocumentItems(fd);
    expect(items).toHaveLength(0);
    expect(totalAmount).toBe(0);
  });

  it("keeps the exact total by default and rounds it to 5 Rappen on request", () => {
    const fd = makeFormData(JSON.stringify([{ ...validItem, unitPrice: 10.03, quantity: 1, totalAmount: 10.03 }]));
    expect(parseDocumentItems(fd).totalAmount).toBe(10.03);
    const rounded = parseDocumentItems(fd, { roundTo5Rappen: true });
    expect(rounded.totalAmount).toBe(10.05);
    // the item keeps its exact amount
    expect(rounded.items[0].totalAmount).toBe(10.03);
  });

  it("sums multiple items correctly", () => {
    const items = [
      { ...validItem, unitPrice: 75, totalAmount: 150 },
      { ...validItem, unitPrice: 75, quantity: 1, totalAmount: 75 },
    ];
    const fd = makeFormData(JSON.stringify(items));
    const { totalAmount } = parseDocumentItems(fd);
    expect(totalAmount).toBe(225);
  });

  it("throws on malformed JSON", () => {
    const fd = makeFormData("not-json");
    expect(() => parseDocumentItems(fd)).toThrow();
  });

  it("throws on invalid item schema (missing required field)", () => {
    const fd = makeFormData(JSON.stringify([{ name: "X" }]));
    expect(() => parseDocumentItems(fd)).toThrow();
  });
});

describe("parseDocumentItems item names", () => {
  it("rejects an item without a name and names its position", () => {
    const fd = makeFormData(JSON.stringify([validItem, { ...validItem, name: "  " }]));
    expect(() => parseDocumentItems(fd)).toThrow(/Position 2 hat keine Bezeichnung/);
  });
});

describe("parseDocumentItems with VAT", () => {
  const vat = { vatNumber: "CHE-123.456.789", rates: vatRatesOn("2027-01-01") };
  const fd = (items: object[], discount?: string) => {
    const data = makeFormData(JSON.stringify(items));
    if (discount) data.set("discountPercent", discount);
    return data;
  };

  it("ignores a code sent by the client while VAT is off", () => {
    const plain = parseDocumentItems(fd([validItem]));
    expect(parseDocumentItems(fd([{ ...validItem, vatCode: "Reduced", vatPercent: 99 }]))).toEqual(plain);
    expect(plain.vat).toBeNull();
    expect(plain.items[0]).not.toHaveProperty("vatCode");
  });

  it("matches both worked examples of the specification", () => {
    const first = parseDocumentItems(
      fd([
        { ...validItem, unitPrice: 4610, quantity: 0.25, vatCode: "Normal" },
        { ...validItem, unitPrice: 15, quantity: 12, vatCode: "Normal" },
      ]),
      { roundTo5Rappen: true, vat }
    );
    expect(first.totalAmount).toBe(1440.45);
    expect(first.vat!.lines).toEqual([{ vatCode: "Normal", vatPercent: 8.1, netRappen: 133250, vatRappen: 10793 }]);

    const second = parseDocumentItems(
      fd(
        [
          { ...validItem, unitPrice: 100, quantity: 1, vatCode: "Normal" },
          { ...validItem, unitPrice: 50, quantity: 1, vatCode: "Reduced" },
        ],
        "10"
      ),
      { roundTo5Rappen: true, vat }
    );
    expect(second.totalAmount).toBe(143.45);
  });

  it("never takes rate or total from the client and defaults to the normal rate", () => {
    const result = parseDocumentItems(fd([{ ...validItem, vatPercent: 0, totalAmount: 1 }]), { vat });
    expect(result.totalAmount).toBe(216.2);
    expect(result.items[0]).toMatchObject({ vatCode: "Normal", totalAmount: 200 });
    expect(result.items[0].vatPercent).toBe(8.1);
  });

  it("names a missing rate instead of reporting invalid items", () => {
    const lodging = fd([{ ...validItem, vatCode: "Lodging" }]);
    const rates = vatRatesOn("2028-01-01");
    expect(() => parseDocumentItems(lodging, { vat: { ...vat, rates } })).toThrow(DocumentItemsError);
    expect(() => parseDocumentItems(lodging, { vat: { ...vat, rates } })).toThrow(/Beherbergung/);
    expect(() => parseDocumentItems(lodging, { vat: { ...vat, rates, missingRateMessage: "fehlt" } })).toThrow("fehlt");
  });
});
