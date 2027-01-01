import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import sharp from "sharp";
import { generateDocumentPdf, type RenderDoc, type RenderItem } from "@/lib/pdf/document-pdf";
import { buildQrBillData } from "@/lib/pdf/qrbill-helpers";
import { generateInvoicePdf, generateQuotePdf } from "@/lib/pdf/invoice-pdf";

// Real byte-level assertions on pdfkit's output (page count, embedded text,
// the Swiss QR bill page) — the existing pdf-fonts.test.ts only checks
// buf.length > 0, so none of this was actually exercised (review finding #13).
let pdfjsLib: typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let standardFontDataUrl: string;

beforeAll(async () => {
  pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  standardFontDataUrl =
    path
      .join(path.dirname(require.resolve("pdfjs-dist/package.json")), "standard_fonts")
      .split(path.sep)
      .join("/") + "/";
});

async function extractText(buf: Buffer): Promise<{ numPages: number; pageText: string[] }> {
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), standardFontDataUrl }).promise;
  const pageText: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    pageText.push(content.items.map((it) => ("str" in it ? it.str : "")).join(" "));
  }
  return { numPages: doc.numPages, pageText };
}

const company = { companyName: "Firma AG", companyHolderName: "Inhaber" };

function baseDoc(overrides: Partial<RenderDoc> = {}): RenderDoc {
  return {
    kind: "invoice",
    title: "Rechnung",
    documentNumber: "I-26010001",
    numberLabel: "Rechnungs-Nr.:",
    date: new Date("2026-01-01"),
    dueDate: new Date("2026-01-31"),
    dueLabel: "Fälligkeit:",
    closingNoteLabel: "Zahlbar bis:",
    customUserText: null,
    totalAmount: 100,
    customer: {
      contactInsteadOfCompany: false,
      company: "Muster AG",
      contactPerson: "Anna Beispiel",
      street: "Weg",
        houseNumber: "1",
        country: "CH",
      zipCode: "8000",
      city: "Zürich",
    },
    items: [
      { name: "Pos 1", description: null, unit: "Hour", quantity: 1, unitPrice: 100, totalAmount: 100 },
    ],
    qr: null,
    draft: false,
    ...overrides,
  };
}

describe("generateDocumentPdf byte assembly", () => {
  it("produces a well-formed PDF starting with the %PDF- header", async () => {
    const buf = await generateDocumentPdf(baseDoc(), company, "de-CH", undefined);
    expect(buf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });

  it("embeds the document title, number and total in the extracted text", async () => {
    const buf = await generateDocumentPdf(baseDoc(), company, "de-CH", undefined);
    const { numPages, pageText } = await extractText(buf);
    expect(numPages).toBe(1);
    expect(pageText[0]).toContain("Rechnung");
    expect(pageText[0]).toContain("I-26010001");
    expect(pageText[0]).toContain("100.00");
  });

  it("renders a credit note without due date and without a QR bill page", async () => {
    const buf = await generateDocumentPdf(
      baseDoc({
        title: "Gutschrift",
        numberLabel: "Gutschrift-Nr.:",
        documentNumber: "I-26010002",
        referenceLine: "Zu Rechnung I-26010001",
        dueDate: null,
        totalAmount: -180,
        qr: null,
      }),
      company,
      "de-CH",
      undefined
    );
    const { numPages, pageText } = await extractText(buf);
    const text = pageText.join(" ");
    expect(numPages).toBe(1);
    expect(text).toContain("Gutschrift");
    expect(text).toContain("Zu Rechnung I-26010001");
    expect(text).not.toContain("Fälligkeit");
    expect(text).not.toContain("Zahlbar bis");
  });

  it("adds no QR page for a quote (qr: null)", async () => {
    const buf = await generateDocumentPdf(
      baseDoc({ kind: "quote", title: "Offerte", qr: null }),
      company,
      "de-CH",
      undefined
    );
    const { numPages } = await extractText(buf);
    expect(numPages).toBe(1);
  });

  const extended = {
    contactInsteadOfCompany: false,
    company: "Muster AG",
    contactPerson: "Anna Beispiel",
    street: "Hauptstrasse",
    houseNumber: "5",
    zipCode: "8001",
    city: "Zürich",
    country: "CH",
    customerNumber: 1042,
    uid: "CHE-116.281.710",
    billingName: "Muster AG, Buchhaltung",
    billingStreet: "Postfach",
    billingZipCode: "3000",
    billingCity: "Bern",
    billingCountry: "CH",
  };

  it("addresses an invoice to the billing address with UID and customer number", async () => {
    const buf = await generateDocumentPdf(baseDoc({ customer: extended }), company, "de-CH", undefined);
    const text = (await extractText(buf)).pageText.join(" ");
    expect(text).toContain("Muster AG, Buchhaltung");
    expect(text).toContain("Postfach");
    expect(text).toContain("3000 Bern");
    expect(text).toContain("UID: CHE-116.281.710");
    expect(text).toContain("Kunden-Nr.:");
    expect(text).toContain("1042");
    expect(text).not.toContain("Hauptstrasse");
  });

  it("addresses a quote to the customer address without UID but with customer number", async () => {
    const buf = await generateDocumentPdf(
      baseDoc({ kind: "quote", title: "Offerte", customer: extended }),
      company,
      "de-CH",
      undefined
    );
    const text = (await extractText(buf)).pageText.join(" ");
    expect(text).toContain("Hauptstrasse 5");
    expect(text).toContain("8001 Zürich");
    expect(text).not.toContain("Postfach");
    expect(text).not.toContain("UID:");
    expect(text).toContain("1042");
  });

  it("omits Kunden-Nr. and UID for customers without them", async () => {
    const buf = await generateDocumentPdf(baseDoc(), company, "de-CH", undefined);
    const text = (await extractText(buf)).pageText.join(" ");
    expect(text).not.toContain("Kunden-Nr.");
    expect(text).not.toContain("UID:");
  });

  it("appends a separate Swiss QR bill page when qr data is present", async () => {
    const qr = buildQrBillData({
      invoice: { documentNumber: "I-26010001", totalAmount: 100 },
      company: {
        companyName: "Firma AG",
        companyHolderName: "Inhaber",
        companyStreet: "Bahnhofstrasse", companyHouseNumber: "1",
        companyZip: "8000",
        companyCity: "Zürich",
        companyIBAN: "CH9300762011623852957",
        useHolderNameOnQR: false,
      },
      customer: {
        company: "Muster AG",
        contactPerson: "Anna Beispiel",
        contactInsteadOfCompany: false,
        street: "Weg",
        houseNumber: "1",
        country: "CH",
        zipCode: "8000",
        city: "Zürich",
      },
    });
    expect(qr).not.toBeNull();

    const buf = await generateDocumentPdf(baseDoc({ qr }), company, "de-CH", undefined);
    const { numPages, pageText } = await extractText(buf);

    expect(numPages).toBe(2);
    // swissqrbill renders the German payment-slip headings on the appended page.
    expect(pageText[1]).toContain("Zahlteil");
    expect(pageText[1]).toContain("Empfangsschein");
  });

  it("breaks the items table onto a new page once it overflows the first", async () => {
    const items: RenderItem[] = Array.from({ length: 40 }, (_, i) => ({
      name: `Position ${i + 1}`,
      description: "Eine etwas längere Beschreibung, die Platz braucht.",
      unit: "Hour" as const,
      quantity: 1,
      unitPrice: 10,
      totalAmount: 10,
    }));
    const buf = await generateDocumentPdf(
      baseDoc({ items, totalAmount: 400 }),
      company,
      "de-CH",
      undefined
    );
    const { numPages } = await extractText(buf);
    expect(numPages).toBeGreaterThan(1);
  });

  it("renders the discount lines when discountPercent is set", async () => {
    const buf = await generateDocumentPdf(
      baseDoc({ discountPercent: 10, totalAmount: 90 }),
      company,
      "de-CH",
      undefined
    );
    const { pageText } = await extractText(buf);
    expect(pageText[0]).toContain("Rabatt");
    expect(pageText[0]).toContain("Zwischensumme");
    expect(pageText[0]).not.toContain("Rundung");
  });

  it("shows the discount and the rounding on separate lines", async () => {
    // 99.99 - 12.5 % = 87.49 (discount 12.50), rounded to 87.50 (rounding 0.01)
    const buf = await generateDocumentPdf(
      baseDoc({
        discountPercent: 12.5,
        totalAmount: 87.5,
        items: [{ name: "Pos 1", description: null, unit: "Hour", quantity: 1, unitPrice: 99.99, totalAmount: 99.99 }],
      }),
      company,
      "de-CH",
      undefined
    );
    const { pageText } = await extractText(buf);
    expect(pageText[0]).toContain("Rabatt (12.5");
    expect(pageText[0]).toContain("- CHF 12.50");
    expect(pageText[0]).toContain("Rundung");
    expect(pageText[0]).toContain("CHF 0.01");
    expect(pageText[0]).toContain("CHF 87.50");
  });

  it("prints a unit price with more than two decimals in full, amounts with two", async () => {
    const buf = await generateDocumentPdf(
      baseDoc({
        totalAmount: 1245.85,
        items: [
          { name: "Strom", description: null, unit: "KilowattHour", quantity: 4610, unitPrice: 0.27025, totalAmount: 1245.85 },
        ],
      }),
      company,
      "de-CH",
      undefined
    );
    const { pageText } = await extractText(buf);
    expect(pageText[0]).toContain("kWh");
    expect(pageText[0]).toContain("CHF 0.27025");
    expect(pageText[0]).toMatch(/CHF 1.245\.85/);
  });

  it("shows a rounding line without discount and marks a downward rounding", async () => {
    const buf = await generateDocumentPdf(
      baseDoc({
        totalAmount: 100,
        items: [{ name: "Pos 1", description: null, unit: "Hour", quantity: 1, unitPrice: 100.02, totalAmount: 100.02 }],
      }),
      company,
      "de-CH",
      undefined
    );
    const { pageText } = await extractText(buf);
    expect(pageText[0]).toContain("Zwischensumme");
    expect(pageText[0]).not.toContain("Rabatt");
    expect(pageText[0]).toContain("Rundung");
    expect(pageText[0]).toContain("- CHF 0.02");
  });

  it("prints a credit note's discount without a double minus and no phantom rounding", async () => {
    // Invoice 100.05 - 10 % = 90.05; the credit note stores the mirrored amounts.
    const buf = await generateDocumentPdf(
      baseDoc({
        discountPercent: 10,
        totalAmount: -90.05,
        items: [{ name: "Pos 1", description: null, unit: "Hour", quantity: -1, unitPrice: 100.05, totalAmount: -100.05 }],
      }),
      company,
      "de-CH",
      undefined
    );
    const { pageText } = await extractText(buf);
    expect(pageText[0]).toContain("Rabatt (10");
    expect(pageText[0]).toContain("- CHF 10.00");
    expect(pageText[0]).not.toContain("CHF -10.0");
    expect(pageText[0]).not.toContain("Rundung");
  });
});

describe("draft watermark", () => {
  it("draws no ENTWURF watermark on a numbered document", async () => {
    const buf = await generateDocumentPdf(baseDoc(), company, "de-CH", undefined);
    const { pageText } = await extractText(buf);
    expect(pageText[0]).not.toContain("ENTWURF");
  });

  it("draws the ENTWURF watermark without adding pages", async () => {
    const buf = await generateDocumentPdf(
      baseDoc({ draft: true, documentNumber: "Entwurf" }),
      company,
      "de-CH",
      undefined
    );
    const { numPages, pageText } = await extractText(buf);
    expect(numPages).toBe(1);
    expect(pageText[0]).toContain("ENTWURF");
  });

  it("repeats the watermark on every page of a multi-page draft", async () => {
    const items: RenderItem[] = Array.from({ length: 40 }, (_, i) => ({
      name: `Position ${i + 1}`,
      description: "Eine etwas längere Beschreibung, die Platz braucht.",
      unit: "Hour" as const,
      quantity: 1,
      unitPrice: 10,
      totalAmount: 10,
    }));
    const buf = await generateDocumentPdf(
      baseDoc({ draft: true, documentNumber: "Entwurf", items, totalAmount: 400 }),
      company,
      "de-CH",
      undefined
    );
    const { numPages, pageText } = await extractText(buf);
    expect(numPages).toBeGreaterThan(1);
    for (const t of pageText) expect(t).toContain("ENTWURF");
  });
});

describe("generateInvoicePdf drafts", () => {
  const decimal = (n: number) => n as unknown as import("@prisma/client").Prisma.Decimal;
  const invoiceFor = (documentNumber: string | null, overrides: Record<string, unknown> = {}) =>
    ({
      id: 5,
      customerId: 1,
      documentNumber,
      date: new Date("2026-01-01"),
      dueDate: new Date("2026-01-31"),
      version: 1,
      state: "Draft",
      totalAmount: decimal(100),
      discountPercent: decimal(0),
      customUserText: null,
      customer: {
        customerId: 1,
        company: "Muster AG",
        contactPerson: "Anna Beispiel",
        street: "Weg",
        houseNumber: "1",
        country: "CH",
        zipCode: "8000",
        city: "Zürich",
        contactInsteadOfCompany: false,
      },
      items: [
        {
          id: 1,
          name: "Pos 1",
          description: null,
          unit: "Hour",
          unitPrice: decimal(100),
          quantity: decimal(1),
          discountPercent: decimal(0),
          totalAmount: decimal(100),
        },
      ],
      ...overrides,
    }) as never;
  const settings = {
    companyInfo: {
      companyName: "Firma AG",
      companyHolderName: "Inhaber",
      companyStreet: "Bahnhofstrasse",
      companyHouseNumber: "1",
      companyZip: "8000",
      companyCity: "Zürich",
      companyIBAN: "CH9300762011623852957",
    },
    numberFormat: "de-CH",
    pdfTheme: null,
    useHolderNameOnQR: false,
  } as never;

  it("prints the selected sender profile instead of the company data, with the QR creditor unchanged", async () => {
    const profile = { companyName: "Atelier Erika", companyHolderName: null, companyEmail: null, companyPhone: null, logo: null };
    const buf = await generateInvoicePdf(invoiceFor("I-26010001", { senderProfile: profile }), settings);
    const { pageText } = await extractText(buf);
    expect(pageText[0]).toContain("Atelier Erika");
    expect(pageText[0]).not.toContain("Firma AG");
    // Holder name is not filled in the profile, so the company's one stays.
    expect(pageText[0]).toContain("Inhaber");
    // The QR creditor is the account holder, never the profile.
    expect(pageText[1]).toContain("Firma AG");
    expect(pageText[1]).not.toContain("Atelier Erika");
  });

  it("uses the company data when the profile is empty", async () => {
    const profile = { companyName: null, companyHolderName: null, companyEmail: null, companyPhone: null, logo: null };
    const { pageText } = await extractText(await generateInvoicePdf(invoiceFor(null, { senderProfile: profile }), settings));
    expect(pageText[0]).toContain("Firma AG");
  });

  it("renders an unnumbered invoice as watermarked draft without QR page", async () => {
    const buf = await generateInvoicePdf(invoiceFor(null), settings);
    const { numPages, pageText } = await extractText(buf);
    expect(numPages).toBe(1);
    expect(pageText[0]).toContain("ENTWURF");
    expect(pageText[0]).toContain("Entwurf");
    expect(pageText[0]).not.toContain("Zahlteil");
  });

  it("renders a numbered invoice with QR page and no watermark", async () => {
    const buf = await generateInvoicePdf(invoiceFor("I-26010001"), settings);
    const { numPages, pageText } = await extractText(buf);
    expect(numPages).toBe(2);
    expect(pageText[0]).not.toContain("ENTWURF");
    expect(pageText[1]).toContain("Zahlteil");
  });

  it("leaves out the QR page of an invoice paid on issue and prints the payment date instead", async () => {
    const paid = invoiceFor("I-26010001", {
      state: "Paid",
      paidDate: new Date("2026-01-15T00:00:00Z"),
      paidOnIssue: true,
    });
    const { numPages, pageText } = await extractText(await generateInvoicePdf(paid, settings));
    expect(numPages).toBe(1);
    expect(pageText[0]).toContain("Betrag am 15.01.2026 dankend erhalten.");
    expect(pageText[0]).not.toContain("Zahlbar bis");
    expect(pageText[0]).not.toContain("Zahlteil");
  });

  it("keeps the QR page of an invoice paid after it was issued, so it matches the sent PDF", async () => {
    const paidLater = invoiceFor("I-26010001", {
      state: "Paid",
      paidDate: new Date("2026-01-15T00:00:00Z"),
      paidOnIssue: false,
    });
    const { numPages, pageText } = await extractText(await generateInvoicePdf(paidLater, settings));
    expect(numPages).toBe(2);
    expect(pageText[0]).toContain("Zahlbar bis");
    expect(pageText[0]).not.toContain("dankend erhalten");
  });

  it("keeps the QR page of a partially paid invoice", async () => {
    const partial = invoiceFor("I-26010001", { state: "PartiallyPaid", paidDate: null });
    const { numPages, pageText } = await extractText(await generateInvoicePdf(partial, settings));
    expect(numPages).toBe(2);
    expect(pageText[0]).toContain("Zahlbar bis");
    expect(pageText[0]).not.toContain("dankend erhalten");
  });

  it("tells on the draft that the QR slip is added when sending", async () => {
    const { pageText } = await extractText(await generateInvoicePdf(invoiceFor(null), settings));
    expect(pageText.join(" ")).toContain("QR-Einzahlungsschein wird beim Senden angefügt");
  });

  it("tells on the draft that the QR slip is missing without an IBAN", async () => {
    const noIban = { ...(settings as object), companyInfo: { ...(settings as { companyInfo: object }).companyInfo, companyIBAN: null } } as never;
    const { pageText } = await extractText(await generateInvoicePdf(invoiceFor(null), noIban));
    expect(pageText.join(" ")).toContain("keine IBAN hinterlegt");
  });

  it("prints the stored total and a Rundung line when it differs from the items", async () => {
    // items add up to 100.00, the stored (5-Rappen rounded) total is 100.05
    const buf = await generateInvoicePdf(invoiceFor(null, { totalAmount: decimal(100.05) }), settings);
    const { pageText } = await extractText(buf);
    expect(pageText[0]).toContain("Rundung");
    expect(pageText[0]).toContain("100.05");
  });

  it("prints no Rundung line when the total matches the items", async () => {
    const buf = await generateInvoicePdf(invoiceFor(null), settings);
    const { pageText } = await extractText(buf);
    expect(pageText[0]).not.toContain("Rundung");
    expect(pageText[0]).not.toContain("Zwischensumme");
  });
});

describe("generateQuotePdf", () => {
  const decimal = (n: number) => n as unknown as import("@prisma/client").Prisma.Decimal;
  const quoteSettings = {
    companyInfo: { companyName: "Firma AG", companyHolderName: "Inhaber" },
    numberFormat: "de-CH",
    pdfTheme: null,
  } as never;
  const quoteWith = (closingText: string | null) =>
      ({
        closingText,
        id: 1,
        customerId: 1,
        documentNumber: "O-26010001",
        date: new Date("2026-01-01"),
        validUntil: new Date("2026-01-31"),
        version: 1,
        state: "Draft",
        totalAmount: decimal(90),
        discountPercent: decimal(10),
        customUserText: null,
        customer: {
          customerId: 1,
          company: "Muster AG",
          contactPerson: "Anna Beispiel",
          street: "Weg",
        houseNumber: "1",
        country: "CH",
          zipCode: "8000",
          city: "Zürich",
          email: "anna@muster.ch",
          phone: null,
          contactInsteadOfCompany: false,
          archivedAt: null,
          customerNumber: null,
          uid: null,
          billingName: null,
          billingStreet: null,
          billingHouseNumber: null,
          billingZipCode: null,
          billingCity: null,
          billingCountry: null,
          billingEmail: null,
          paymentTermDays: null,
        },
        items: [
          {
            id: 1,
            invoiceId: null,
            quoteId: 1,
            name: "Pos 1",
            description: null,
            unit: "Hour",
            unitPrice: decimal(100),
            quantity: decimal(1),
            discountPercent: decimal(0),
            totalAmount: decimal(100),
            customText: null,
            categoryId: null,
          },
        ],
      }) as never;

  it("renders the document-level discount stored on the quote", async () => {
    const buf = await generateQuotePdf(quoteWith(null), quoteSettings);
    const { pageText } = await extractText(buf);
    expect(pageText[0]).toContain("Zwischensumme");
    expect(pageText[0]).toContain("Rabatt (10");
  });

  it("prints the closing text of the quote above the salutation", async () => {
    const buf = await generateQuotePdf(quoteWith("Es würde uns freuen, diesen Auftrag durchzuführen."), quoteSettings);
    const text = (await extractText(buf)).pageText[0];
    expect(text).toContain("Es würde uns freuen");
    expect(text.indexOf("Es würde uns freuen")).toBeLessThan(text.indexOf("Freundliche"));
  });

  it("prints no closing text when the quote has none", async () => {
    const buf = await generateQuotePdf(quoteWith(null), quoteSettings);
    expect((await extractText(buf)).pageText[0]).not.toContain("Es würde uns freuen");
  });
});

describe("generateDocumentPdf window envelope", () => {
  const MM = 72 / 25.4;

  // Position (pt from the left / from the top) of the first text item containing `needle` on page 1.
  async function positionOf(buf: Buffer, needle: string): Promise<{ x: number; top: number }> {
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), standardFontDataUrl }).promise;
    const page = await doc.getPage(1);
    const { height } = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const item = content.items.find((it) => "str" in it && it.str.includes(needle));
    if (!item || !("transform" in item)) throw new Error(`"${needle}" not found`);
    return { x: item.transform[4], top: height - item.transform[5] };
  }

  async function render(addressWindow: "none" | "left" | "right") {
    return generateDocumentPdf(baseDoc(), company, "de-CH", { addressWindow });
  }

  it("pins the address 20 mm from the left for a left window", async () => {
    const pos = await positionOf(await render("left"), "Muster AG");
    expect(pos.x).toBeCloseTo(20 * MM, 0);
    expect(pos.top).toBeGreaterThan(50 * MM);
    expect(pos.top).toBeLessThan(60 * MM);
  });

  it("pins the address 118 mm from the left for a right window", async () => {
    const pos = await positionOf(await render("right"), "Muster AG");
    expect(pos.x).toBeCloseTo(118 * MM, 0);
    expect(pos.top).toBeLessThan(60 * MM);
  });

  it("keeps logo position and sender side independent of the window", async () => {
    for (const addressWindow of ["left", "right"] as const) {
      const logoLeft = await generateDocumentPdf(baseDoc(), company, "de-CH", { addressWindow });
      expect((await positionOf(logoLeft, "Firma AG")).x).toBeGreaterThanOrEqual(118 * MM);
      const logoRight = await generateDocumentPdf(baseDoc(), company, "de-CH", {
        addressWindow,
        logoPosition: "right",
      });
      expect((await positionOf(logoRight, "Firma AG")).x).toBeLessThan(118 * MM);
      // the address does not depend on the logo position
      const addr = await positionOf(logoRight, "Muster AG");
      expect(addr.x).toBeCloseTo((addressWindow === "left" ? 20 : 118) * MM, 0);
    }
  });

  it("keeps the legacy flow layout without a window", async () => {
    const pos = await positionOf(await render("none"), "Muster AG");
    expect(pos.x).toBeCloseTo(40, 0);
    // legacy: address starts below the 90 pt logo box (40 + 90 + 15), then one text line down
    expect(pos.top).toBeGreaterThan(150);
    expect(pos.top).toBeLessThan(160);
  });

  // Boxes (pt, origin top left) of all images on page 1, from the operator list.
  async function imageBoxes(buf: Buffer) {
    const { OPS } = pdfjsLib;
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), standardFontDataUrl }).promise;
    const page = await doc.getPage(1);
    const { height } = page.getViewport({ scale: 1 });
    const { fnArray, argsArray } = await page.getOperatorList();
    type M = number[];
    const mul = (m1: M, m2: M): M => [
      m1[0] * m2[0] + m1[2] * m2[1],
      m1[1] * m2[0] + m1[3] * m2[1],
      m1[0] * m2[2] + m1[2] * m2[3],
      m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
      m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
    ];
    let ctm: M = [1, 0, 0, 1, 0, 0];
    const stack: M[] = [];
    const boxes: { x0: number; x1: number; top: number; bottom: number }[] = [];
    fnArray.forEach((fn, i) => {
      if (fn === OPS.save) stack.push(ctm);
      else if (fn === OPS.restore) ctm = stack.pop() ?? ctm;
      else if (fn === OPS.transform) ctm = mul(ctm, argsArray[i] as M);
      else if (fn === OPS.paintImageXObject) {
        const xs = [ctm[4], ctm[0] + ctm[4], ctm[2] + ctm[4], ctm[0] + ctm[2] + ctm[4]];
        const ys = [ctm[5], ctm[1] + ctm[5], ctm[3] + ctm[5], ctm[1] + ctm[3] + ctm[5]];
        boxes.push({
          x0: Math.min(...xs),
          x1: Math.max(...xs),
          top: height - Math.max(...ys),
          bottom: height - Math.min(...ys),
        });
      }
    });
    return boxes;
  }

  const bigLogo = () =>
    sharp({ create: { width: 400, height: 400, channels: 3, background: "#3366cc" } })
      .png()
      .toBuffer();

  it("shrinks a logo on the window's side so it stays above the window", async () => {
    const logo = await bigLogo();
    for (const [addressWindow, logoPosition] of [
      ["left", "left"],
      ["right", "right"],
    ] as const) {
      const buf = await generateDocumentPdf(baseDoc(), { ...company, companyLogo: logo }, "de-CH", {
        addressWindow,
        logoPosition,
        logoMaxSize: 160,
        margin: 70,
      });
      const [box] = await imageBoxes(buf);
      expect(box.bottom).toBeLessThanOrEqual(50 * MM - 10 + 0.5);
      expect(box.bottom - box.top).toBeGreaterThan(40);
      const pos = await positionOf(buf, "Muster AG");
      expect(pos.x).toBeCloseTo((addressWindow === "left" ? 20 : 118) * MM, 0);
      expect((await extractText(buf)).numPages).toBe(1);
    }
  });

  it("keeps the full logo size on the side away from the window", async () => {
    const logo = await bigLogo();
    for (const [addressWindow, logoPosition] of [
      ["left", "right"],
      ["right", "left"],
    ] as const) {
      const buf = await generateDocumentPdf(baseDoc(), { ...company, companyLogo: logo }, "de-CH", {
        addressWindow,
        logoPosition,
        logoMaxSize: 160,
      });
      const [box] = await imageBoxes(buf);
      expect(box.bottom - box.top).toBeCloseTo(160, 0);
    }
  });

  it("leaves out sender lines that would reach into the window", async () => {
    // margin 70 leaves ~62 pt above the window, room for about five 12 pt lines
    const full = {
      companyName: "Firma AG",
      companyHolderName: "Inhaber",
      companyStreet: "Strasse",
      companyHouseNumber: "5",
      companyZip: "3000",
      companyCity: "Bern",
      companyCountry: "DE",
      companyPhone: "031 000 00 00",
      companyEmail: "a@b.ch",
    };
    const overlapping = await generateDocumentPdf(baseDoc(), full, "de-CH", {
      addressWindow: "right",
      margin: 70,
    });
    expect((await extractText(overlapping)).pageText[0]).not.toContain("a@b.ch");
    // the other side has no window, so nothing is left out
    const free = await generateDocumentPdf(baseDoc(), full, "de-CH", {
      addressWindow: "left",
      margin: 70,
    });
    expect((await extractText(free)).pageText[0]).toContain("a@b.ch");
  });

  it("wraps a very long sender name inside its column", async () => {
    const longName = "Sehr Lange Treuhand und Beratungs Gesellschaft fuer Kleinunternehmen und Gewerbe AG";
    for (const addressWindow of ["left", "right"] as const) {
      for (const logoPosition of ["left", "right"] as const) {
        const buf = await generateDocumentPdf(
          baseDoc(),
          { companyName: longName, companyHolderName: "Inhaber" },
          "de-CH",
          { addressWindow, logoPosition }
        );
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), standardFontDataUrl }).promise;
        const page = await doc.getPage(1);
        const { width } = page.getViewport({ scale: 1 });
        const items = (await page.getTextContent()).items.filter(
          (it) => "str" in it && it.str.trim() && longName.includes(it.str.trim())
        );
        expect(items.length).toBeGreaterThan(1); // wrapped over several lines
        for (const it of items) {
          if (!("transform" in it)) continue;
          if (logoPosition === "left") {
            expect(it.transform[4]).toBeGreaterThanOrEqual(118 * MM - 0.5);
            expect(it.transform[4] + it.width).toBeLessThanOrEqual(width - 40 + 0.5);
          } else {
            expect(it.transform[4] + it.width).toBeLessThanOrEqual(118 * MM - 20);
          }
        }
      }
    }
  });

  it("still renders a single page with title and total", async () => {
    const { numPages, pageText } = await extractText(await render("right"));
    expect(numPages).toBe(1);
    expect(pageText[0]).toContain("Rechnung");
    expect(pageText[0]).toContain("100.00");
  });
});
