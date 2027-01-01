import prisma from "@/lib/prisma";
import { vatContextOf } from "@/lib/vat-document";
import { firstProfileLabel } from "@/lib/sender-profile";
import { loadUnitOrder } from "@/lib/unit-usage";
import { selectableCustomersWhere } from "@/lib/customer-archive";
import QuoteForm from "../QuoteForm";
import { resolveTheme } from "@/lib/pdf/theme";
import { requireModule } from "@/lib/module-guard";
import { isEditorSession, requireSession } from "@/lib/permissions";
import { EditorOnlyNotice } from "@/components/editor-only-notice";

type Props = {
  searchParams: Promise<{ customerId?: string }>;
};

export default async function NewQuotePage({ searchParams }: Props) {
  await requireModule("quotes");
  if (!isEditorSession(await requireSession())) return <EditorOnlyNotice backHref="/quotes" backLabel="Zu den Offerten" />;
  const { customerId } = await searchParams;
  const defaultCustomerId = customerId ? parseInt(customerId, 10) || undefined : undefined;

    const [customers, services, settings, categories, unitOrder, senderProfiles] = await Promise.all([
    prisma.customer.findMany({
      where: defaultCustomerId !== undefined ? selectableCustomersWhere(defaultCustomerId) : { archivedAt: null },
      orderBy: { contactPerson: "asc" },
    }),
    prisma.service.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }).then(rows =>
      rows.map(s => ({ ...s, unitPrice: Number(s.unitPrice) }))
    ),
    prisma.applicationSettings.findFirst({ include: { companyInfo: true } }),
      prisma.category.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    loadUnitOrder(prisma),
    prisma.senderProfile.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <QuoteForm
      customers={customers}
      services={services}
      defaultQuoteValidityDays={settings?.defaultQuoteValidityDays ?? 30}
      defaultCustomerId={defaultCustomerId}
        categories={categories}
      unitOrder={unitOrder}
      roundTo5Rappen={settings?.roundTotalTo5Rappen ?? false}
      vatEnabled={vatContextOf(settings) !== null}
      defaultClosingText={resolveTheme(settings?.pdfTheme).quoteClosingText}
      firstSenderLabel={firstProfileLabel(settings?.companyInfo.companyName)}
      senderProfiles={senderProfiles.filter((p) => p.isActive)}
    />
  );
}
