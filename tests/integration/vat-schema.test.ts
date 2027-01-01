import { describe, it, expect } from "vitest";
import { createTestDatabase, createValidTestCustomer } from "../test-utils";

describe("VAT schema", () => {
  const db = createTestDatabase();

  async function seedInvoice() {
    const customer = await db.prisma.customer.create({ data: createValidTestCustomer() });
    return db.prisma.invoice.create({
      data: {
        customerId: customer.customerId,
        date: new Date("2027-01-01"),
        dueDate: new Date("2027-01-31"),
        totalAmount: 108.1,
        vatNumber: "CHE-116.281.710",
        serviceFrom: new Date("2026-12-01"),
        serviceTo: new Date("2026-12-31"),
        vatLines: { create: [{ vatCode: "Normal", vatPercent: 8.1, netAmount: 100, vatAmount: 8.1 }] },
      },
      include: { vatLines: true },
    });
  }

  it("stores the VAT lines and deletes them with the invoice", async () => {
    const invoice = await seedInvoice();
    expect(invoice.vatLines[0].vatPercent.toNumber()).toBe(8.1);
    expect(invoice.vatLines[0].vatAmount.toNumber()).toBe(8.1);
    await db.prisma.invoice.delete({ where: { id: invoice.id } });
    expect(await db.prisma.documentVatLine.count()).toBe(0);
  });

  it("allows one line per code and document", async () => {
    const invoice = await seedInvoice();
    await expect(
      db.prisma.documentVatLine.create({
        data: { invoiceId: invoice.id, vatCode: "Normal", vatPercent: 8.1, netAmount: 1, vatAmount: 0.08 },
      })
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("defaults to no VAT on documents and expenses and to the normal rate in the catalog", async () => {
    const service = await db.prisma.service.create({ data: { name: "Beratung", unit: "Hour", unitPrice: 100 } });
    expect(service.vatCode).toBe("Normal");
    const template = await db.prisma.invoiceTemplate.create({
      data: { name: "Hosting", items: { create: [{ name: "Hosting", unit: "Month", unitPrice: 10, quantity: 1 }] } },
      include: { items: true },
    });
    expect(template.items[0].vatCode).toBe("Normal");
    const expense = await db.prisma.expense.create({ data: { date: new Date("2027-01-01"), description: "Papier", amount: 10 } });
    expect(expense).toMatchObject({ vatCode: null, vatPercent: null, vatAmount: null });
    const customer = await db.prisma.customer.create({ data: createValidTestCustomer() });
    const plain = await db.prisma.invoice.create({
      data: {
        customerId: customer.customerId,
        date: new Date("2027-01-01"),
        dueDate: new Date("2027-01-31"),
        totalAmount: 10,
        items: { create: [{ name: "Papier", unit: "Piece", unitPrice: 10, quantity: 1, totalAmount: 10 }] },
      },
      include: { items: true, vatLines: true },
    });
    expect(plain).toMatchObject({ vatNumber: null, serviceFrom: null, serviceTo: null, vatLines: [] });
    expect(plain.items[0]).toMatchObject({ vatCode: null, vatPercent: null });
  });
});
