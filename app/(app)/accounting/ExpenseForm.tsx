"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionToast } from "@/hooks/use-action-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePickerInput } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { submitKeepingInput } from "@/hooks/submit-keeping-input";
import { changeInputVat, inputVatChoice, type InputVatChoice, type InputVatFields } from "@/lib/expense-vat";
import { InputVatSection } from "./InputVatSection";
import { createExpense, updateExpense, type ExpenseFormState } from "./actions";
import type { Category, Expense } from "@prisma/client";

type SerializedExpense = Omit<Expense, "amount" | "date" | "dueDate" | "paidDate" | "vatPercent" | "vatAmount"> & {
  amount: number;
  vatPercent: number | null;
  vatAmount: number | null;
  date: string;
  dueDate: string | null;
  paidDate: string | null;
};

export type ReceiptInfo = { id: number; name: string; size: number };

type Props = {
  expense?: SerializedExpense;
  categories: Category[];
  receipts?: ReceiptInfo[];
  canDeleteReceipts?: boolean;
  /** The company charges VAT: shows the input tax. */
  vatEnabled?: boolean;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-destructive mt-1" role="alert">
      {message}
    </p>
  );
}

export default function ExpenseForm({ expense, categories, receipts = [], canDeleteReceipts = false, vatEnabled = false }: Props) {
  const router = useRouter();
  const action = expense ? updateExpense.bind(null, expense.id) : createExpense;

  const [state, formAction, isPending] = useActionState<ExpenseFormState, FormData>(
    action,
    {}
  );

  useActionToast(state, expense ? "Ausgabe gespeichert" : "Ausgabe erfasst", { toastErrors: false });
  useEffect(() => {
    if (state.success && state.redirectTo) router.replace(state.redirectTo);
  }, [state, router]);

  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const [removedReceipts, setRemovedReceipts] = useState<number[]>([]);
  const [inputVat, setInputVat] = useState<InputVatFields>({
    choice: (v?.vatCode as InputVatChoice | undefined) ?? (expense ? inputVatChoice(expense) : ""),
    amount: v?.amount ?? expense?.amount.toString() ?? "",
    date: v?.date ?? expense?.date.slice(0, 10) ?? "",
    vatAmount: v?.vatAmount ?? expense?.vatAmount?.toFixed(2) ?? "",
  });
  // A VAT error goes away as soon as one of its fields is edited.
  const [vatEditedAfter, setVatEditedAfter] = useState<ExpenseFormState | null>(null);
  const changeVat = (change: Partial<InputVatFields>) => {
    setInputVat((before) => changeInputVat(before, change));
    setVatEditedAfter(state);
  };
  const [paid, setPaid] = useState(expense ? expense.paidDate !== null : true);

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          {expense ? "Ausgabe bearbeiten" : "Neue Ausgabe"}
        </h1>
        <Button variant="outline" render={<Link href="/accounting" />}>
          Abbrechen
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ausgabendaten</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={formAction} onSubmit={submitKeepingInput(formAction)} className="space-y-4">
            {state.error && !state.fieldErrors && (
              <p className="text-sm text-destructive">{state.error}</p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="description">
                Bezeichnung <span className="text-destructive">*</span>
              </Label>
              <Input
                id="description"
                name="description"
                required
                defaultValue={v?.description ?? expense?.description ?? ""}
                placeholder="z.B. Bürozubehör"
                aria-invalid={!!fe.description}
                aria-describedby={fe.description ? "description-error" : undefined}
              />
              <FieldError id="description-error" message={fe.description} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="date">
                  Datum <span className="text-destructive">*</span>
                </Label>
                <DatePickerInput
                  id="date"
                  name="date"
                  defaultValue={v?.date ?? expense?.date?.slice(0, 10) ?? ""}
                  onChange={(date) => changeVat({ date })}
                />
                <FieldError id="date-error" message={fe.date} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="amount">
                  Betrag (CHF) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="amount"
                  name="amount"
                  type="text"
                  inputMode="decimal"
                  required
                  defaultValue={v?.amount ?? expense?.amount ?? ""}
                  onChange={(e) => changeVat({ amount: e.target.value })}
                  placeholder="0.00"
                  aria-invalid={!!fe.amount}
                  aria-describedby={fe.amount ? "amount-error" : undefined}
                />
                <FieldError id="amount-error" message={fe.amount} />
              </div>
            </div>

            {vatEnabled && <InputVatSection fields={inputVat} onChange={changeVat} errors={vatEditedAfter === state ? {} : fe} />}

            {categories.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="categoryId">Kategorie</Label>
                <Select
                  name="categoryId"
                  defaultValue={expense?.categoryId?.toString() ?? ""}
                >
                  <SelectTrigger id="categoryId" className="w-full">
                    <SelectValue placeholder="Keine Kategorie">
                      {(value: string | null) =>
                        value
                          ? (categories.find((c) => c.categoryId.toString() === value)?.name ?? value)
                          : "Keine Kategorie"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Keine Kategorie</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.categoryId} value={cat.categoryId.toString()}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {categories.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Noch keine Kategorien vorhanden.{" "}
                <Link href="/settings/categories" className="underline">
                  Kategorien verwalten
                </Link>
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="supplier">Lieferant</Label>
              <Input
                id="supplier"
                name="supplier"
                defaultValue={v?.supplier ?? expense?.supplier ?? ""}
                placeholder="z.B. Muster AG"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="paid"
                checked={paid}
                onChange={(e) => setPaid(e.target.checked)}
              />
              Bezahlt (nicht ankreuzen für offene Lieferantenrechnung)
            </label>

            {/* Hidden, not unmounted: the unused date still travels with the form and is not lost on save. */}
            <div className={paid ? "space-y-1.5 sm:max-w-[50%]" : "hidden"}>
              <Label htmlFor="paidDate">Bezahlt am</Label>
              <DatePickerInput
                id="paidDate"
                name="paidDate"
                clearable
                defaultValue={v?.paidDate ?? expense?.paidDate?.slice(0, 10) ?? ""}
              />
              <p className="text-xs text-muted-foreground">Leer = Datum der Ausgabe.</p>
            </div>
            <div className={paid ? "hidden" : "space-y-1.5 sm:max-w-[50%]"}>
              <Label htmlFor="dueDate">Fällig am</Label>
              <DatePickerInput
                id="dueDate"
                name="dueDate"
                clearable
                defaultValue={v?.dueDate ?? expense?.dueDate?.slice(0, 10) ?? ""}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="receipts">Belege (PDF, JPG, PNG, HEIC, je max. 5 MB)</Label>
              <Input
                id="receipts"
                name="receipts"
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.heic,.heif,application/pdf,image/jpeg,image/png,image/heic,image/heif"
              />
              {receipts.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm">
                  {receipts.map((r) => {
                    const removed = removedReceipts.includes(r.id);
                    return (
                      <li key={r.id} className="flex items-center justify-between gap-2">
                        {removed && <input type="hidden" name="deleteReceiptIds" value={r.id} />}
                        <a
                          href={`/api/expenses/receipts/${r.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className={`underline truncate ${removed ? "line-through text-muted-foreground" : ""}`}
                        >
                          {r.name}
                        </a>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground">
                            {removed
                              ? "wird beim Speichern gelöscht"
                              : `${Math.max(1, Math.round(r.size / 1024))} KB`}
                          </span>
                          {canDeleteReceipts && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setRemovedReceipts((prev) =>
                                  removed ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                                )
                              }
                            >
                              {removed ? "Rückgängig" : "Löschen"}
                            </Button>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notiz</Label>
              <textarea
                id="notes"
                name="notes"
                defaultValue={v?.notes ?? expense?.notes ?? ""}
                rows={3}
                placeholder="Optionale Notiz"
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" render={<Link href="/accounting" />}>
                Abbrechen
              </Button>
              <Button type="submit" disabled={isPending || state.success}>
                {isPending ? "Speichern…" : "Speichern"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
