/**
 * Date an invoice was paid in full, else null. Such an invoice needs no Swiss QR
 * payment slip: its PDF prints the payment date instead and the default mail
 * thanks for the payment (e.g. cash received before the invoice is sent).
 * Credit notes are never "paid".
 */
export function paidInFullDate(invoice: {
  state?: string | null;
  paidDate?: Date | null;
  creditNoteForId?: number | null;
}): Date | null {
  if (invoice.creditNoteForId != null || invoice.state !== "Paid") return null;
  return invoice.paidDate ?? null;
}
