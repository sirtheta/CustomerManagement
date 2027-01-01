import { parseDecimalInput } from "@/lib/decimal-input";
import { includedVatRappen, inputVatError, vatPercentOn, VatRateMissingError, type VatCode } from "@/lib/vat";

/** Codes an expense can contain input tax for. */
export const INPUT_VAT_CODES = ["Normal", "Reduced", "Lodging"] as const satisfies readonly VatCode[];

/** What the form offers: "" = not recorded (all null), "none" = deliberately no input tax (amount 0). */
export type InputVatChoice = "" | (typeof INPUT_VAT_CODES)[number] | "none";

export type ExpenseVat = { vatCode: VatCode | null; vatPercent: number | null; vatAmount: number | null };

function isTaxed(choice: string): choice is (typeof INPUT_VAT_CODES)[number] {
  return (INPUT_VAT_CODES as readonly string[]).includes(choice);
}

function rappenOf(text: string): number {
  return Math.round(parseDecimalInput(text) * 100);
}

/**
 * Input tax from the expense form. `keep` leaves the stored values alone: VAT is off, or the form
 * was opened before it was switched on and has no such field.
 */
export function parseExpenseVat(
  formData: FormData,
  amountRappen: number,
  date: string,
  vatEnabled: boolean
): { data: ExpenseVat } | { keep: true } | { fieldErrors: Record<string, string> } {
  const choice = formData.get("vatCode");
  if (!vatEnabled || typeof choice !== "string") return { keep: true };
  if (choice === "") return { data: { vatCode: null, vatPercent: null, vatAmount: null } };
  if (choice === "none") return { data: { vatCode: null, vatPercent: null, vatAmount: 0 } };
  if (!isTaxed(choice)) return { fieldErrors: { vatCode: "Ungültige Auswahl." } };

  const vatPercent = vatPercentOn(choice, date);
  if (vatPercent === null) return { fieldErrors: { vatCode: new VatRateMissingError(choice).message } };
  const vatRappen = rappenOf(String(formData.get("vatAmount") ?? ""));
  const error = inputVatError(amountRappen, vatRappen);
  if (error) return { fieldErrors: { vatAmount: error } };
  return { data: { vatCode: choice, vatPercent, vatAmount: vatRappen / 100 } };
}

export function inputVatChoice(expense: { vatCode: VatCode | null; vatAmount: number | null }): InputVatChoice {
  if (expense.vatAmount === null) return "";
  return expense.vatCode && isTaxed(expense.vatCode) ? expense.vatCode : "none";
}

export type InputVatFields = { choice: InputVatChoice; amount: string; date: string; vatAmount: string };

/** Rate for the chosen code on the expense date; null = none chosen or none on record for that day. */
export function inputVatPercent(fields: Pick<InputVatFields, "choice" | "date">): number | null {
  return isTaxed(fields.choice) && fields.date ? vatPercentOn(fields.choice, fields.date) : null;
}

/**
 * The form after a change. The tax is suggested anew when amount, choice or the rate behind the
 * date changes; otherwise an amount typed from the receipt stays.
 */
export function changeInputVat(before: InputVatFields, change: Partial<InputVatFields>): InputVatFields {
  const after = { ...before, ...change };
  const percent = inputVatPercent(after);
  if (
    after.choice === before.choice &&
    after.amount === before.amount &&
    percent === inputVatPercent(before)
  ) {
    return after;
  }
  const amountRappen = rappenOf(after.amount);
  const suggestion =
    percent !== null && !Number.isNaN(amountRappen) ? (includedVatRappen(amountRappen, percent) / 100).toFixed(2) : "";
  return { ...after, vatAmount: suggestion };
}
