import prisma from "@/lib/prisma";
import { vatContextOf } from "@/lib/vat-document";
import { firstProfileLabel } from "@/lib/sender-profile";
import { loadUnitOrder } from "@/lib/unit-usage";
import { selectableCustomersWhere } from "@/lib/customer-archive";
import { notFound, redirect } from "next/navigation";
import { CREDIT_VAT_CODE_ERROR, storedVatLines, vatRatesFromLines } from "@/lib/vat";
import InvoiceForm from "../../InvoiceForm";
import { serializeInvoiceForForm } from "@/lib/invoice-form";
import { isEditorSession, requireSession } from "@/lib/permissions";
import { EditorOnlyNotice } from "@/components/editor-only-notice";
import { parseFrom, withFrom } from "@/lib/return-to";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
};

export default async function EditInvoicePage({ params, searchParams }: Props) {
  if (!isEditorSession(await requireSession())) return <EditorOnlyNotice backHref="/invoices" backLabel="Zu den Rechnungen" />;
  const { id } = await params;
  const { from } = await searchParams;
  const invoiceId = parseInt(id, 10);

    const [invoice, services, settings, categories, unitOrder, senderProfiles] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { items: true },
    }),
    prisma.service.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }).then(rows =>
      rows.map(s => ({ ...s, unitPrice: Number(s.unitPrice) }))
    ),
    prisma.applicationSettings.findFirst({ include: { companyInfo: true } }),
      prisma.category.findMany({ orderBy: { name: "asc" } }),
    loadUnitOrder(prisma),
    prisma.senderProfile.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { name: "asc" } }),
  ]);

  if (!invoice) notFound();
  if (invoice.state !== "Draft") redirect(withFrom(`/invoices/${invoice.id}`, parseFrom(from)));

  const customers = await prisma.customer.findMany({
    where: selectableCustomersWhere(invoice.customerId),
    orderBy: { contactPerson: "asc" },
  });

  const original = invoice.creditNoteForId !== null
    ? await prisma.invoice.findUnique({
        where: { id: invoice.creditNoteForId },
        select: { id: true, documentNumber: true, vatNumber: true, vatLines: true },
      })
    : null;
  // A credit note only offers the codes and rates printed on its original.
  const creditLines = original?.vatNumber ? storedVatLines(original.vatLines) : null;
  const creditVat = creditLines
    ? {
        rates: vatRatesFromLines(creditLines),
        codes: creditLines.map((line) => line.vatCode),
        missingRateMessage: CREDIT_VAT_CODE_ERROR,
      }
    : undefined;
  const serializedInvoice = serializeInvoiceForForm(invoice);

  return (
    <InvoiceForm
      invoice={serializedInvoice}
      customers={customers}
      services={services}
      defaultPaymentTermDays={settings?.defaultPaymentTermDays ?? 30}
      from={parseFrom(from) ?? undefined}
        categories={categories}
      creditNoteFor={original ? { id: original.id, documentNumber: original.documentNumber } : undefined}
      creditVat={creditVat}
      unitOrder={unitOrder}
      roundTo5Rappen={settings?.roundTotalTo5Rappen ?? false}
      vatEnabled={vatContextOf(settings) !== null}
      firstSenderLabel={firstProfileLabel(settings?.companyInfo.companyName)}
      senderProfiles={senderProfiles}
    />
  );
}
