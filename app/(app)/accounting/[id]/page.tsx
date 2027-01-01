import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import ExpenseForm from "../ExpenseForm";
import DeleteExpenseButton from "../DeleteExpenseButton";
import { hasRole, isEditorSession, requireSession } from "@/lib/permissions";
import { EditorOnlyNotice } from "@/components/editor-only-notice";
import { UserRole } from "@prisma/client";
import { loadVatContext } from "@/lib/vat-document";
import { requireModule } from "@/lib/module-guard";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditExpensePage({ params }: Props) {
  await requireModule("accounting");
  const session = await requireSession();
  if (!isEditorSession(session)) return <EditorOnlyNotice />;
  // Deleting expenses and receipts requires an Admin
  const isAdmin = session ? hasRole(session, [UserRole.Admin]) : false;
  const { id } = await params;
  const expenseId = parseInt(id, 10);

  const [expense, categories, receipts, vatContext] = await Promise.all([
    prisma.expense.findUnique({ where: { id: expenseId } }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.expenseReceipt.findMany({
      where: { expenseId },
      select: { id: true, name: true, size: true },
      orderBy: { id: "asc" },
    }),
    loadVatContext(),
  ]);

  if (!expense) notFound();

  const serializedExpense = {
    ...expense,
    amount: expense.amount.toNumber(),
    vatPercent: expense.vatPercent?.toNumber() ?? null,
    vatAmount: expense.vatAmount?.toNumber() ?? null,
    date: expense.date.toISOString(),
    dueDate: expense.dueDate?.toISOString() ?? null,
    paidDate: expense.paidDate?.toISOString() ?? null,
  };

  return (
    <div className="space-y-6">
      <ExpenseForm
        expense={serializedExpense}
        categories={categories}
        receipts={receipts}
        canDeleteReceipts={isAdmin}
        vatEnabled={vatContext !== null}
      />
      {isAdmin && (
        <div className="max-w-2xl flex justify-start">
          <DeleteExpenseButton expenseId={expenseId} />
        </div>
      )}
    </div>
  );
}
