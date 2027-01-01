import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { Session } from "next-auth";
import { createTestDatabase, createValidTestCustomer } from "../test-utils";

// A company switches VAT on, works through one order, and switches it off again. Everything is
// real except the mail server: actions, PDFs, archive and year package.
const holder = vi.hoisted(() => ({ prisma: null as unknown }));
const { RedirectSignal } = vi.hoisted(() => ({
  RedirectSignal: class RedirectSignal extends Error {
    constructor(public url: string) {
      super(`redirect ${url}`);
    }
  },
}));
vi.mock("@/lib/prisma", () => ({
  default: new Proxy(
    {},
    {
      get: (_t, prop) => {
        const target = holder.prisma as Record<string | symbol, unknown>;
        const value = target[prop];
        return typeof value === "function" ? value.bind(target) : value;
      },
    }
  ),
}));
const admin = { user: { id: "1", name: "Test", email: "t@example.com", role: "Admin" }, expires: "2099-01-01" } as Session;
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => admin) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
}));
const mail = vi.hoisted(() => ({ sendInvoiceEmail: vi.fn(), sendQuoteEmail: vi.fn() }));
vi.mock("@/lib/email", () => mail);

import { createCreditNote, createInvoice, sendInvoice, updateInvoice } from "@/app/(app)/invoices/actions";
import { convertQuoteToInvoice, createQuote, sendQuote } from "@/app/(app)/quotes/actions";
import { createExpense } from "@/app/(app)/accounting/actions";
import { setSetting } from "@/app/(app)/settings/actions";
import { recordPayment, recordRemainingPayment } from "@/lib/payments";
import { verifyArchived } from "@/lib/document-archive";
import { buildYearPackage } from "@/lib/year-package";
import type { VatCode } from "@/lib/vat";

const TODAY = new Date("2027-01-15T10:00:00Z");

function form(fields: Record<string, string>, items?: [unitPrice: number, vatCode: VatCode][]): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  if (items) {
    fd.set("itemsJson", JSON.stringify(items.map(([unitPrice, vatCode], i) => ({
      name: `Position ${i + 1}`, description: "", unit: "Piece", unitPrice, quantity: 1, discountPercent: 0,
      totalAmount: 0, customText: "", categoryId: null, vatCode,
    }))));
  }
  return fd;
}

async function idFrom(run: () => Promise<unknown>): Promise<number> {
  try {
    throw new Error(`expected a redirect, got ${JSON.stringify(await run())}`);
  } catch (err) {
    if (!(err instanceof RedirectSignal)) throw err;
    return Number(err.url.match(/\/(?:invoices|quotes)\/(\d+)/)![1]);
  }
}

describe("VAT from switching on to switching off", () => {
  const db = createTestDatabase();
  let archive: string;

  beforeAll(() => {
    // Only the clock: timers stay real for the database.
    vi.useFakeTimers({ toFake: ["Date"], now: TODAY });
    archive = mkdtempSync(join(tmpdir(), "vat-e2e-"));
    process.env.ARCHIVE_DIR = archive;
  });
  afterAll(() => {
    vi.useRealTimers();
    delete process.env.ARCHIVE_DIR;
    rmSync(archive, { recursive: true, force: true });
  });

  it("agrees from the quote to the year package and leaves sent documents alone", async () => {
    holder.prisma = db.prisma;
    await db.prisma.applicationSettings.create({
      data: {
        companyInfo: {
          create: {
            companyName: "Muster GmbH", companyStreet: "Seeweg", companyHouseNumber: "1", companyZip: "8000", companyCity: "Zürich",
            companyIBAN: "CH9300762011623852957", vatNumber: "CHE-123.456.788",
          },
        },
      },
    });
    const customerId = String((await db.prisma.customer.create({ data: createValidTestCustomer() })).customerId);
    const dates = { customerId, date: "2027-01-15", dueDate: "2027-02-14", validUntil: "2027-02-14" };
    const send = (key: string, id: number) => form({ [key]: String(id), to: "a@b.ch" });

    expect(await setSetting("vatEnabled", true)).toEqual({ success: true });

    // 1'000.00 at 8.1 % and 100.00 at 2.6 %.
    const quoteId = await idFrom(() => createQuote({}, form(dates, [[1000, "Normal"], [100, "Reduced"]])));
    expect(await sendQuote({}, send("quoteId", quoteId))).toMatchObject({ success: true });
    const invoiceId = await idFrom(() => convertQuoteToInvoice(quoteId));
    expect(await sendInvoice({}, send("invoiceId", invoiceId))).toMatchObject({ success: true });
    const payment = { invoiceId, date: new Date("2027-01-15T00:00:00Z"), source: "manual" as const, actor: admin };
    expect((await recordPayment({ ...payment, amount: 500 })).state).toBe("PartiallyPaid");

    // 100.00 of the first item is credited: 1'183.60 - 108.10 - 500.00 stay open.
    const creditId = await idFrom(() => createCreditNote(invoiceId));
    await idFrom(() => updateInvoice(creditId, {}, form(dates, [[100, "Normal"]])));
    expect(await sendInvoice({}, send("invoiceId", creditId))).toMatchObject({ success: true });
    expect((await recordRemainingPayment(payment))!.state).toBe("Paid");
    const payments = await db.prisma.payment.findMany({ orderBy: { id: "asc" } });
    expect(payments.map((p) => p.amount.toNumber())).toEqual([500, 575.5]);

    const expense = form({ date: "2027-01-10", description: "Material", amount: "540.50", paid: "on", vatCode: "Normal", vatAmount: "40.50" });
    expect(await createExpense({}, expense)).toMatchObject({ success: true });

    const files = async () => {
      const found = new Map<string, string>();
      const summary = await buildYearPackage(db.prisma, 2027, new Date(), ({ name, data }) => {
        found.set(name.split("/").pop()!, new TextDecoder().decode(data));
      });
      return { summary, overview: found.get("jahresuebersicht-2027.csv")!.split("\n"), journal: found.get("journal-2027.csv")! };
    };
    const on = await files();
    expect(on.summary).toMatchObject({ pdfOk: 2, pdfMissing: 0, pdfMismatch: 0, withoutPdf: 0 });
    expect(on.overview).toEqual(expect.arrayContaining([
      "Einnahmen gesamt ohne MWST,1000.00",
      "Ausgaben gesamt ohne MWST,500.00",
      "Ergebnis,500.00",
      "MWST auf Einnahmen (nach Zahlungseingang),75.50",
      "Vorsteuer auf Ausgaben,40.50",
      "Debitoren offen per 15.01.2027 inkl. MWST,0.00",
    ]));

    const documents = () =>
      db.prisma.invoice.findMany({
        where: { id: { in: [invoiceId, creditId] } },
        include: { items: true, vatLines: true, sentDocuments: true },
        orderBy: { id: "asc" },
      });
    const before = await documents();
    expect(before.map((doc) => doc.totalAmount.toNumber())).toEqual([1183.6, -108.1]);

    expect(await setSetting("vatEnabled", false)).toEqual({ success: true });
    expect(await documents()).toEqual(before);
    for (const doc of before) expect((await verifyArchived(doc.sentDocuments[0])).ok).toBe(true);
    const off = await files();
    expect([off.overview, off.journal]).toEqual([on.overview, on.journal]);

    const plainId = await idFrom(() => createInvoice({}, form(dates, [[100, "Normal"]])));
    const plain = await db.prisma.invoice.findUniqueOrThrow({ where: { id: plainId }, include: { vatLines: true } });
    expect([plain.totalAmount.toNumber(), plain.vatNumber, plain.vatLines]).toEqual([100, null, []]);
  });
});
