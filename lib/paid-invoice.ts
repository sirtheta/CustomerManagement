/**
 * Payment date of an invoice that was paid in full when it was issued (manual
 * Draft -> Paid, e.g. cash received before sending), else null. Such an invoice
 * needs no Swiss QR payment slip: its PDF prints the payment date instead and
 * the default mail thanks for the payment. An invoice paid after it was issued
 * keeps the QR slip, so a re-rendered PDF matches the one the customer got.
 * Credit notes are never "paid".
 */
export function paidInFullDate(invoice: {
  state?: string | null;
  paidDate?: Date | null;
  paidOnIssue?: boolean | null;
  creditNoteForId?: number | null;
}): Date | null {
  if (invoice.creditNoteForId != null || invoice.state !== "Paid" || !invoice.paidOnIssue) return null;
  return invoice.paidDate ?? null;
}
