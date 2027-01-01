import { describe, it, expect, vi, beforeEach, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { Session } from "next-auth";
import { createTestDatabase, createValidTestCustomer } from "../test-utils";

// One data set, every report: net figures must agree everywhere and a year without VAT must not change.
const holder = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock("@/lib/prisma", () => ({
  default: new Proxy({}, { get: (_t, prop) => (holder.prisma as Record<string | symbol, unknown>)[prop] }),
}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "1", role: "Admin" }, expires: "2099-01-01" }) as Session),
}));

import { loadPaymentVat, totalPaymentVat } from "@/lib/vat-reporting";
import { fetchIncomeStatement, fetchPaymentsForYear } from "@/app/(app)/accounting/lib/income-statement-queries";
import {
  fetchAnalyticsData,
  fetchDrilldownExpenses,
  fetchDrilldownIncomeItems,
  fetchDrilldownInvoices,
} from "@/app/(app)/analytics/lib/analytics-queries";
import { fetchJournal, journalCsv, journalHasVat } from "@/lib/journal";
import { buildYearPackage } from "@/lib/year-package";
import { GET as invoicesGET } from "@/app/api/export/invoices/route";
import { GET as quotesGET } from "@/app/api/export/quotes/route";
import { GET as accountingGET } from "@/app/api/export/accounting/route";

const NUMBER = "CHE-123.456.788";
const at = (day: string) => new Date(`${day}T12:00:00Z`);
const year = (y: number) => ({ gte: new Date(Date.UTC(y, 0, 1)), lt: new Date(Date.UTC(y + 1, 0, 1)) });

type VatSpec = [code: "Normal" | "Reduced" | "Exempt", percent: number, net: number, vat: number];

describe("reports with VAT", () => {
  const db = createTestDatabase();
  let archive: string;
  let customerId: number;
  let n = 0;

  beforeAll(() => {
    archive = mkdtempSync(join(tmpdir(), "vat-reporting-"));
    process.env.ARCHIVE_DIR = archive;
  });
  afterAll(() => {
    delete process.env.ARCHIVE_DIR;
    rmSync(archive, { recursive: true, force: true });
  });
  beforeEach(async () => {
    holder.prisma = db.prisma;
    customerId = (await db.prisma.customer.create({ data: createValidTestCustomer() })).customerId;
  });

  const category = (name: string) => db.prisma.category.create({ data: { name } });
  /** Items follow the VAT lines, one each; without lines a single item of 100. */
  async function invoice(date: string, totalAmount: number, vat: VatSpec[], extra: object = {}, categoryIds: number[] = []) {
    const sign = totalAmount < 0 ? -1 : 1;
    const nets = vat.length ? vat.map((line) => line[2]) : [totalAmount];
    return db.prisma.invoice.create({
      data: {
        customerId, documentNumber: `I-${++n}`, date: at(date), dueDate: at(date), totalAmount, state: "Sent",
        ...(vat.length ? { vatNumber: NUMBER } : {}),
        items: {
          create: nets.map((net, i) => ({
            name: `P${i}`, unit: "Piece" as const, unitPrice: Math.abs(net), quantity: sign, totalAmount: net, categoryId: categoryIds[i],
          })),
        },
        vatLines: { create: vat.map(([vatCode, vatPercent, netAmount, vatAmount]) => ({ vatCode, vatPercent, netAmount, vatAmount })) },
        ...extra,
      },
    });
  }
  const pay = (invoiceId: number, amount: number, date: string) =>
    db.prisma.payment.create({ data: { invoiceId, amount, date: at(date) } });
  const packageFile = async (y: number, name: string) => {
    let found = "";
    await buildYearPackage(db.prisma, y, at("2030-06-01"), (entry) => {
      if (entry.name.includes(name)) found = new TextDecoder().decode(entry.data);
    });
    return found;
  };

  it("gives 500.00 for a sale of 1'000.00 + 81.00 and an expense of 540.50 with 40.50, in every report", async () => {
    const sale = await invoice("2027-02-01", 1081, [["Normal", 8.1, 1000, 81]], { serviceFrom: at("2027-01-01"), serviceTo: at("2027-01-31") });
    await pay(sale.id, 1081, "2027-02-10");
    await db.prisma.expense.create({ data: { date: at("2027-02-11"), description: "Material", amount: 540.5, vatCode: "Normal", vatPercent: 8.1, vatAmount: 40.5 } });

    expect(await fetchIncomeStatement(db.prisma, 2027)).toMatchObject({
      totalIncome: 1000, totalExpenses: 500, netResult: 500, incomeVat: 81, inputVat: 40.5,
    });
    expect((await fetchPaymentsForYear(db.prisma, 2027))[0]).toMatchObject({ amount: 1081, vatAmount: 81 });

    const data = await fetchAnalyticsData(2027);
    expect(data).toMatchObject({ hasVat: true, annualRevenue: 1000, avgInvoiceAmount: 1000 });
    expect(data.monthlyRevenue[1].amount).toBe(1000);
    expect(data.topCustomers[0].total).toBe(1000);
    expect(data.expensesByCategory[0].total).toBe(500);
    expect((await fetchDrilldownInvoices(2027, 1))[0].totalAmount).toBe(1000);
    expect((await fetchDrilldownIncomeItems(2027, null))[0].totalAmount).toBe(1000);
    expect((await fetchDrilldownExpenses(2027, null))[0].amount).toBe(500);

    // VAT is switched off here: the columns appear because the year has VAT.
    const csv = await (await accountingGET(new Request("http://x/?year=2027"))).text();
    expect(csv.split("\n")[0]).toBe("Datum,Beleg-Nr.,Typ,Kunde,Kategorie,Text,Betrag (CHF),Netto (CHF),MWST (CHF)");
    expect(csv.split("\n")[1]).toMatch(/,1081\.00,1000\.00,81\.00$/);
    expect(csv.split("\n")[2]).toMatch(/,540\.50,500\.00,40\.50$/);
    expect(await packageFile(2027, "journal-")).toBe(csv);

    const overview = (await packageFile(2027, "jahresuebersicht")).split("\n");
    expect(overview).toEqual(expect.arrayContaining([
      "Einnahmen gesamt ohne MWST,1000.00", "Ausgaben gesamt ohne MWST,500.00", "Ergebnis,500.00",
      "MWST auf Einnahmen (nach Zahlungseingang),81.00", "Vorsteuer auf Ausgaben,40.50",
    ]));
    expect(await packageFile(2027, "LIESMICH")).toContain("keine fertige MWST-Abrechnung");

    const invoices = (await (await invoicesGET(new Request("http://x/"))).text()).split("\n");
    expect(invoices[0]).toMatch(/Gutschrift zu,Netto \(CHF\),MWST \(CHF\),Leistung von,Leistung bis$/);
    expect(invoices[1]).toMatch(/,1000\.00,81\.00,1\.1\.2027,31\.1\.2027$/);
  });

  it("splits partial payments over two years, with a credit note between, without losing a Rappen", async () => {
    const doc = await invoice("2027-11-01", 210.7, [["Normal", 8.1, 100, 8.1], ["Reduced", 2.6, 100, 2.6]]);
    await pay(doc.id, 50, "2027-12-20");
    await pay(doc.id, 52.6, "2028-02-01");
    await invoice("2028-01-10", -108.1, [["Normal", 8.1, -100, -8.1]], { creditNoteForId: doc.id });
    // A draft credit note does not count.
    await invoice("2027-12-01", -2.05, [["Reduced", 2.6, -2, -0.05]], { creditNoteForId: doc.id, state: "Draft", documentNumber: null });
    const plain = await invoice("2027-12-01", 80, []);
    await pay(plain.id, 80, "2027-12-21");

    const first = await loadPaymentVat(db.prisma, year(2027));
    const second = await loadPaymentVat(db.prisma, year(2028));
    expect(first.size).toBe(1); // not the invoice without VAT
    expect(totalPaymentVat(first)).toBe(2.54);
    expect(totalPaymentVat(first) + totalPaymentVat(second)).toBeCloseTo(2.6, 10);
    expect((await fetchIncomeStatement(db.prisma, 2027)).totalIncome).toBeCloseTo(50 - 2.54 + 80, 10);
  });

  it("adds the categories up to the annual revenue with mixed rates", async () => {
    const [a, b] = [await category("A"), await category("B")];
    const doc = await invoice("2027-03-01", 210.7, [["Normal", 8.1, 100, 8.1], ["Reduced", 2.6, 100, 2.6]], {}, [a.categoryId, b.categoryId]);
    await pay(doc.id, 33.33, "2027-03-02");
    await pay(doc.id, 177.37, "2027-04-02");
    const data = await fetchAnalyticsData(2027);
    expect(data.annualRevenue).toBeCloseTo(200, 10);
    expect(data.incomeByCategory.reduce((sum, c) => sum + c.total, 0)).toBeCloseTo(200, 10);
  });

  it("leaves an expense without recorded input tax empty and deliberately none at 0.00", async () => {
    await db.prisma.expense.create({ data: { date: at("2027-01-02"), description: "offen", amount: 10 } });
    await db.prisma.expense.create({ data: { date: at("2027-01-03"), description: "keine", amount: 10, vatAmount: 0 } });
    const lines = journalCsv(await fetchJournal(db.prisma, 2027), true).split("\n");
    expect(lines[1]).toMatch(/,10\.00,10\.00,$/);
    expect(lines[2]).toMatch(/,10\.00,10\.00,0\.00$/);
  });

  it("shows nothing about VAT for a year without it", async () => {
    const doc = await invoice("2026-03-01", 99.95, []);
    await pay(doc.id, 99.95, "2026-03-02");
    await db.prisma.expense.create({ data: { date: at("2026-03-03"), description: "Papier", amount: 12.345 } });
    await db.prisma.quote.create({ data: { customerId, date: at("2026-03-01"), validUntil: at("2026-04-01"), totalAmount: 50 } });

    expect(await fetchIncomeStatement(db.prisma, 2026)).toMatchObject({ totalIncome: 99.95, totalExpenses: 12.345, incomeVat: 0, inputVat: 0 });
    expect(await fetchAnalyticsData(2026)).toMatchObject({ hasVat: false, annualRevenue: 99.95, avgInvoiceAmount: 99.95 });
    expect(journalHasVat(await fetchJournal(db.prisma, 2026))).toBe(false);
    for (const name of ["journal-", "jahresuebersicht", "LIESMICH"]) expect(await packageFile(2026, name)).not.toMatch(/MWST|Netto/);
    expect((await (await invoicesGET(new Request("http://x/"))).text()).split("\n")[0]).toBe(
      "Nummer,Datum,Fälligkeit,Kunde,Betrag (CHF),Status,Gutschrift zu"
    );
    expect((await (await quotesGET(new Request("http://x/"))).text()).split("\n")[0]).toBe(
      "Nummer,Datum,Gültig bis,Kunde,Betrag (CHF),Status"
    );
  });
});
