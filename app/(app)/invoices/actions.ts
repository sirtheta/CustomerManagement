"use server";

import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { ANALYTICS_CACHE_TAG } from "@/lib/cache-tags";
import { InvoiceState } from "@prisma/client";
import { requireAdmin, requireEditor } from "@/lib/permissions";
import { parseDocumentItems, type ParsedItems } from "@/lib/form-parsers";
import { vatRatesFromLines } from "@/lib/vat";
import { loadVatContext, resolveFormVat, vatDraftBlocker } from "@/lib/vat-document";
import { DocumentItemsError } from "@/lib/document-items-error";
import { loadTotalOptions } from "@/lib/total-options";
import { assertCustomerActive } from "@/lib/customer-archive";
import { resolveSenderProfileId } from "@/lib/sender-profile";
import { normalizeTopic } from "@/lib/document-topic";
import type { ActionState } from "@/hooks/use-action-toast";
import logger from "@/lib/logger";
import { logAudit } from "@/lib/audit";
import { customerDisplayName } from "@/lib/customer-display";
import { assignDocumentNumber } from "@/lib/document-number";
import { PaymentError, recordRemainingPayment, syncInvoiceState } from "@/lib/payments";
import { toRappen } from "@/lib/calculations";
import { canTransitionInvoice } from "@/lib/state-manager";
import { swissToday } from "@/lib/date";
import { afterDeleteHref, afterEditHref, forwardFrom, parseFrom, withFrom } from "@/lib/return-to";
import {
  createDocumentWithItems,
  updateDocumentWithItems,
  DocumentLockedError,
  sendDocument,
} from "@/lib/document-actions";
import {
  CreditNoteError,
  alignCreditToOriginal,
  assertCreditWithinOriginal,
  createCreditNoteDraft,
  negateDocumentInput,
} from "@/lib/credit-notes";

const log = logger.child({ module: "invoices" });

export type InvoiceFormState = {
  error?: string;
};

export async function createInvoice(
  _prev: InvoiceFormState,
  formData: FormData
): Promise<InvoiceFormState> {
  const session = await requireEditor();
  const customerIdRaw = formData.get("customerId") as string;
  const customUserText = formData.get("customUserText") as string | null;
  const dateRaw = formData.get("date") as string;
  const dueDateRaw = formData.get("dueDate") as string;

  if (!customerIdRaw || !dateRaw || !dueDateRaw) {
    return { error: "Bitte alle Pflichtfelder ausfüllen." };
  }

  const customerId = parseInt(customerIdRaw, 10);
  const customerError = await assertCustomerActive(prisma, customerId);
  if (customerError) return { error: customerError };

  const sender = await resolveSenderProfileId(prisma, formData.get("senderProfileId"));
  if (sender.error !== undefined) return { error: sender.error };

  const date = new Date(dateRaw);
  const formVat = await resolveFormVat(formData, date);
  if ("error" in formVat) return { error: formVat.error };

  let parsed: ParsedItems;
  const totalOptions = await loadTotalOptions();
  try {
    parsed = parseDocumentItems(formData, { ...totalOptions, vat: formVat.vat });
  } catch (err) {
    log.error({ err }, "createInvoice: invalid items JSON");
    return { error: err instanceof DocumentItemsError ? err.message : "Ungültige Positionsdaten." };
  }

  let newInvoiceId: number;
  try {
    ({ id: newInvoiceId } = await createDocumentWithItems({
      kind: "invoice",
      customerId,
      topic: normalizeTopic(formData.get("topic")),
      customUserText: customUserText || null,
      date,
      dueDate: new Date(dueDateRaw),
      ...parsed,
      serviceFrom: formVat.serviceFrom,
      serviceTo: formVat.serviceTo,
      senderProfileId: sender.id,
    }));
  } catch (err) {
    log.error({ err }, "createInvoice failed");
    return { error: "Rechnung konnte nicht erstellt werden." };
  }

  await logAudit(session, "CREATE", "Invoice", newInvoiceId);
  revalidateTag(ANALYTICS_CACHE_TAG, { expire: 0 });
  redirect(`/invoices/${newInvoiceId}`);
}

export async function updateInvoice(
  id: number,
  _prev: InvoiceFormState,
  formData: FormData
): Promise<InvoiceFormState> {
  const session = await requireEditor();
  const existing = await prisma.invoice.findUnique({
    where: { id },
    select: {
      creditNoteForId: true,
      customerId: true,
      senderProfileId: true,
      serviceFrom: true,
      serviceTo: true,
      creditNoteFor: { select: { vatNumber: true, vatLines: { select: { vatCode: true, vatPercent: true } } } },
    },
  });
  if (!existing) return { error: "Rechnung nicht gefunden." };
  const isCreditNote = existing.creditNoteForId != null;
  const customerIdRaw = formData.get("customerId") as string;
  const customUserText = formData.get("customUserText") as string | null;
  const dateRaw = formData.get("date") as string;
  const dueDateRaw = formData.get("dueDate") as string;

  if (!customerIdRaw || !dateRaw || (!isCreditNote && !dueDateRaw)) {
    return { error: "Bitte alle Pflichtfelder ausfüllen." };
  }

  // A credit note always belongs to the customer of its original; the form
  // only sends a hidden field, which must not be trusted.
  const customerId = isCreditNote ? existing.customerId : parseInt(customerIdRaw, 10);
  // Keeping the current customer is fine (drafts of customers archived later
  // stay editable); moving the draft to an archived one is not.
  const customerError = await assertCustomerActive(prisma, customerId, existing.customerId);
  if (customerError) return { error: customerError };

  // A credit note keeps the sender of its original; the form does not offer the choice.
  let senderProfileId = existing.senderProfileId;
  if (!isCreditNote) {
    const sender = await resolveSenderProfileId(prisma, formData.get("senderProfileId"), existing.senderProfileId);
    if (sender.error !== undefined) return { error: sender.error };
    senderProfileId = sender.id;
  }

  const date = new Date(dateRaw);
  // A credit note follows its original (number, rates, service period), never today's settings.
  const original = existing.creditNoteFor;
  const formVat = isCreditNote
    ? {
        serviceFrom: existing.serviceFrom ?? null,
        serviceTo: existing.serviceTo ?? null,
        vat: original?.vatNumber
          ? {
              vatNumber: original.vatNumber,
              rates: vatRatesFromLines(
                original.vatLines.map((line) => ({ vatCode: line.vatCode, vatPercent: line.vatPercent.toNumber() }))
              ),
              missingRateMessage: "Diese Position hat einen MWST-Satz, der auf der Rechnung nicht vorkommt.",
            }
          : undefined,
      }
    : await resolveFormVat(formData, date);
  if ("error" in formVat) return { error: formVat.error };

  let parsed: ParsedItems;
  const totalOptions = await loadTotalOptions();
  try {
    parsed = parseDocumentItems(formData, { ...totalOptions, vat: formVat.vat });
  } catch (err) {
    log.error({ id, err }, "updateInvoice: invalid items JSON");
    return { error: err instanceof DocumentItemsError ? err.message : "Ungültige Positionsdaten." };
  }

  let input = {
    kind: "invoice" as const,
    customerId,
    topic: normalizeTopic(formData.get("topic")),
    customUserText: customUserText || null,
    date,
    dueDate: isCreditNote ? date : new Date(dueDateRaw),
    ...parsed,
    serviceFrom: formVat.serviceFrom,
    serviceTo: formVat.serviceTo,
    senderProfileId,
  };
  if (isCreditNote) {
    const { items, totalAmount } = parsed;
    if (items.length === 0 || items.some((item) => item.quantity <= 0)) {
      return { error: "Eine Gutschrift braucht mindestens eine Position mit positiver Menge." };
    }
    // Negated below; a negative price would turn the credit note into a charge.
    if (items.some((item) => item.unitPrice < 0)) {
      return { error: "Eine Gutschrift darf keine negativen Preise enthalten." };
    }
    if (toRappen(totalAmount) <= 0) {
      return { error: "Der Betrag der Gutschrift muss grösser als 0 sein." };
    }
    input = negateDocumentInput(input);
    try {
      // The rounding switch may have changed since the original was issued.
      input = {
        ...input,
        totalAmount: await alignCreditToOriginal(
          prisma,
          { id, creditNoteForId: existing.creditNoteForId!, totalAmount: input.totalAmount },
          totalOptions
        ),
      };
      await assertCreditWithinOriginal(prisma, {
        id,
        creditNoteForId: existing.creditNoteForId!,
        totalAmount: input.totalAmount,
      });
    } catch (err) {
      if (err instanceof CreditNoteError) return { error: err.message };
      throw err;
    }
  }

  try {
    await updateDocumentWithItems(id, input);
  } catch (err) {
    if (err instanceof DocumentLockedError) return { error: err.message };
    log.error({ id, err }, "updateInvoice failed");
    return { error: "Rechnung konnte nicht gespeichert werden." };
  }

  await syncInvoiceState({ invoiceId: id, actor: session, source: "edit" });
  await logAudit(session, "UPDATE", "Invoice", id);
  revalidatePath("/accounting/receivables");
  revalidatePath("/dashboard");
  revalidatePath("/invoices/pending");
  revalidateTag(ANALYTICS_CACHE_TAG, { expire: 0 });
  redirect(afterEditHref(`/invoices/${id}`, parseFrom(formData.get("from"))));
}

export async function updateInvoiceStatus(
  id: number,
  state: InvoiceState
): Promise<{ error?: string }> {
  const session = await requireEditor();

  const current = await prisma.invoice.findUnique({
    where: { id },
    select: {
      state: true,
      documentNumber: true,
      totalAmount: true,
      creditNoteForId: true,
      date: true,
      serviceTo: true,
      vatNumber: true,
      vatLines: { select: { vatCode: true, vatPercent: true } },
    },
  });
  if (!current) return { error: "Rechnung nicht gefunden." };
  if (current.state === state) return {};
  if (current.creditNoteForId != null) {
    return { error: "Der Status einer Gutschrift ergibt sich aus dem Versand." };
  }
  // PartiallyPaid results from payments only. Leaving Paid/PartiallyPaid
  // works by deleting the payments, so state and payments never disagree.
  if (state === "PartiallyPaid") {
    return { error: "«Teilbezahlt» ergibt sich aus den erfassten Zahlungen." };
  }
  const hasPayments = (await prisma.payment.count({ where: { invoiceId: id } })) > 0;
  if (hasPayments && state !== "Paid") {
    return { error: "Zum Zurücksetzen zuerst die Zahlungen löschen." };
  }
  if (state === "Paid" && current.state === "Canceled") {
    return { error: "Stornierte Rechnungen können nicht als bezahlt markiert werden." };
  }
  if (!canTransitionInvoice(current.state, state)) {
    return { error: "Dieser Statuswechsel ist nicht erlaubt." };
  }
  // Checked before any change: a zero invoice has nothing to pay, and a
  // Draft must not be turned Sent/numbered for a Paid that then fails.
  if (state === "Paid" && toRappen(current.totalAmount) <= 0) {
    return { error: "Die Rechnung hat keinen offenen Betrag." };
  }

  const NUMBERED_STATES: InvoiceState[] = ["Sent", "Overdue", "Paid"];
  let documentNumber = current.documentNumber;
  if (!current.documentNumber && NUMBERED_STATES.includes(state)) {
    const vatError = vatDraftBlocker(current, await loadVatContext());
    if (vatError) return { error: vatError };
    documentNumber = await assignDocumentNumber("invoice", id, { actor: session });
  }

  if (state === "Paid") {
    // A Draft must become Sent first: payments are not allowed on drafts.
    if (current.state === "Draft") {
      await prisma.invoice.update({ where: { id }, data: { state: "Sent" } });
      await logAudit(session, "STATUS", "Invoice", id, documentNumber ?? undefined, {
        from: "Draft",
        to: "Sent",
      });
    }
    try {
      await recordRemainingPayment({
        invoiceId: id,
        date: swissToday(),
        source: "manual",
        actor: session,
        // Paid when it left Draft (e.g. cash): flagged with the payment, so its PDF has no QR slip.
        onCreated:
          current.state === "Draft"
            ? async (tx) => {
                await tx.invoice.update({ where: { id }, data: { paidOnIssue: true } });
              }
            : undefined,
      });
    } catch (err) {
      if (err instanceof PaymentError) return { error: err.message };
      throw err;
    }
  } else {
    await prisma.invoice.update({ where: { id }, data: { state } });
    await logAudit(session, "STATUS", "Invoice", id, documentNumber ?? undefined, {
      from: current.state,
      to: state,
    });
  }

  // Reminders only make sense while the invoice is Overdue (or PartiallyPaid, which is
  // no manual target and cannot be left by hand); Sent and Paid clear the pending one
  // so it disappears from the Mahnungen list. Paid already did so via the payment.
  if (state !== "Overdue") {
    await prisma.pendingReminder.deleteMany({ where: { invoiceId: id } });
  }
  // A subscription draft waiting for approval is no longer a draft: approving it
  // later would mail an invoice that is already out (or even paid).
  await prisma.pendingEmail.deleteMany({ where: { invoiceId: id } });

  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  revalidatePath("/invoices/reminders");
  revalidatePath("/accounting");
  revalidatePath("/accounting/receivables");
  revalidatePath("/dashboard");
  revalidateTag(ANALYTICS_CACHE_TAG, { expire: 0 });
  return {};
}

export async function deleteInvoice(id: number, from?: string | null): Promise<{ error?: string }> {
  const session = await requireAdmin();
  const inv = await prisma.invoice.findUnique({
    where: { id },
    select: {
      documentNumber: true,
      state: true,
      creditNoteForId: true,
      customer: { select: { company: true, contactPerson: true, contactInsteadOfCompany: true } },
    },
  });
  if (!inv) return { error: "Rechnung nicht gefunden." };
  if (inv.state !== "Draft") {
    return {
      error: "Versendete Rechnungen können nicht gelöscht werden. Stattdessen eine Gutschrift erstellen.",
    };
  }
  // A draft with a number was mailed but its booking failed (see recordSend), so it must stay.
  if (inv.documentNumber !== null) {
    return { error: "Die Rechnung hat bereits eine Nummer und wurde möglicherweise versendet. Sie kann nicht gelöscht werden." };
  }
  const paymentCount = await prisma.payment.count({ where: { invoiceId: id } });
  if (paymentCount > 0) {
    return { error: "Die Rechnung hat erfasste Zahlungen. Bitte zuerst die Zahlungen löschen." };
  }

  try {
    // Item.invoice has no onDelete (SET NULL), so the items would stay behind as orphans.
    await prisma.$transaction([
      prisma.item.deleteMany({ where: { invoiceId: id } }),
      prisma.invoice.delete({ where: { id } }),
    ]);
  } catch (err) {
    log.error({ id, err }, "deleteInvoice failed");
    return { error: "Rechnung konnte nicht gelöscht werden. Es bestehen noch verknüpfte Daten." };
  }
  // Only unnumbered drafts get here, so there is no number for entityRef; the customer identifies the draft.
  await logAudit(session, "DELETE", "Invoice", id, undefined, {
    customer: customerDisplayName(inv.customer),
    ...(inv.creditNoteForId != null && { creditNoteFor: inv.creditNoteForId }),
  });
  revalidatePath("/invoices");
  revalidateTag(ANALYTICS_CACHE_TAG, { expire: 0 });
  if (inv.creditNoteForId != null) {
    revalidatePath(`/invoices/${inv.creditNoteForId}`);
    redirect(withFrom(`/invoices/${inv.creditNoteForId}?flash=credit-note-deleted`, parseFrom(from)));
  }
  redirect(afterDeleteHref("/invoices", "invoice-deleted", parseFrom(from)));
}

export async function createCreditNote(invoiceId: number, from?: string | null): Promise<{ error?: string }> {
  const session = await requireEditor();
  let creditId: number;
  try {
    creditId = await createCreditNoteDraft(invoiceId);
  } catch (err) {
    if (err instanceof CreditNoteError) return { error: err.message };
    log.error({ invoiceId, err }, "createCreditNote failed");
    return { error: "Gutschrift konnte nicht erstellt werden." };
  }
  await logAudit(session, "CREATE", "Invoice", creditId, undefined, { creditNoteFor: invoiceId });
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
  redirect(withFrom(`/invoices/${creditId}/edit`, forwardFrom(parseFrom(from))));
}

export async function sendInvoice(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireEditor();

  const idRaw = formData.get("invoiceId") as string;
  const invoiceId = parseInt(idRaw, 10);
  if (isNaN(invoiceId)) return { error: "Ungültige Rechnungs-ID." };

  const to = ((formData.get("to") as string) ?? "").trim();
  const subject = ((formData.get("subject") as string) ?? "").trim();
  const body = ((formData.get("body") as string) ?? "").trim();
  if (!to) return { error: "Bitte eine Empfänger-E-Mail-Adresse angeben." };

  const result = await sendDocument({ kind: "invoice", id: invoiceId, to, subject, body, actor: session });
  if (result.error) return { error: result.error };
  return { success: true, _ts: Date.now() };
}
