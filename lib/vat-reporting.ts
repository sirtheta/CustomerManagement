import type { PrismaClient } from "@prisma/client";
import { toRappen } from "@/lib/calculations";
import { splitPayments } from "@/lib/vat";

type Money = { toNumber(): number };

/** Tax contained in payments, by payment id and in Rappen. Payments of invoices without VAT are not in it. */
export type PaymentVat = ReadonlyMap<number, number>;

const sumVatRappen = (lines: { vatAmount: Money }[]) => lines.reduce((sum, line) => sum + toRappen(line.vatAmount), 0);

/**
 * Tax in the payments of a period. Every report takes its net income from here, so they all agree.
 * Starts from the invoices, because splitting a payment needs all payments and sent credit notes
 * of its invoice, also those of other years.
 */
export async function loadPaymentVat(
  db: Pick<PrismaClient, "invoice">,
  range: { gte: Date; lt: Date }
): Promise<PaymentVat> {
  const vatLines = { select: { vatAmount: true } } as const;
  const invoices = await db.invoice.findMany({
    where: { vatNumber: { not: null }, creditNoteForId: null, payments: { some: { date: range } } },
    select: {
      totalAmount: true,
      vatLines,
      payments: { select: { id: true, date: true, amount: true } },
      creditNotes: { where: { state: { not: "Draft" } }, select: { date: true, totalAmount: true, vatLines } },
    },
  });

  const vatByPayment = new Map<number, number>();
  for (const invoice of invoices) {
    const shares = splitPayments(
      { totalRappen: toRappen(invoice.totalAmount), vatRappen: sumVatRappen(invoice.vatLines) },
      // Stored negated, `splitPayments` wants them positive.
      invoice.creditNotes.map((credit) => ({
        date: credit.date,
        totalRappen: -toRappen(credit.totalAmount),
        vatRappen: -sumVatRappen(credit.vatLines),
      })),
      invoice.payments.map((payment) => ({ id: payment.id, date: payment.date, rappen: toRappen(payment.amount) }))
    );
    for (const payment of invoice.payments) {
      if (payment.date >= range.gte && payment.date < range.lt) {
        vatByPayment.set(payment.id, shares.get(payment.id)!.vatRappen);
      }
    }
  }
  return vatByPayment;
}

/** Tax of all payments of the period, in francs. */
export function totalPaymentVat(paymentVat: PaymentVat): number {
  return [...paymentVat.values()].reduce((sum, rappen) => sum + rappen, 0) / 100;
}

/** An expense less its input tax, in francs; the full amount while none is recorded. */
export function expenseNet(expense: { amount: Money; vatAmount?: Money | null }): number {
  const gross = expense.amount.toNumber();
  return expense.vatAmount ? (toRappen(gross) - toRappen(expense.vatAmount)) / 100 : gross;
}

/** An invoice or quote less its tax, in francs; a 5-Rappen rounding counts as net, as in `splitPayments`. */
export function documentNet(doc: { totalAmount: Money; vatLines: { vatAmount: Money }[] }): number {
  const gross = doc.totalAmount.toNumber();
  return doc.vatLines.length > 0 ? (toRappen(gross) - sumVatRappen(doc.vatLines)) / 100 : gross;
}

type ExportDocument = {
  vatNumber: string | null;
  totalAmount: Money;
  vatLines: { vatAmount: Money }[];
  serviceFrom: Date | null;
  serviceTo: Date | null;
};

/** Extra columns at the end of the invoice and quote exports; empty arrays unless VAT is on or a document has it. */
export function documentVatColumns(docs: ExportDocument[], vatEnabled: boolean): { headers: string[]; row: (doc: ExportDocument) => string[] } {
  if (!vatEnabled && !docs.some((doc) => doc.vatNumber)) return { headers: [], row: () => [] };
  const day = (date: Date | null) => date?.toLocaleDateString("de-CH") ?? "";
  return {
    headers: ["Netto (CHF)", "MWST (CHF)", "Leistung von", "Leistung bis"],
    row: (doc) => [
      documentNet(doc).toFixed(2),
      (sumVatRappen(doc.vatLines) / 100).toFixed(2),
      day(doc.serviceFrom),
      day(doc.serviceTo),
    ],
  };
}
