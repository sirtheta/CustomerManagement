import PDFDocument from "pdfkit";
import { SwissQRBill } from "swissqrbill/pdf";
import sharp from "sharp";
import type { QrBillData } from "@/lib/pdf/qrbill-helpers";
import { detectImageMime } from "@/lib/file-validation";
import logger from "@/lib/logger";
import { countryName, formatCityLine, formatStreetLine } from "@/lib/address";
import { DEFAULT_THEME, resolveTheme, type PdfTheme } from "@/lib/pdf/theme";
import { applyFonts } from "@/lib/pdf/fonts";
import { Prisma } from "@prisma/client";
import type { Customer, Unit } from "@prisma/client";
import { splitTotals } from "@/lib/calculations";
import { vatItemLabel, vatLineText, type VatCode, type VatLine } from "@/lib/vat";
import { UNIT_PDF_LABELS } from "@/lib/units";
import { UNIT_PRICE_MAX_DECIMALS } from "@/lib/utils";
import { billingRecipient, customerRecipient, type BillingFields } from "@/lib/customer-billing";

const log = logger.child({ module: "pdf" });

// ── Fixed page geometry (A4) ──────────────────────────────────────────────
const PAGE_W = 595.28;
const PAGE_H = 841.89;

// Window envelope address field (Swiss letter layout, A4 folded for C5 or C6/5):
// 50 mm from the top, 20 mm from the left or 118 mm from the left, 85 mm wide.
const MM = 72 / 25.4;
const WINDOW_TOP = 50 * MM;
const WINDOW_LEFT_X = 20 * MM;
const WINDOW_RIGHT_X = 118 * MM;
const WINDOW_W = 85 * MM;
// Clearance kept between logo/sender and the window on the window's side.
const WINDOW_GAP = 10;

const TEXT_COLOR = "#000000";

// Document-type-agnostic shape consumed by the renderer. Invoice/quote wrappers
// map their models onto this and supply the type-specific labels + optional QR.
export type RenderDoc = {
  kind: "invoice" | "quote" | "reminder";
  title: string; // "Rechnung" | "Offerte"
  documentNumber: string;
  numberLabel: string; // "Rechnungs-Nr.:" | "Offerten-Nr.:"
  date: Date | string;
  dueDate: Date | string | null; // dueDate for invoices, validUntil for quotes; null for credit notes
  referenceLine?: string; // e.g. "Zu Rechnung R-…" (credit notes)
  dueLabel: string; // "Fälligkeit:" | "Gültig bis:"
  closingNoteLabel: string; // "Zahlbar bis:" | "Gültig bis:"
  /** Invoice paid on issue (`paidInFullDate`): replaces the "Zahlbar bis" line by a thank-you with this date (no QR slip then). */
  paidOn?: Date | string | null;
  /** Subject line ("Thema"), printed bold under the document details. */
  topic?: string | null;
  customUserText: string | null;
  /** Quotes only: free text printed right above the closing salutation. */
  closingText?: string | null;
  discountPercent?: Numeric;
  totalAmount: number;
  customer: Pick<
    Customer,
    | "contactInsteadOfCompany"
    | "company"
    | "contactPerson"
    | "street"
    | "houseNumber"
    | "zipCode"
    | "city"
    | "country"
  > &
    BillingFields;
  items: RenderItem[];
  /** Prebuilt Swiss QR bill data; null skips the QR page (always null for quotes). */
  qr: QrBillData | null;
  /** True for an unnumbered draft: renders a diagonal "ENTWURF" watermark. */
  draft: boolean;
  /** Draft only: a note near the end of the page, e.g. that the QR slip is added when sending. */
  draftNote?: string;
  /** Reminder only: replaces the items table by label/amount rows (CHF). */
  amountLines?: { label: string; amount: number }[];
  /** Reminder only: one line printed under the document details, e.g. the days overdue. */
  overdueNote?: string;
  /** Only documents with VAT: number in the sender, service period, rate per item and totals per rate. */
  vat?: { number: string; lines: VatLine[]; serviceFrom: Date | null; serviceTo: Date | null };
};

// Accepts both Prisma Decimal (real documents) and plain numbers (preview samples).
type Numeric = number | Prisma.Decimal;

export type RenderItem = {
  name: string;
  description: string | null;
  unit: Unit;
  quantity: Numeric;
  unitPrice: Numeric;
  totalAmount: Numeric;
  discountPercent?: Numeric;
  vatCode?: VatCode | null;
  vatPercent?: Numeric | null;
};

export type CompanyInfoForPdf = {
  companyName?: string | null;
  companyHolderName?: string | null;
  companyStreet?: string | null;
  companyHouseNumber?: string | null;
  companyZip?: string | null;
  companyCity?: string | null;
  companyCountry?: string | null;
  companyEmail?: string | null;
  companyPhone?: string | null;
  companyLogo?: Uint8Array | Buffer | null;
};

// Domestic addresses omit the country line; foreign ones print the country name.
function foreignCountryLine(code?: string | null): string | null {
  return code && code !== "CH" ? countryName(code) : null;
}

function fmt(n: number, locale: string, maxDecimals = 2) {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDecimals,
  }).format(n);
}

function fmtDate(d: Date | string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(d));
}

function clean(s: string | null | undefined): string {
  return (s ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
}

/**
 * Rows above the gross total of a document with VAT, from the stored lines only: the discount is
 * what separates the items from the net, the rounding what separates net plus tax from the total.
 */
function vatTotalRows(
  lines: VatLine[],
  subtotal: number,
  discountPercent: number,
  totalAmount: number,
  locale: string
): [label: string, amount: string | null][] {
  const chf = (rappen: number) => `CHF ${fmt(rappen / 100, locale)}`;
  const net = lines.reduce((sum, line) => sum + line.netRappen, 0);
  const tax = lines.reduce((sum, line) => sum + line.vatRappen, 0);
  const subtotalRappen = Math.round(subtotal * 100);
  const rounding = Math.round(totalAmount * 100) - net - tax;

  const rows: [string, string | null][] = [];
  if (discountPercent > 0) {
    rows.push(["Zwischensumme", chf(subtotalRappen)]);
    // Negative on a credit note; the line already reads as a deduction.
    rows.push([`Rabatt (${fmt(discountPercent, locale)} %)`, `- ${chf(Math.abs(subtotalRappen - net))}`]);
  }
  rows.push(["Total exkl. MWST", chf(net)]);
  for (const line of lines) {
    const { text, taxed } = vatLineText(line, (amount) => `CHF ${fmt(amount, locale)}`);
    rows.push([text, taxed ? chf(line.vatRappen) : null]);
  }
  if (rounding !== 0) rows.push(["Rundung", `${rounding < 0 ? "- " : ""}${chf(Math.abs(rounding))}`]);
  return rows;
}

/**
 * Render an invoice or quote PDF. `theme` is the resolved styling layer; pass
 * DEFAULT_THEME for the legacy look. The Swiss QR bill (doc.qr) is never themed.
 */
export async function generateDocumentPdf(
  doc: RenderDoc,
  company: CompanyInfoForPdf,
  locale: string,
  rawTheme: unknown
): Promise<Buffer> {
  const theme: PdfTheme = resolveTheme(rawTheme);

  // Derived metrics
  const MARGIN = theme.margin;
  const LINE_MARGIN = Math.max(0, MARGIN - 5);
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const BASE = theme.baseFontSize;
  const SMALL = BASE - 1;
  const TITLE = BASE + 8;
  const TOTAL = BASE + 1;
  const LINE_HEIGHT = BASE + 2;
  const TABLE_ROW_H = BASE * 2;
  const ACCENT = theme.accentColor;
  const showVatColumn = doc.vat !== undefined && doc.kind !== "reminder";
  // The rate takes most of its width from the other number columns, the rest from the description.
  const COL_W = showVatColumn
    ? { desc: CONTENT_W - 330, qty: 55, unit: 50, price: 90, vat: 45, total: 90 }
    : { desc: CONTENT_W - 300, qty: 65, unit: 55, price: 90, vat: 0, total: 90 };

  // Pre-convert logo to PNG/JPEG before entering the sync PDFDocument callback.
  // pdfkit only supports PNG and JPEG; sharp handles BMP, TIFF, WebP, etc.
  let logoBuffer: Buffer | null = null;
  if (company.companyLogo) {
    try {
      const raw = Buffer.from(company.companyLogo);
      logoBuffer = detectImageMime(raw) ? raw : await sharp(raw).png().toBuffer();
    } catch (e) {
      log.error({ documentNumber: doc.documentNumber, err: e }, "logo conversion failed");
    }
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const pdf = new PDFDocument({
      size: "A4",
      margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
      autoFirstPage: true,
      info: {
        Title: `${doc.title} ${doc.documentNumber}`,
        Author: company.companyName ?? "",
      },
    });

    pdf.on("data", (c: Buffer) => chunks.push(c));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);

    // Register the selected font family (embedded fonts attach to this doc).
    const { regular: FONT, bold: BOLD } = applyFonts(pdf, theme.fontFamily);

    // Diagonal "ENTWURF" watermark, painted first on every page so content sits on top.
    const drawWatermark = () => {
      if (!doc.draft) return;
      pdf.save();
      pdf.rotate(-45, { origin: [PAGE_W / 2, PAGE_H / 2] });
      pdf.font(BOLD).fontSize(96).fillColor("#cccccc").fillOpacity(0.35);
      pdf.text("ENTWURF", 0, PAGE_H / 2 - 40, { width: PAGE_W, align: "center", lineBreak: false });
      pdf.restore();
      // save/restore does not cover font state; reset to the body defaults.
      pdf.font(FONT).fontSize(BASE).fillOpacity(1).fillColor(TEXT_COLOR);
    };
    drawWatermark();
    pdf.on("pageAdded", drawWatermark);

    // Draw a horizontal rule in the accent color.
    const rule = (y: number, width = 0.5) => {
      pdf.moveTo(LINE_MARGIN, y).lineTo(PAGE_W - LINE_MARGIN, y).lineWidth(width).stroke(ACCENT);
    };

    const customer = doc.customer;
    let y = MARGIN;

    const vatNumberLine = doc.vat ? `${doc.vat.number} MWST` : null;
    const companyLines = [
      company.companyName,
      // Mandatory on a document with VAT, so it must not be among the lines left out above a window.
      company.companyName ? vatNumberLine : null,
      company.companyHolderName,
      company.companyName ? null : vatNumberLine,
      formatStreetLine(company.companyStreet, company.companyHouseNumber),
      formatCityLine(company.companyZip, company.companyCity),
      foreignCountryLine(company.companyCountry),
      null,
      theme.showPhone && company.companyPhone ? `Tel. ${company.companyPhone}` : null,
      theme.showEmail ? company.companyEmail : null,
    ].filter(Boolean) as string[];

    // Invoices, credit notes and reminders go to the billing address; quotes always to the customer.
    const recipient = doc.kind === "quote" ? customerRecipient(customer) : billingRecipient(customer);
    const addrLines = [
      recipient.name,
      recipient.contactLine,
      formatStreetLine(recipient.street, recipient.houseNumber),
      formatCityLine(recipient.zipCode, recipient.city),
      foreignCountryLine(recipient.country),
      recipient.uid ? `UID: ${recipient.uid}` : null,
    ].filter(Boolean) as string[];

    if (theme.addressWindow === "none") {
      // ── Logo ──────────────────────────────────────────────────────────
      if (logoBuffer) {
        const lx =
          theme.logoPosition === "right" ? PAGE_W - MARGIN - theme.logoMaxSize : MARGIN;
        pdf.image(logoBuffer, lx, y, { fit: [theme.logoMaxSize, theme.logoMaxSize] });
      }

      // ── Company info ──────────────────────────────────────────────────
      // Aligns opposite the logo so the two never collide.
      const companyAlign = theme.logoPosition === "right" ? "left" : "right";
      pdf.font(FONT).fontSize(SMALL).fillColor(TEXT_COLOR);
      companyLines.forEach((line, i) => {
        pdf.text(line, MARGIN, y + i * LINE_HEIGHT, { width: CONTENT_W, align: companyAlign });
      });
      y += Math.max(theme.logoMaxSize + 15, companyLines.length * LINE_HEIGHT + 15);

      // ── Customer address ──────────────────────────────────────────────
      pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
      addrLines.forEach((line, i) => {
        pdf.text(line, MARGIN, y + i * LINE_HEIGHT);
      });
      y += addrLines.length * LINE_HEIGHT + 50;
    } else {
      // ── Window envelope: address pinned, logo and sender keep their sides ──
      // The address sits at a fixed spot (also with another margin), so it shows through
      // the window of an A4 sheet folded in half or in thirds. Logo and sender stay where
      // the logo position puts them (logo on one side, sender in the other column); only
      // the one on the window's side has to end above the window.
      const windowRight = theme.addressWindow === "right";
      const logoRight = theme.logoPosition === "right";
      const addrX = windowRight ? WINDOW_RIGHT_X : WINDOW_LEFT_X;
      const addrW = windowRight ? PAGE_W - MARGIN - WINDOW_RIGHT_X : WINDOW_W;
      const aboveWindow = WINDOW_TOP - WINDOW_GAP;

      // ── Logo ──────────────────────────────────────────────────────────
      // Shrunk only if it would reach into the window.
      const logoSize =
        logoRight === windowRight
          ? Math.min(theme.logoMaxSize, aboveWindow - MARGIN)
          : theme.logoMaxSize;
      if (logoBuffer) {
        const lx = logoRight ? PAGE_W - MARGIN - logoSize : MARGIN;
        pdf.image(logoBuffer, lx, y, { fit: [logoSize, logoSize] });
      }

      // ── Company info ──────────────────────────────────────────────────
      // A fixed column opposite the logo; long lines wrap inside it. On the window's
      // side, lines that would no longer fit above the window are left out.
      const senderRight = !logoRight;
      const senderX = senderRight ? WINDOW_RIGHT_X : MARGIN;
      const senderW = senderRight ? PAGE_W - MARGIN - WINDOW_RIGHT_X : WINDOW_RIGHT_X - 20 - MARGIN;
      const senderLimit = senderRight === windowRight ? aboveWindow : Infinity;
      let senderY = y;
      pdf.font(FONT).fontSize(SMALL).fillColor(TEXT_COLOR);
      for (const line of companyLines) {
        const h = Math.max(LINE_HEIGHT, pdf.heightOfString(line, { width: senderW }));
        if (senderY + h > senderLimit) break;
        pdf.text(line, senderX, senderY, { width: senderW, align: senderRight ? "right" : "left" });
        senderY += h;
      }

      // ── Customer address ──────────────────────────────────────────────
      pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
      let addrY = WINDOW_TOP;
      for (const line of addrLines) {
        pdf.text(line, addrX, addrY, { width: addrW });
        addrY += Math.max(LINE_HEIGHT, pdf.heightOfString(line, { width: addrW }));
      }
      const headBottom = Math.max(logoBuffer ? y + logoSize : y, senderY);
      y = Math.max(headBottom + 15, addrY) + 50;
    }

    // ── Title ────────────────────────────────────────────────────────────
    pdf.font(BOLD).fontSize(TITLE).fillColor(ACCENT);
    pdf.text(doc.title, MARGIN, y);
    y += TITLE + 10;

    pdf.fontSize(BASE).fillColor(TEXT_COLOR);
    const detailRows: string[][] = [
      [doc.numberLabel, doc.documentNumber],
      ["Datum:", fmtDate(doc.date, locale)],
    ];
    if (customer.customerNumber != null) detailRows.push(["Kunden-Nr.:", String(customer.customerNumber)]);
    if (doc.dueDate !== null) detailRows.push([doc.dueLabel, fmtDate(doc.dueDate, locale)]);
    if (doc.vat?.serviceTo) {
      const { serviceFrom, serviceTo } = doc.vat;
      const from = serviceFrom && fmtDate(serviceFrom, locale);
      const to = fmtDate(serviceTo, locale);
      detailRows.push(["Leistung:", from && from !== to ? `${from} – ${to}` : to]);
    }
    if (doc.referenceLine) detailRows.push(["Bezug:", doc.referenceLine]);
    detailRows.forEach(([label, value]) => {
      pdf.font(BOLD).text(label, MARGIN, y);
      pdf.font(FONT).text(value, MARGIN + 90, y);
      y += LINE_HEIGHT + 2;
    });
    y += 12;

    // ── Topic (subject line) ─────────────────────────────────────────────
    if (doc.topic) {
      pdf.font(BOLD).fontSize(BASE).fillColor(TEXT_COLOR);
      const topic = clean(doc.topic);
      const topicH = pdf.heightOfString(topic, { width: CONTENT_W });
      pdf.text(topic, MARGIN, y, { width: CONTENT_W });
      y += topicH + 12;
    }

    // ── Custom user text ─────────────────────────────────────────────────
    if (doc.customUserText) {
      pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
      const text = clean(doc.customUserText);
      const textH = pdf.heightOfString(text, { width: CONTENT_W });
      pdf.text(text, MARGIN, y, { width: CONTENT_W });
      y += textH + 16;
    }

    if (doc.kind === "reminder") {
      if (doc.overdueNote) {
        pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
        pdf.text(doc.overdueNote, MARGIN, y, { width: CONTENT_W });
        y += pdf.heightOfString(doc.overdueNote, { width: CONTENT_W }) + 12;
      }
      rule(y, 0.5);
      y += 8;
      pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
      for (const line of doc.amountLines ?? []) {
        pdf.text(line.label, MARGIN, y);
        pdf.text(`CHF ${fmt(line.amount, locale)}`, MARGIN, y, { width: CONTENT_W, align: "right" });
        y += LINE_HEIGHT + 4;
      }
      y += 2;
      rule(y, 0.5);
      y += 8;
      pdf.font(BOLD).fontSize(TOTAL).fillColor(TEXT_COLOR);
      pdf.text("Gesamtbetrag", MARGIN, y);
      pdf.text(`CHF ${fmt(doc.totalAmount, locale)}`, MARGIN, y, { width: CONTENT_W, align: "right" });
      y += TOTAL + 7;
      rule(y, 1.5);
      y += 16;
    } else {
      // ── Items table header ───────────────────────────────────────────────
      let headerTextColor = ACCENT;
      if (theme.tableHeaderFill) {
        pdf.rect(LINE_MARGIN, y, PAGE_W - 2 * LINE_MARGIN, TABLE_ROW_H + 6).fill(ACCENT);
        headerTextColor = "#ffffff";
        y += 6;
      } else {
        rule(y, 0.5);
        y += 6;
      }

      pdf.font(BOLD).fontSize(SMALL).fillColor(headerTextColor);
      let x = MARGIN;
      pdf.text("Beschreibung", x, y, { width: COL_W.desc });
      x += COL_W.desc;
      pdf.text("Menge", x, y, { width: COL_W.qty, align: "right" });
      x += COL_W.qty;
      pdf.text("Einheit", x, y, { width: COL_W.unit, align: "right" });
      x += COL_W.unit;
      pdf.text("Preis/Einheit", x, y, { width: COL_W.price, align: "right" });
      x += COL_W.price;
      if (showVatColumn) pdf.text("MWST", x, y, { width: COL_W.vat, align: "right" });
      x += COL_W.vat;
      pdf.text("Total", x, y, { width: COL_W.total, align: "right" });
      y += TABLE_ROW_H;
      if (theme.tableHeaderFill) {
        y += 8;
      } else {
        rule(y, 0.5);
        y += 8;
      }

      // ── Items rows ───────────────────────────────────────────────────────
      pdf.fillColor(TEXT_COLOR);
      for (const item of doc.items) {
        // Reserve ~60pt for the totals block below the table
        if (y > PAGE_H - MARGIN - 60) {
          pdf.addPage();
          y = MARGIN;
        }

        const nameH = pdf
          .font(BOLD)
          .fontSize(BASE)
          .heightOfString(item.name, { width: COL_W.desc });
        const descH = item.description
          ? pdf.font(FONT).fontSize(SMALL).heightOfString(item.description, { width: COL_W.desc })
          : 0;
        const discountH = Number(item.discountPercent ?? 0) > 0 ? LINE_HEIGHT : 0;
        const rowH = Math.max(TABLE_ROW_H, nameH + descH + discountH + 4);

        x = MARGIN;
        pdf.font(BOLD).fontSize(BASE).fillColor(TEXT_COLOR);
        pdf.text(item.name, x, y, { width: COL_W.desc });
        if (item.description) {
          pdf.font(FONT).fontSize(SMALL);
          pdf.text(item.description, x, y + nameH + 2, { width: COL_W.desc });
        }
        if (Number(item.discountPercent ?? 0) > 0) {
          pdf.font(FONT).fontSize(SMALL).fillColor(TEXT_COLOR);
          pdf.text(`Rabatt: ${fmt(Number(item.discountPercent), locale)} %`, x, y + nameH + descH + 4, {
            width: COL_W.desc,
          });
        }

        x += COL_W.desc;
        pdf.font(FONT).fontSize(BASE);
        pdf.text(fmt(Number(item.quantity), locale), x, y, { width: COL_W.qty, align: "right" });
        x += COL_W.qty;
        pdf.text(UNIT_PDF_LABELS[item.unit], x, y, { width: COL_W.unit, align: "right" });
        x += COL_W.unit;
        pdf.text(`CHF ${fmt(Number(item.unitPrice), locale, UNIT_PRICE_MAX_DECIMALS)}`, x, y, {
          width: COL_W.price,
          align: "right",
        });
        x += COL_W.price;
        if (showVatColumn && item.vatCode) {
          pdf.text(vatItemLabel(item.vatCode, Number(item.vatPercent ?? 0)), x, y, { width: COL_W.vat, align: "right" });
        }
        x += COL_W.vat;
        pdf.text(`CHF ${fmt(Number(item.totalAmount), locale)}`, x, y, {
          width: COL_W.total,
          align: "right",
        });

        y += rowH + 10;
      }

      // ── Totals ───────────────────────────────────────────────────────────
      const subtotal = doc.items.reduce((sum, item) => sum + Number(item.totalAmount), 0);
      const invoiceDiscount = Number(doc.discountPercent ?? 0);
      const vatRows = doc.vat ? vatTotalRows(doc.vat.lines, subtotal, invoiceDiscount, doc.totalAmount, locale) : null;
      // One row per rate: the space reserved below the table is not enough for them.
      if (vatRows && y + 13 + vatRows.length * (LINE_HEIGHT + 4) + 2 + TOTAL + 7 > PAGE_H - MARGIN) {
        pdf.addPage();
        y = MARGIN;
      }
      y += 5;
      rule(y, 0.5);
      y += 8;

      const { discountAmount, rounding } = splitTotals(subtotal, invoiceDiscount, doc.totalAmount);
      if (vatRows) {
        pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
        for (const [label, amount] of vatRows) {
          pdf.text(label, MARGIN, y);
          if (amount) pdf.text(amount, MARGIN, y, { width: CONTENT_W, align: "right" });
          y += LINE_HEIGHT + 4;
        }
        y += 2;
      } else if (invoiceDiscount > 0 || rounding !== 0) {
        pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
        pdf.text("Zwischensumme", MARGIN, y);
        pdf.text(`CHF ${fmt(subtotal, locale)}`, MARGIN, y, { width: CONTENT_W, align: "right" });
        y += LINE_HEIGHT + 4;
        if (invoiceDiscount > 0) {
          pdf.text(`Rabatt (${fmt(invoiceDiscount, locale)} %)`, MARGIN, y);
          // Negative on a credit note; the line already reads as a deduction.
          pdf.text(`- CHF ${fmt(Math.abs(discountAmount), locale)}`, MARGIN, y, {
            width: CONTENT_W,
            align: "right",
          });
          y += LINE_HEIGHT + 4;
        }
        if (rounding !== 0) {
          pdf.text("Rundung", MARGIN, y);
          pdf.text(`${rounding < 0 ? "- " : ""}CHF ${fmt(Math.abs(rounding), locale)}`, MARGIN, y, {
            width: CONTENT_W,
            align: "right",
          });
          y += LINE_HEIGHT + 4;
        }
        y += 2;
      }

      pdf.font(BOLD).fontSize(TOTAL).fillColor(TEXT_COLOR);
      pdf.text(vatRows ? "Gesamtbetrag inkl. MWST" : "Gesamtbetrag", MARGIN, y);
      pdf.text(`CHF ${fmt(doc.totalAmount, locale)}`, MARGIN, y, {
        width: CONTENT_W,
        align: "right",
      });
      y += TOTAL + 7;
      rule(y, 1.5);
      y += 16;
    }

    // ── Payment note + optional closing block ────────────────────────────
    const closingText = doc.kind === "quote" ? clean(doc.closingText) : "";
    const footerLines = theme.showFooter
      ? [theme.closingSalutation, company.companyHolderName, theme.footerNote].filter(Boolean).length
      : 0;
    const closingTextH = closingText
      ? pdf.font(FONT).fontSize(BASE).heightOfString(closingText, { width: CONTENT_W }) + 16
      : 0;
    const CLOSING_H = LINE_HEIGHT + 20 + closingTextH + footerLines * (LINE_HEIGHT + 2) + 10;
    if (y + CLOSING_H > PAGE_H - MARGIN) {
      pdf.addPage();
      y = MARGIN;
    }

    pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
    if (doc.paidOn) {
      pdf.text(`Betrag am ${fmtDate(doc.paidOn, locale)} dankend erhalten.`, MARGIN, y);
      y += LINE_HEIGHT + 20;
    } else if (doc.dueDate !== null) {
      pdf.text(`${doc.closingNoteLabel} ${fmtDate(doc.dueDate, locale)}`, MARGIN, y);
      y += LINE_HEIGHT + 20;
    }

    if (closingText) {
      pdf.font(FONT).fontSize(BASE).fillColor(TEXT_COLOR);
      pdf.text(closingText, MARGIN, y, { width: CONTENT_W });
      y += closingTextH;
    }

    if (theme.showFooter) {
      if (theme.closingSalutation) {
        pdf.font(FONT).text(theme.closingSalutation, MARGIN, y);
        y += LINE_HEIGHT + 2;
      }
      if (company.companyHolderName) {
        pdf.font(BOLD).text(company.companyHolderName, MARGIN, y);
        y += LINE_HEIGHT + 2;
      }
      if (theme.footerNote) {
        pdf.font(FONT).fontSize(SMALL).fillColor(TEXT_COLOR);
        pdf.text(theme.footerNote, MARGIN, y, { width: CONTENT_W });
      }
    }

    if (doc.draft && doc.draftNote) {
      const noteY = pdf.y + 24;
      if (noteY + LINE_HEIGHT < PAGE_H - MARGIN) {
        pdf.font(FONT).fontSize(SMALL).fillColor("#888888");
        pdf.text(doc.draftNote, MARGIN, noteY, { width: CONTENT_W });
        pdf.fillColor(TEXT_COLOR);
      }
    }

    // ── Swiss QR Bill (regulated — never themed) ─────────────────────────
    if (doc.qr) {
      pdf.addPage();
      new SwissQRBill(doc.qr).attachTo(pdf);
    }

    pdf.end();
  });
}

export { DEFAULT_THEME };
