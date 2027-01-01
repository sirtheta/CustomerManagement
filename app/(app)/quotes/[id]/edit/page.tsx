import prisma from "@/lib/prisma";
import { vatContextOf } from "@/lib/vat-document";
import { firstProfileLabel } from "@/lib/sender-profile";
import { loadUnitOrder } from "@/lib/unit-usage";
import { selectableCustomersWhere } from "@/lib/customer-archive";
import { notFound } from "next/navigation";
import QuoteForm from "../../QuoteForm";
import { requireModule } from "@/lib/module-guard";
import { isEditorSession, requireSession } from "@/lib/permissions";
import { EditorOnlyNotice } from "@/components/editor-only-notice";
import { parseFrom } from "@/lib/return-to";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
};

export default async function EditQuotePage({ params, searchParams }: Props) {
  await requireModule("quotes");
  if (!isEditorSession(await requireSession())) return <EditorOnlyNotice backHref="/quotes" backLabel="Zu den Offerten" />;
  const { id } = await params;
  const { from } = await searchParams;
  const quoteId = parseInt(id, 10);

    const [quote, services, settings, categories, unitOrder, senderProfiles] = await Promise.all([
    prisma.quote.findUnique({
      where: { id: quoteId },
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

  if (!quote) notFound();

  const customers = await prisma.customer.findMany({
    where: selectableCustomersWhere(quote.customerId),
    orderBy: { contactPerson: "asc" },
  });

  const serializedQuote = {
    ...quote,
    totalAmount: quote.totalAmount.toNumber(),
    discountPercent: quote.discountPercent.toNumber(),
    items: quote.items.map((item) => ({
      ...item,
      unitPrice: item.unitPrice.toNumber(),
      quantity: item.quantity.toNumber(),
      discountPercent: item.discountPercent.toNumber(),
      totalAmount: item.totalAmount.toNumber(),
      vatPercent: item.vatPercent?.toNumber() ?? null,
    })),
  };

  return (
    <QuoteForm
      quote={serializedQuote}
      customers={customers}
      services={services}
      defaultQuoteValidityDays={settings?.defaultQuoteValidityDays ?? 30}
      from={parseFrom(from) ?? undefined}
        categories={categories}
      unitOrder={unitOrder}
      roundTo5Rappen={settings?.roundTotalTo5Rappen ?? false}
      vatEnabled={vatContextOf(settings) !== null}
      firstSenderLabel={firstProfileLabel(settings?.companyInfo.companyName)}
      senderProfiles={senderProfiles}
    />
  );
}
