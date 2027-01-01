import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Session } from "next-auth";
import { createTestDatabase, createValidTestCustomer } from "../test-utils";

// The real actions against a temporary SQLite database, with VAT switched on: every way to an
// invoice, and the guards that keep outdated drafts from getting a number.
const holder = vi.hoisted(() => ({ prisma: null as unknown, session: null as Session | null }));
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
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => holder.session) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
}));
vi.mock("@/lib/logger", () => ({
  default: { child: () => ({ error: () => {}, info: () => {}, warn: () => {}, debug: () => {} }) },
}));
const notifyAdmins = vi.hoisted(() => vi.fn().mockResolvedValue(true));
vi.mock("@/lib/notifications", () => ({ notifyAdmins }));
const mail = vi.hoisted(() => ({ sendInvoiceEmail: vi.fn(), sendQuoteEmail: vi.fn() }));
vi.mock("@/lib/email", () => mail);
vi.mock("@/lib/pdf/invoice-pdf", () => ({
  generateInvoicePdf: vi.fn(async () => Buffer.from("%PDF-1.4 x")),
  generateQuotePdf: vi.fn(async () => Buffer.from("%PDF-1.4 x")),
}));
vi.mock("@/lib/document-archive", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/document-archive")>()),
  archivePdf: vi.fn(async () => ({ path: `2027/${Math.random()}.pdf`, sha256: "a".repeat(64), size: 3 })),
}));

import { createCreditNote, createInvoice, deleteInvoice, sendInvoice, updateInvoice, updateInvoiceStatus } from "@/app/(app)/invoices/actions";
import { convertQuoteToInvoice, createQuote, sendQuote, updateQuote, updateQuoteStatus } from "@/app/(app)/quotes/actions";
import { saveAsTemplate, updateTemplate } from "@/app/(app)/invoices/templates/actions";
import { updateService } from "@/app/(app)/services/actions";
import { createInvoiceFromWorkEntries } from "@/lib/work-invoicing";
import { checkSubscriptions } from "@/lib/subscriptions";
import { sendPendingInvoice } from "@/lib/pending-email-send";
import { storedVatLines, type VatCode } from "@/lib/vat";
import { recordPayment, recordRemainingPayment } from "@/lib/payments";
import { fetchReceivables } from "@/lib/receivables";
import { loadOpenInvoices } from "@/lib/import/queries";

const NUMBER = "CHE-123.456.789";
const admin = { user: { id: "1", name: "Test", email: "t@example.com", role: "Admin" }, expires: "2099-01-01" } as Session;
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

type Line = { unitPrice: number; quantity?: number; vatCode?: VatCode };
type FormOptions = { date?: string; serviceFrom?: string; serviceTo?: string; discount?: number };

function form(customerId: number, lines: Line[], o: FormOptions = {}): FormData {
  const fd = new FormData();
  fd.set("customerId", String(customerId));
  fd.set("date", o.date ?? "2027-01-05");
  fd.set("dueDate", "2027-02-05");
  fd.set("validUntil", "2027-02-05");
  if (o.serviceFrom) fd.set("serviceFrom", o.serviceFrom);
  if (o.serviceTo) fd.set("serviceTo", o.serviceTo);
  if (o.discount) fd.set("discountPercent", String(o.discount));
  fd.set(
    "itemsJson",
    JSON.stringify(
      lines.map((line, i) => ({
        name: `Position ${i + 1}`, description: "", unit: "Piece", unitPrice: line.unitPrice, quantity: line.quantity ?? 1,
        discountPercent: 0, totalAmount: 0, customText: "", categoryId: null, vatCode: line.vatCode,
      }))
    )
  );
  return fd;
}

async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    throw new Error(`expected a redirect, got ${JSON.stringify(await run())}`);
  } catch (err) {
    if (err instanceof RedirectSignal) return err.url;
    throw err;
  }
}
const idOf = async (run: () => Promise<unknown>) => Number((await redirectOf(run)).match(/\/(?:invoices|quotes)\/(\d+)/)![1]);

describe("documents with VAT", () => {
  const db = createTestDatabase();
  let customerId: number;

  const vatSettings = async (data: { vatEnabled?: boolean; roundTotalTo5Rappen?: boolean; vatNumber?: string }) => {
    const { vatNumber, ...rest } = data;
    const row = await db.prisma.applicationSettings.findFirstOrThrow();
    await db.prisma.applicationSettings.update({
      where: { applicationSettingsId: row.applicationSettingsId },
      data: { ...rest, ...(vatNumber ? { companyInfo: { update: { vatNumber } } } : {}) },
    });
  };
  const invoiceOf = async (id: number) => {
    const row = await db.prisma.invoice.findUniqueOrThrow({
      where: { id },
      include: { vatLines: true, items: { orderBy: { id: "asc" } } },
    });
    return {
      row,
      total: row.totalAmount.toNumber(),
      lines: storedVatLines(row.vatLines).map((l) => [l.vatCode, l.vatPercent, l.netRappen, l.vatRappen]),
      codes: row.items.map((i) => [i.vatCode, i.vatPercent?.toNumber() ?? null]),
    };
  };
  const invoice = (lines: Line[], o?: FormOptions) => idOf(() => createInvoice({}, form(customerId, lines, o)));
  const quote = (lines: Line[], o?: FormOptions) => idOf(() => createQuote({}, form(customerId, lines, o)));
  const credit = (id: number) => idOf(() => createCreditNote(id));
  const send = (id: number) => {
    const fd = new FormData();
    fd.set("invoiceId", String(id));
    fd.set("quoteId", String(id));
    fd.set("to", "a@b.ch");
    return fd;
  };
  const sent = async (id: number) => expect(await sendInvoice({}, send(id))).toMatchObject({ success: true });

  beforeEach(async () => {
    holder.prisma = db.prisma;
    holder.session = admin;
    vi.clearAllMocks();
    await db.prisma.applicationSettings.create({
      data: { vatEnabled: true, roundTotalTo5Rappen: true, companyInfo: { create: { vatNumber: NUMBER } } },
    });
    customerId = (await db.prisma.customer.create({ data: createValidTestCustomer() })).customerId;
  });

  describe("form", () => {
    it("stores both worked examples gross, with one line per code", async () => {
      const first = await invoiceOf(await invoice([{ unitPrice: 4610, quantity: 0.25 }, { unitPrice: 15, quantity: 12 }]));
      expect(first.total).toBe(1440.45);
      expect(first.row.vatNumber).toBe(NUMBER);
      expect(first.lines).toEqual([["Normal", 8.1, 133250, 10793]]);
      expect(first.codes).toEqual([["Normal", 8.1], ["Normal", 8.1]]);

      const second = await invoiceOf(
        await invoice([{ unitPrice: 100 }, { unitPrice: 50, vatCode: "Reduced" }], { discount: 10 })
      );
      expect(second.total).toBe(143.45);
      expect(second.lines).toEqual([["Normal", 8.1, 9000, 729], ["Reduced", 2.6, 4500, 117]]);
    });

    it("replaces the lines on every save and removes them with the draft", async () => {
      const id = await invoice([{ unitPrice: 100 }]);
      for (let i = 0; i < 2; i++) {
        await redirectOf(() => updateInvoice(id, {}, form(customerId, [{ unitPrice: 50, vatCode: "Reduced" }])));
      }
      expect((await invoiceOf(id)).lines).toEqual([["Reduced", 2.6, 5000, 130]]);
      await redirectOf(() => deleteInvoice(id));
      expect(await db.prisma.documentVatLine.count()).toBe(0);

      const quoteId = await quote([{ unitPrice: 100 }]);
      await redirectOf(() => updateQuote(quoteId, {}, form(customerId, [{ unitPrice: 100 }])));
      expect(await db.prisma.documentVatLine.count({ where: { quoteId } })).toBe(1);
    });

    it("takes the rate of the end of the service, not of the invoice date", async () => {
      const id = await invoice([{ unitPrice: 100 }], { date: "2024-01-10", serviceFrom: "2023-12-01", serviceTo: "2023-12-31" });
      const { row, lines } = await invoiceOf(id);
      expect(lines).toEqual([["Normal", 7.7, 10000, 770]]);
      expect([row.serviceFrom, row.serviceTo]).toEqual([day("2023-12-01"), day("2023-12-31")]);
    });

    it("explains a missing rate and a reversed period", async () => {
      const lodging = form(customerId, [{ unitPrice: 100, vatCode: "Lodging" }], { date: "2028-01-05" });
      expect((await createInvoice({}, lodging)).error).toMatch(/Beherbergung/);
      const reversed = form(customerId, [{ unitPrice: 100 }], { serviceFrom: "2027-01-05", serviceTo: "2027-01-04" });
      expect((await createInvoice({}, reversed)).error).toMatch(/Leistung bis/);
    });

    it("stores nothing about VAT while it is off", async () => {
      await vatSettings({ vatEnabled: false });
      const id = await invoice([{ unitPrice: 100, vatCode: "Reduced" }], { serviceFrom: "2027-01-01" });
      const { row, total, lines, codes } = await invoiceOf(id);
      expect(total).toBe(100);
      expect([row.vatNumber, row.serviceFrom, row.serviceTo]).toEqual([null, null, null]);
      expect(lines).toEqual([]);
      expect(codes).toEqual([[null, null]]);
    });
  });

  describe("catalog and templates", () => {
    it("carries the code from an invoice into a template and keeps it while VAT is off", async () => {
      const id = await invoice([{ unitPrice: 100, vatCode: "Exempt" }]);
      await saveAsTemplate(id, "Miete");
      const template = await db.prisma.invoiceTemplate.findFirstOrThrow({ include: { items: true } });
      expect(template.items[0].vatCode).toBe("Exempt");

      await vatSettings({ vatEnabled: false });
      const fd = form(customerId, [{ unitPrice: 120, vatCode: "Exempt" }]);
      fd.set("name", "Miete");
      await updateTemplate(template.id, {} as never, fd);
      expect((await db.prisma.templateItem.findFirstOrThrow()).vatCode).toBe("Exempt");
    });

    it("keeps the code of a service when the form does not show the field", async () => {
      const service = await db.prisma.service.create({ data: { name: "Kurs", unit: "Hour", unitPrice: 80, vatCode: "Exempt" } });
      const fd = new FormData();
      fd.set("name", "Kurs");
      fd.set("unit", "Hour");
      fd.set("unitPrice", "90");
      await redirectOf(() => updateService(service.id, {}, fd));
      expect((await db.prisma.service.findFirstOrThrow()).vatCode).toBe("Exempt");
      fd.set("vatCode", "Reduced");
      await redirectOf(() => updateService(service.id, {}, fd));
      expect((await db.prisma.service.findFirstOrThrow()).vatCode).toBe("Reduced");
    });
  });

  describe("credit notes", () => {
    it.each([true, false])("a full credit settles the invoice after the rounding was toggled (from %s)", async (rounding) => {
      await vatSettings({ roundTotalTo5Rappen: rounding });
      const id = await invoice([{ unitPrice: 100 }, { unitPrice: 50, vatCode: "Reduced" }], { discount: 10 });
      await sent(id);
      const creditId = await credit(id);
      await vatSettings({ roundTotalTo5Rappen: !rounding });
      await redirectOf(() =>
        updateInvoice(creditId, {}, form(customerId, [{ unitPrice: 100 }, { unitPrice: 50, vatCode: "Reduced" }], { discount: 10 }))
      );
      const original = await invoiceOf(id);
      const own = await invoiceOf(creditId);
      expect(own.total).toBe(-original.total);
      expect(own.lines).toEqual([["Normal", 8.1, -9000, -729], ["Reduced", 2.6, -4500, -117]]);
      await sent(creditId);
      expect((await invoiceOf(id)).row.state).toBe("Canceled");
    });

    it("three partial credits of 10.05 settle an invoice of 30.15 net", async () => {
      await vatSettings({ roundTotalTo5Rappen: false });
      const id = await invoice([{ unitPrice: 10.05, quantity: 3 }]);
      expect((await invoiceOf(id)).total).toBe(32.59);
      await sent(id);
      for (let i = 0; i < 3; i++) {
        const creditId = await credit(id);
        await redirectOf(() => updateInvoice(creditId, {}, form(customerId, [{ unitPrice: 10.05 }])));
        await sent(creditId);
      }
      expect((await invoiceOf(id)).row.state).toBe("Canceled");
    });

    it("follows the original, whatever the settings and dates say now", async () => {
      await vatSettings({ vatEnabled: false });
      const plain = await invoice([{ unitPrice: 100 }]);
      await sent(plain);
      await vatSettings({ vatEnabled: true });
      const plainCredit = await credit(plain);
      await redirectOf(() => updateInvoice(plainCredit, {}, form(customerId, [{ unitPrice: 40, vatCode: "Normal" }])));
      expect(await invoiceOf(plainCredit)).toMatchObject({ total: -40, lines: [], row: { vatNumber: null } });

      const old = await invoice([{ unitPrice: 100 }], { date: "2023-12-20", serviceTo: "2023-12-20" });
      await sent(old);
      await vatSettings({ vatNumber: "CHE-987.654.321" });
      const oldCredit = await credit(old);
      await redirectOf(() => updateInvoice(oldCredit, {}, form(customerId, [{ unitPrice: 50 }])));
      const result = await invoiceOf(oldCredit);
      expect(result.lines).toEqual([["Normal", 7.7, -5000, -385]]);
      expect(result.row.vatNumber).toBe(NUMBER);
      expect(result.row.serviceTo).toEqual(day("2023-12-20"));
      expect(await sendInvoice({}, send(oldCredit))).toMatchObject({ success: true });
    });

    it("refuses a code the invoice does not have", async () => {
      const id = await invoice([{ unitPrice: 100 }]);
      await sent(id);
      const creditId = await credit(id);
      const result = await updateInvoice(creditId, {}, form(customerId, [{ unitPrice: 50, vatCode: "Reduced" }]));
      expect(result.error).toMatch(/auf der Rechnung nicht vorkommt/);
    });
  });

  describe("quote to invoice", () => {
    const sentQuote = async (lines: Line[], o?: FormOptions) => {
      const id = await quote(lines, o);
      expect(await sendQuote({}, send(id))).toMatchObject({ success: true });
      return id;
    };
    const quoteTotal = async (id: number) => (await db.prisma.quote.findUniqueOrThrow({ where: { id } })).totalAmount.toNumber();

    it("copies everything while nothing changed", async () => {
      const id = await sentQuote([{ unitPrice: 100 }, { unitPrice: 50, vatCode: "Exempt" }], { serviceFrom: "2027-01-02", serviceTo: "2027-01-03" });
      const url = await redirectOf(() => convertQuoteToInvoice(id));
      expect(url).not.toContain("flash");
      const result = await invoiceOf(Number(url.match(/\d+/)![0]));
      expect(result.total).toBe(158.1);
      expect(result.lines).toEqual([["Normal", 8.1, 10000, 810], ["Exempt", 0, 5000, 0]]);
      expect(result.codes).toEqual([["Normal", 8.1], ["Exempt", 0]]);
      expect(result.row.serviceTo).toEqual(day("2027-01-03"));
    });

    it("recalculates after a rate change and leaves the quote alone", async () => {
      const id = await sentQuote([{ unitPrice: 100 }], { date: "2023-12-01" });
      expect(await quoteTotal(id)).toBe(107.7);
      const url = await redirectOf(() => convertQuoteToInvoice(id));
      expect(url).toContain("flash=vat-recalculated");
      expect(await invoiceOf(Number(url.match(/\d+/)![0]))).toMatchObject({ total: 108.1, lines: [["Normal", 8.1, 10000, 810]] });
      expect(await quoteTotal(id)).toBe(107.7);
      const audit = await db.prisma.auditLog.findFirstOrThrow({ where: { entityType: "Invoice", action: "CREATE" } });
      expect(JSON.parse(audit.details!)).toMatchObject({ vatRecalculated: true, quoteTotal: 107.7, invoiceTotal: 108.1 });
    });

    it("adds VAT when it was switched on meanwhile and drops it when switched off", async () => {
      await vatSettings({ vatEnabled: false });
      const before = await sentQuote([{ unitPrice: 100 }]);
      await vatSettings({ vatEnabled: true });
      expect((await invoiceOf(await idOf(() => convertQuoteToInvoice(before)))).total).toBe(108.1);

      const after = await sentQuote([{ unitPrice: 100 }]);
      await vatSettings({ vatEnabled: false });
      const dropped = await invoiceOf(await idOf(() => convertQuoteToInvoice(after)));
      expect(dropped).toMatchObject({ total: 100, lines: [], codes: [[null, null]], row: { vatNumber: null } });
    });
  });

  describe("subscriptions", () => {
    const subscription = async (nextInvoiceDate: Date, interval: "Monthly" | "Yearly", vatCode: VatCode = "Normal", autoSend = false) => {
      const template = await db.prisma.invoiceTemplate.create({
        data: { name: "Hosting", items: { create: [{ name: "Hosting", unit: "Piece", unitPrice: 100, quantity: 1, vatCode }] } },
      });
      return db.prisma.subscription.create({
        data: { customerId, templateId: template.id, interval, nextInvoiceDate, autoSend },
      });
    };
    const only = async () => invoiceOf((await db.prisma.invoice.findFirstOrThrow()).id);

    it("bills the period with the rate of its first day's year, also from local midnight", async () => {
      await subscription(new Date(2024, 0, 1), "Monthly");
      await checkSubscriptions(db.prisma);
      const { row, total, lines } = await only();
      expect(lines).toEqual([["Normal", 8.1, 10000, 810]]);
      expect(total).toBe(108.1);
      expect([row.serviceFrom, row.serviceTo]).toEqual([day("2024-01-01"), day("2024-01-31")]);
    });

    it("takes the rate at the end of a yearly period", async () => {
      await subscription(new Date(2023, 6, 1), "Yearly");
      await checkSubscriptions(db.prisma);
      expect((await only()).lines).toEqual([["Normal", 8.1, 10000, 810]]);
    });

    it("mails the gross amount with autoSend", async () => {
      await subscription(new Date(2026, 11, 1), "Monthly", "Normal", true);
      await checkSubscriptions(db.prisma);
      expect((await only()).row.state).toBe("Sent");
      expect(JSON.stringify(mail.sendInvoiceEmail.mock.calls[0])).toContain("108.10");
    });

    it("creates nothing without a rate, keeps the date, tells the admins and bills the others", async () => {
      // No rates are known before 2018.
      const broken = await subscription(new Date(2017, 0, 1), "Monthly", "Lodging");
      await subscription(new Date(2026, 11, 1), "Monthly");
      await checkSubscriptions(db.prisma);
      expect(await db.prisma.invoice.count()).toBe(1);
      const kept = await db.prisma.subscription.findUniqueOrThrow({ where: { id: broken.id } });
      expect(kept.nextInvoiceDate).toEqual(broken.nextInvoiceDate);
      expect(notifyAdmins).toHaveBeenCalledWith(expect.anything(), expect.stringContaining("MWST-Satz fehlt"), expect.any(String), "/subscriptions");
    });
  });

  it("bills work entries with the code of the service and the days worked as period", async () => {
    const service = await db.prisma.service.create({ data: { name: "Kurs", unit: "Hour", unitPrice: 50, vatCode: "Reduced" } });
    const entry = (date: string, data: object) =>
      db.prisma.workEntry.create({ data: { customerId, createdById: 1, date: day(date), unit: "Hour", quantity: 1, name: "Kurs", ...data } });
    const ids = [
      (await entry("2026-12-01", { serviceId: service.id })).id,
      (await entry("2026-12-15", { serviceId: service.id })).id,
    ];
    const { id } = await createInvoiceFromWorkEntries(customerId, ids);
    const { row, total, lines } = await invoiceOf(id);
    expect(lines).toEqual([["Reduced", 2.6, 10000, 260]]);
    expect(total).toBe(102.6);
    expect([row.serviceFrom, row.serviceTo]).toEqual([day("2026-12-01"), day("2026-12-15")]);
  });

  it("stays gross for payments, open items and the bank import", async () => {
    const id = await invoice([{ unitPrice: 100 }]);
    await sent(id);
    const open = async () => [
      (await fetchReceivables(db.prisma, day("2027-01-10"))).totalOpenRappen / 100,
      (await loadOpenInvoices(db.prisma))[0]?.openAmount,
    ];
    expect(await open()).toEqual([108.1, 108.1]);
    const payment = { invoiceId: id, date: day("2027-01-08"), source: "manual" as const, actor: admin };
    expect((await recordPayment({ ...payment, amount: 100 })).state).toBe("PartiallyPaid");
    expect(await open()).toEqual([8.1, 8.1]);
    expect((await recordRemainingPayment(payment))!.state).toBe("Paid");
  });

  describe("outdated drafts", () => {
    const STALE = /nicht mehr aktuell/;
    /** Drafts without VAT, then the switch goes on. */
    const stale = async <T>(make: () => Promise<T>) => {
      await vatSettings({ vatEnabled: false });
      const result = await make();
      await vatSettings({ vatEnabled: true });
      return result;
    };
    const untouchedInvoice = async (id: number) => {
      expect((await invoiceOf(id)).row).toMatchObject({ state: "Draft", documentNumber: null });
      expect(mail.sendInvoiceEmail).not.toHaveBeenCalled();
    };
    const untouchedQuote = async (id: number) => {
      expect(await db.prisma.quote.findUniqueOrThrow({ where: { id } })).toMatchObject({ state: "Draft", documentNumber: null });
      expect(mail.sendQuoteEmail).not.toHaveBeenCalled();
    };

    it("sending an invoice", async () => {
      const id = await stale(() => invoice([{ unitPrice: 100 }]));
      expect((await sendInvoice({}, send(id))).error).toMatch(STALE);
      await untouchedInvoice(id);
    });

    it("marking an invoice as sent or paid by hand", async () => {
      const id = await stale(() => invoice([{ unitPrice: 100 }]));
      expect((await updateInvoiceStatus(id, "Sent")).error).toMatch(STALE);
      expect((await updateInvoiceStatus(id, "Paid")).error).toMatch(STALE);
      await untouchedInvoice(id);
    });

    it("approving a waiting subscription mail", async () => {
      const id = await stale(() => invoice([{ unitPrice: 100 }]));
      const pending = await db.prisma.pendingEmail.create({ data: { invoiceId: id, to: "a@b.ch", subject: "s", body: "b" } });
      const result = await sendPendingInvoice({ pendingId: pending.id, to: "a@b.ch", subject: "s", body: "b", actor: admin });
      expect(result).toHaveProperty("error", expect.stringMatching(STALE));
      await untouchedInvoice(id);
      expect(await db.prisma.pendingEmail.count()).toBe(1);
    });

    it("sending, accepting and converting a quote", async () => {
      const id = await stale(() => quote([{ unitPrice: 100 }]));
      expect((await sendQuote({}, send(id))).error).toMatch(STALE);
      expect((await updateQuoteStatus(id, "Accepted")).error).toMatch(STALE);
      expect((await convertQuoteToInvoice(id)).error).toMatch(STALE);
      await untouchedQuote(id);
      expect(await db.prisma.invoice.count()).toBe(0);
    });

    it("saving again is enough, and a sent invoice can be sent again after any change", async () => {
      const id = await stale(() => invoice([{ unitPrice: 100 }]));
      await redirectOf(() => updateInvoice(id, {}, form(customerId, [{ unitPrice: 100 }])));
      await sent(id);
      await vatSettings({ vatEnabled: false });
      await sent(id);
      expect((await invoiceOf(id)).total).toBe(108.1);
    });
  });
});
