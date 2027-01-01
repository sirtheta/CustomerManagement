"use server";

import { effectivePaymentTermDays } from "@/lib/customer-billing";
import { assertCustomerActive, CUSTOMER_ARCHIVED_ERROR } from "@/lib/customer-archive";
import { resolveSenderProfileId } from "@/lib/sender-profile";
import { normalizeTopic } from "@/lib/document-topic";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { QuoteState } from "@prisma/client";
import { requireAdmin, requireEditor } from "@/lib/permissions";
import { assignDocumentNumber } from "@/lib/document-number";
import { parseDocumentItems, type ParsedItems } from "@/lib/form-parsers";
import { calculateInvoiceTotal, toRappen } from "@/lib/calculations";
import { applyVat, vatDateOf, vatLineColumns, vatRatesOn, VatRateMissingError } from "@/lib/vat";
import { isVatCurrent, loadVatContext, resolveFormVat, vatDraftBlocker } from "@/lib/vat-document";
import { DocumentItemsError } from "@/lib/document-items-error";
import { loadTotalOptions } from "@/lib/total-options";
import { logAudit } from "@/lib/audit";
import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionState } from "@/hooks/use-action-toast";
import logger from "@/lib/logger";
import { ANALYTICS_CACHE_TAG } from "@/lib/cache-tags";
import {
  createDocumentWithItems,
  updateDocumentWithItems,
  sendDocument,
} from "@/lib/document-actions";
import { requireModule } from "@/lib/module-guard";
import { afterDeleteHref, afterEditHref, parseFrom } from "@/lib/return-to";
import { acquireSendLock, SEND_IN_PROGRESS_ERROR } from "@/lib/send-lock";

const log = logger.child({ module: "quotes" });

export type QuoteFormState = {
  error?: string;
};

export async function createQuote(
  _prev: QuoteFormState,
  formData: FormData
): Promise<QuoteFormState> {
  const session = await requireEditor();
  await requireModule("quotes");
  const customerIdRaw = formData.get("customerId") as string;
  const customUserText = formData.get("customUserText") as string | null;
  const closingText = (formData.get("closingText") as string | null)?.trim().slice(0, 500) ?? "";
  const dateRaw = formData.get("date") as string;
  const validUntilRaw = formData.get("validUntil") as string;

  if (!customerIdRaw || !dateRaw || !validUntilRaw) {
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
    log.error({ err }, "createQuote: invalid items JSON");
    return { error: err instanceof DocumentItemsError ? err.message : "Ungültige Positionsdaten." };
  }

  let newQuoteId: number;
  try {
    ({ id: newQuoteId } = await createDocumentWithItems({
      kind: "quote",
      customerId,
      topic: normalizeTopic(formData.get("topic")),
      customUserText: customUserText || null,
      closingText: closingText || null,
      date,
      validUntil: new Date(validUntilRaw),
      ...parsed,
      serviceFrom: formVat.serviceFrom,
      serviceTo: formVat.serviceTo,
      senderProfileId: sender.id,
    }));
  } catch (err) {
    log.error({ err }, "createQuote failed");
    return { error: "Offerte konnte nicht erstellt werden." };
  }

  await logAudit(session, "CREATE", "Quote", newQuoteId);
  redirect(`/quotes/${newQuoteId}`);
}

export async function updateQuote(
  id: number,
  _prev: QuoteFormState,
  formData: FormData
): Promise<QuoteFormState> {
  const session = await requireEditor();
  await requireModule("quotes");
  const customerIdRaw = formData.get("customerId") as string;
  const customUserText = formData.get("customUserText") as string | null;
  const closingText = (formData.get("closingText") as string | null)?.trim().slice(0, 500) ?? "";
  const dateRaw = formData.get("date") as string;
  const validUntilRaw = formData.get("validUntil") as string;

  if (!customerIdRaw || !dateRaw || !validUntilRaw) {
    return { error: "Bitte alle Pflichtfelder ausfüllen." };
  }

  const customerId = parseInt(customerIdRaw, 10);
  // Keeping the current customer is fine (drafts of customers archived later
  // stay editable); moving the quote to an archived one is not.
  const existing = await prisma.quote.findUnique({ where: { id }, select: { customerId: true, senderProfileId: true } });
  if (!existing) return { error: "Offerte nicht gefunden." };
  const customerError = await assertCustomerActive(prisma, customerId, existing.customerId);
  if (customerError) return { error: customerError };
  const sender = await resolveSenderProfileId(prisma, formData.get("senderProfileId"), existing.senderProfileId);
  if (sender.error !== undefined) return { error: sender.error };

  const date = new Date(dateRaw);
  const formVat = await resolveFormVat(formData, date);
  if ("error" in formVat) return { error: formVat.error };

  let parsed: ParsedItems;
  const totalOptions = await loadTotalOptions();
  try {
    parsed = parseDocumentItems(formData, { ...totalOptions, vat: formVat.vat });
  } catch (err) {
    log.error({ id, err }, "updateQuote: invalid items JSON");
    return { error: err instanceof DocumentItemsError ? err.message : "Ungültige Positionsdaten." };
  }

  try {
    await updateDocumentWithItems(id, {
      kind: "quote",
      customerId,
      topic: normalizeTopic(formData.get("topic")),
      customUserText: customUserText || null,
      closingText: closingText || null,
      date,
      validUntil: new Date(validUntilRaw),
      ...parsed,
      serviceFrom: formVat.serviceFrom,
      serviceTo: formVat.serviceTo,
      senderProfileId: sender.id,
    });
  } catch (err) {
    log.error({ id, err }, "updateQuote failed");
    return { error: "Offerte konnte nicht gespeichert werden." };
  }

  await logAudit(session, "UPDATE", "Quote", id);
  redirect(afterEditHref(`/quotes/${id}`, parseFrom(formData.get("from"))));
}

export async function updateQuoteStatus(
  id: number,
  state: QuoteState
): Promise<{ error?: string }> {
  const session = await requireEditor();
  await requireModule("quotes");
  const current = await prisma.quote.findUnique({
    where: { id },
    select: {
      state: true,
      documentNumber: true,
      date: true,
      serviceTo: true,
      vatNumber: true,
      vatLines: { select: { vatCode: true, vatPercent: true } },
    },
  });
  if (!current) return { error: "Offerte nicht gefunden." };
  let documentNumber = current.documentNumber;
  if (!current.documentNumber && (state === "Sent" || state === "Accepted")) {
    const vatError = vatDraftBlocker(current, await loadVatContext());
    if (vatError) return { error: vatError };
    documentNumber = await assignDocumentNumber("quote", id, { actor: session });
  }
  await prisma.quote.update({ where: { id }, data: { state } });
  await logAudit(session, "STATUS", "Quote", id, documentNumber ?? undefined, { from: current.state, to: state });
  return {};
}

export async function deleteQuote(id: number, from?: string | null): Promise<{ error?: string }> {
  const session = await requireAdmin();
  await requireModule("quotes");
  const q = await prisma.quote.findUnique({ where: { id }, select: { documentNumber: true } });
  try {
    // Item.quote has no onDelete (SET NULL), so the items would stay behind as orphans.
    // Task.quote is SET NULL too: the open follow-up would stay open without its quote.
    await prisma.$transaction([
      prisma.task.updateMany({ where: { quoteId: id, doneAt: null }, data: { doneAt: new Date() } }),
      prisma.item.deleteMany({ where: { quoteId: id } }),
      prisma.quote.delete({ where: { id } }),
    ]);
  } catch (err) {
    log.error({ id, err }, "deleteQuote failed");
    return { error: "Offerte konnte nicht gelöscht werden. Es bestehen noch verknüpfte Daten." };
  }
  await logAudit(session, "DELETE", "Quote", id, q?.documentNumber ?? undefined);
  revalidatePath("/quotes");
  redirect(afterDeleteHref("/quotes", "quote-deleted", parseFrom(from)));
}

export async function sendQuote(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireEditor();
  await requireModule("quotes");

  const quoteId = parseInt(formData.get("quoteId") as string, 10);
  if (isNaN(quoteId)) return { error: "Ungültige Offerten-ID." };

  const to = ((formData.get("to") as string) ?? "").trim();
  const subject = ((formData.get("subject") as string) ?? "").trim();
  const body = ((formData.get("body") as string) ?? "").trim();
  if (!to) return { error: "Bitte eine Empfänger-E-Mail-Adresse angeben." };

  const result = await sendDocument({ kind: "quote", id: quoteId, to, subject, body, actor: session });
  if (result.error) return { error: result.error };
  return { success: true, _ts: Date.now() };
}

function findQuoteForConversion(quoteId: number) {
  return prisma.quote.findUnique({
    where: { id: quoteId },
    include: { items: true, vatLines: true, customer: { select: { paymentTermDays: true, archivedAt: true } } },
  });
}

const ALREADY_CONVERTED_ERROR =
  "Diese Offerte wurde bereits in eine Rechnung umgewandelt.";

/** `again` is the explicit «Trotzdem eine weitere Rechnung erstellen» of the confirm dialog. */
export async function convertQuoteToInvoice(
  quoteId: number,
  options: { again?: boolean } = {}
): Promise<{ error?: string }> {
  const session = await requireEditor();
  await requireModule("quotes");
  const quote = await findQuoteForConversion(quoteId);

  if (!quote) return { error: "Offerte nicht gefunden." };
  // No new invoice for an archived customer; restoring the customer first is the way.
  if (quote.customer.archivedAt) return { error: CUSTOMER_ARCHIVED_ERROR };

  // One conversion per quote at a time: a double click or a second tab must not pass the check together
  const release = acquireSendLock(`quote-convert-${quoteId}`);
  if (!release) return { error: SEND_IN_PROGRESS_ERROR };
  try {
    if (!options.again && (await prisma.invoice.findFirst({ where: { sourceQuoteId: quoteId }, select: { id: true } }))) {
      return { error: ALREADY_CONVERTED_ERROR };
    }
    return await convertLocked(session, quote, quoteId);
  } finally {
    release();
  }
}

/**
 * VAT of the invoice made from a quote: copied as printed while it still fits the settings and the
 * rates of the invoice, recalculated otherwise (switched on or off meanwhile, rate change).
 */
async function convertedVat(
  quote: NonNullable<Awaited<ReturnType<typeof findQuoteForConversion>>>,
  invoiceDate: Date,
  context: Awaited<ReturnType<typeof loadVatContext>>
) {
  if (isVatCurrent({ ...quote, date: invoiceDate }, context)) {
    if (!quote.vatNumber) return { recalculated: false, totalAmount: quote.totalAmount, document: {}, items: [] };
    return {
      recalculated: false,
      totalAmount: quote.totalAmount,
      document: {
        vatNumber: quote.vatNumber,
        serviceFrom: quote.serviceFrom,
        serviceTo: quote.serviceTo,
        vatLines: {
          create: quote.vatLines.map(({ vatCode, vatPercent, netAmount, vatAmount }) => ({
            vatCode,
            vatPercent,
            netAmount,
            vatAmount,
          })),
        },
      },
      items: quote.items.map(({ vatCode, vatPercent }) => ({ vatCode, vatPercent })),
    };
  }

  const options = await loadTotalOptions();
  const discountPercent = quote.discountPercent.toNumber();
  const items = quote.items.map((item) => ({
    quantity: item.quantity.toNumber(),
    unitPrice: item.unitPrice.toNumber(),
    discountPercent: item.discountPercent.toNumber(),
    vatCode: item.vatCode ?? ("Normal" as const),
  }));
  if (!context) {
    return {
      recalculated: true,
      totalAmount: calculateInvoiceTotal(items, discountPercent, options),
      document: {},
      items: [],
    };
  }
  const result = applyVat({
    items,
    discountPercent,
    vatNumber: context.vatNumber,
    rates: vatRatesOn(vatDateOf({ date: invoiceDate, serviceTo: quote.serviceTo })),
    options,
  });
  return {
    recalculated: true,
    totalAmount: result.totalAmount,
    document: {
      vatNumber: result.vat.vatNumber,
      serviceFrom: quote.serviceFrom,
      serviceTo: quote.serviceTo,
      vatLines: { create: result.vat.lines.map(vatLineColumns) },
    },
    items: result.items.map(({ vatCode, vatPercent }) => ({ vatCode, vatPercent })),
  };
}

async function convertLocked(
  session: Awaited<ReturnType<typeof requireEditor>>,
  quote: NonNullable<Awaited<ReturnType<typeof findQuoteForConversion>>>,
  quoteId: number
): Promise<{ error?: string }> {
  const vatContext = await loadVatContext();
  const vatError = vatDraftBlocker(quote, vatContext);
  if (vatError) return { error: vatError };

  const settings = await prisma.applicationSettings.findFirst();
  const paymentTermDays = effectivePaymentTermDays(quote.customer, settings?.defaultPaymentTermDays ?? 30);

  const today = new Date();
  const dueDate = new Date(today);
  dueDate.setDate(dueDate.getDate() + paymentTermDays);

  // Before the quote gets a number: a rate may be missing.
  let vat: Awaited<ReturnType<typeof convertedVat>>;
  try {
    vat = await convertedVat(quote, today, vatContext);
  } catch (err) {
    if (err instanceof VatRateMissingError) return { error: err.message };
    throw err;
  }

  const quoteNumber =
    quote.documentNumber ?? (await assignDocumentNumber("quote", quoteId, { actor: session }));

  let newInvoiceId: number;

  await prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.create({
      data: {
        customerId: quote.customerId,
        topic: quote.topic,
        customUserText: quote.customUserText,
        date: today,
        dueDate,
        totalAmount: vat.totalAmount,
        ...vat.document,
        discountPercent: quote.discountPercent,
        senderProfileId: quote.senderProfileId,
        state: "Draft",
        sourceQuoteId: quoteId,
      },
    });

    newInvoiceId = invoice.id;

    if (quote.items.length > 0) {
      await tx.item.createMany({
        data: quote.items.map((item, i) => ({
          invoiceId: invoice.id,
          name: item.name,
          description: item.description,
          unit: item.unit,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          discountPercent: item.discountPercent,
          totalAmount: item.totalAmount,
          customText: item.customText,
          categoryId: item.categoryId,
          ...vat.items[i],
        })),
      });
    }

    await tx.quote.update({
      where: { id: quoteId },
      data: { state: "Accepted" },
    });
  });

  await logAudit(session, "CREATE", "Invoice", newInvoiceId!, undefined, {
    fromQuoteId: quoteId,
    fromQuote: quoteNumber,
    ...(vat.recalculated
      ? { vatRecalculated: true, quoteTotal: quote.totalAmount.toNumber(), invoiceTotal: Number(vat.totalAmount) }
      : {}),
  });
  await logAudit(session, "STATUS", "Quote", quoteId, quoteNumber, { from: quote.state, to: "Accepted" });

  revalidateTag(ANALYTICS_CACHE_TAG, { expire: 0 });

  // Only the amount matters to the user; a mere change of the VAT number is in the audit log.
  const amountChanged = vat.recalculated && toRappen(vat.totalAmount) !== toRappen(quote.totalAmount);
  redirect(`/invoices/${newInvoiceId!}${amountChanged ? "?flash=vat-recalculated" : ""}`);
}
