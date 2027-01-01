import type { PrismaClient } from "@prisma/client";
import { toRappen } from "@/lib/calculations";
import { customerDisplayName } from "@/lib/customer-display";
import { expenseNet, loadPaymentVat, totalPaymentVat } from "@/lib/vat-reporting";

export type MonthlyResult = {
  month: string;
  monthIndex: number;
  income: number;
  expenses: number;
  net: number;
};

/** All amounts without VAT; documents and expenses without VAT count in full. */
export type IncomeStatement = {
  selectedYear: number;
  totalIncome: number;
  totalExpenses: number;
  netResult: number;
  /** Tax in the payments received. */
  incomeVat: number;
  /** Recorded input tax. */
  inputVat: number;
  monthlyResults: MonthlyResult[];
  availableYears: number[];
};

const MONTH_LABELS = [
  "Jan", "Feb", "Mär", "Apr", "Mai", "Jun",
  "Jul", "Aug", "Sep", "Okt", "Nov", "Dez",
];

export async function fetchIncomeStatement(prisma: PrismaClient, year: number): Promise<IncomeStatement> {
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year + 1, 0, 1);

  const [payments, expenses, paymentVat, paymentDateRange, expenseDateRange] = await Promise.all([
    prisma.payment.findMany({
      where: { date: { gte: yearStart, lt: yearEnd } },
      select: { id: true, date: true, amount: true },
    }),
    prisma.expense.findMany({
      where: { date: { gte: yearStart, lt: yearEnd } },
      select: { date: true, amount: true, vatAmount: true },
    }),
    loadPaymentVat(prisma, { gte: yearStart, lt: yearEnd }),
    prisma.payment.aggregate({ _min: { date: true }, _max: { date: true } }),
    prisma.expense.aggregate({ _min: { date: true }, _max: { date: true } }),
  ]);

  const incomeByMonth = new Array(12).fill(0) as number[];
  for (const pay of payments) {
    incomeByMonth[pay.date.getMonth()] += pay.amount.toNumber() - (paymentVat.get(pay.id) ?? 0) / 100;
  }

  const expensesByMonth = new Array(12).fill(0) as number[];
  for (const exp of expenses) {
    expensesByMonth[exp.date.getMonth()] += expenseNet(exp);
  }

  const monthlyResults: MonthlyResult[] = MONTH_LABELS.map((month, i) => ({
    month,
    monthIndex: i,
    income: incomeByMonth[i],
    expenses: expensesByMonth[i],
    net: incomeByMonth[i] - expensesByMonth[i],
  }));

  const totalIncome = incomeByMonth.reduce((sum, v) => sum + v, 0);
  const totalExpenses = expensesByMonth.reduce((sum, v) => sum + v, 0);

  const years = new Set<number>();
  if (paymentDateRange._min.date) years.add(paymentDateRange._min.date.getFullYear());
  if (paymentDateRange._max.date) years.add(paymentDateRange._max.date.getFullYear());
  if (expenseDateRange._min.date) years.add(expenseDateRange._min.date.getFullYear());
  if (expenseDateRange._max.date) years.add(expenseDateRange._max.date.getFullYear());
  years.add(new Date().getFullYear());
  // Fill the gaps between the extremes so the dropdown offers every year in
  // between, not just years that happen to have data on either boundary.
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  for (let y = minYear; y <= maxYear; y++) years.add(y);
  const availableYears = Array.from(years).sort((a, b) => b - a);

  return {
    selectedYear: year,
    totalIncome,
    totalExpenses,
    netResult: totalIncome - totalExpenses,
    incomeVat: totalPaymentVat(paymentVat),
    inputVat: expenses.reduce((sum, exp) => sum + toRappen(exp.vatAmount ?? 0), 0) / 100,
    monthlyResults,
    availableYears,
  };
}

export type IncomeRow = {
  id: number;
  invoiceId: number;
  documentNumber: string | null;
  topic: string | null;
  customerName: string;
  paidDate: string;
  /** Gross, as received. */
  amount: number;
  /** Tax contained in `amount`; 0 for an invoice without VAT. */
  vatAmount: number;
};

export async function fetchPaymentsForYear(prisma: PrismaClient, year: number): Promise<IncomeRow[]> {
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year + 1, 0, 1);

  const paymentVat = await loadPaymentVat(prisma, { gte: yearStart, lt: yearEnd });
  const payments = await prisma.payment.findMany({
    where: { date: { gte: yearStart, lt: yearEnd } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
    select: {
      id: true,
      date: true,
      amount: true,
      invoice: {
        select: {
          id: true,
          documentNumber: true,
          topic: true,
          customer: { select: { company: true, contactPerson: true, contactInsteadOfCompany: true } },
        },
      },
    },
  });

  return payments.map((p) => ({
    id: p.id,
    invoiceId: p.invoice.id,
    documentNumber: p.invoice.documentNumber,
    topic: p.invoice.topic,
    customerName: customerDisplayName(p.invoice.customer),
    paidDate: p.date.toISOString(),
    amount: p.amount.toNumber(),
    vatAmount: (paymentVat.get(p.id) ?? 0) / 100,
  }));
}

export type ExpenseRow = {
  id: number;
  date: string;
  description: string;
  categoryName: string | null;
  /** Gross, as on the receipt. */
  amount: number;
  /** Input tax contained in `amount`; null = not recorded, 0 = deliberately none. */
  vatAmount: number | null;
  supplier: string | null;
  dueDate: string | null;
  paidDate: string | null;
  receiptCount: number;
};

export async function fetchExpensesForYear(prisma: PrismaClient, year: number): Promise<ExpenseRow[]> {
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year + 1, 0, 1);

  const expenses = await prisma.expense.findMany({
    where: { date: { gte: yearStart, lt: yearEnd } },
    orderBy: { date: "desc" },
    include: {
      category: { select: { name: true } },
      _count: { select: { receipts: true } },
    },
  });

  return expenses.map((exp) => ({
    id: exp.id,
    date: exp.date.toISOString(),
    description: exp.description,
    categoryName: exp.category?.name ?? null,
    amount: exp.amount.toNumber(),
    vatAmount: exp.vatAmount?.toNumber() ?? null,
    supplier: exp.supplier,
    dueDate: exp.dueDate?.toISOString() ?? null,
    paidDate: exp.paidDate?.toISOString() ?? null,
    receiptCount: exp._count.receipts,
  }));
}
