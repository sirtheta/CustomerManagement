import prisma from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/utils";
import Link from "next/link";
import { QuoteState, UserRole } from "@prisma/client";
import { documentLabel } from "@/lib/document-display";
import { customerDisplayName } from "@/lib/customer-display";
import { sumOpenAmount } from "@/lib/payments";
import { INTERVAL_LABELS } from "@/lib/subscription-dates";
import { loadVatContext } from "@/lib/vat-document";
import { loadPaymentVat, totalPaymentVat } from "@/lib/vat-reporting";
import { loadModules } from "@/lib/module-guard";
import { hasRole, isEditorSession, requireSession } from "@/lib/permissions";
import { hasSmtpSettings } from "@/lib/smtp";
import { SetupChecklist } from "./SetupChecklist";
import { missingCompanyFields } from "@/lib/company-completeness";
import { attentionBanners, loadAttentionCounts } from "@/lib/attention-counts";
import { AttentionBanners } from "@/components/attention-banners";
import { CardLink, ListRow } from "@/components/ui/list-card";

export default async function DashboardPage() {
  const session = await requireSession();
  const canEdit = isEditorSession(session);
  const isAdmin = session ? hasRole(session, [UserRole.Admin]) : false;
  const modules = await loadModules();

  const currentYear = new Date().getFullYear();
  const currentYearRange = {
    gte: new Date(`${currentYear}-01-01`),
    lt: new Date(`${currentYear + 1}-01-01`),
  };

  const [
    customerCount,
    openInvoices,
    openQuotes,
    recentInvoices,
    currentYearRevenue,
    currentYearVat,
    vatContext,
    attention,
    scheduledSubscriptionCount,
    scheduledSubscriptions,
    openTasks,
    settings,
    invoiceCount,
    draftCount,
  ] = await Promise.all([
    prisma.customer.count({ where: { archivedAt: null } }),
    sumOpenAmount(prisma),
    modules.quotes
      ? prisma.quote.count({
          where: { state: { in: [QuoteState.Draft, QuoteState.Sent] } },
        })
      : 0,
    prisma.invoice.findMany({
      take: 5,
      orderBy: { date: "desc" },
      include: { customer: true },
    }),
    prisma.payment.aggregate({
      where: { date: currentYearRange },
      _sum: { amount: true },
    }),
    loadPaymentVat(prisma, currentYearRange),
    loadVatContext(),
    loadAttentionCounts(prisma, modules, canEdit),
    modules.subscriptions
      ? prisma.subscription.count({
          where: { active: true, customer: { archivedAt: null } },
        })
      : 0,
    modules.subscriptions
      ? prisma.subscription.findMany({
          where: { active: true, customer: { archivedAt: null } },
          select: {
            id: true,
            interval: true,
            nextInvoiceDate: true,
            customer: {
              select: { customerId: true, company: true, contactPerson: true, contactInsteadOfCompany: true },
            },
          },
          orderBy: { nextInvoiceDate: "asc" },
          take: 5,
        })
      : [],
    modules.tasks
      ? prisma.task.findMany({
          where: { doneAt: null, customer: { archivedAt: null } },
          select: {
            id: true,
            title: true,
            dueDate: true,
            customer: { select: { customerId: true, company: true, contactPerson: true, contactInsteadOfCompany: true } },
          },
          orderBy: { dueDate: "asc" },
          take: 5,
        })
      : [],
    prisma.applicationSettings.findFirst({ include: { companyInfo: true } }),
    prisma.invoice.count(),
    prisma.invoice.count({ where: { state: "Draft", creditNoteForId: null } }),
  ]);

  const missingCompanyData = missingCompanyFields(settings?.companyInfo);

  const setupSteps = [
    ...(isAdmin
      ? [
          {
            label: "Firmendaten und IBAN erfassen",
            hint: missingCompanyData.length
              ? `Es fehlt noch: ${missingCompanyData.join(", ")}.`
              : undefined,
            href: "/settings",
            done: missingCompanyData.length === 0,
          },
          {
            label: "E-Mail-Versand einrichten",
            hint: "Damit lassen sich Rechnungen direkt aus der App versenden.",
            href: "/settings",
            done: Boolean(settings && hasSmtpSettings(settings)),
          },
        ]
      : []),
    ...(canEdit
      ? [
          { label: "Ersten Kunden anlegen", href: "/customers/new", done: customerCount > 0 },
          { label: "Erste Rechnung schreiben", href: "/invoices/new", done: invoiceCount > 0 },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <SetupChecklist steps={setupSteps} />

      <AttentionBanners banners={attentionBanners(attention, modules, canEdit)} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4">
        <Link href="/customers" className="h-full">
          <Card className="hover:bg-accent transition-colors cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Kunden
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{customerCount}</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/invoices" className="h-full">
          <Card className="hover:bg-accent transition-colors cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Offene Rechnungen
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{openInvoices.count}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {formatCurrency(openInvoices.amount)}
              </p>
              {draftCount > 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  Entwürfe, noch nicht versendet: {draftCount}
                </p>
              )}
            </CardContent>
          </Card>
        </Link>

        {modules.quotes && (
          <Link href="/quotes" className="h-full">
            <Card className="hover:bg-accent transition-colors cursor-pointer h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Offene Offerten
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{openQuotes}</p>
              </CardContent>
            </Card>
          </Link>
        )}

        <Link href={modules.analytics ? "/analytics" : "/invoices"} className="h-full">
          <Card className="hover:bg-accent transition-colors cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Einnahmen {currentYear}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl 2xl:text-3xl font-bold break-words">
                {formatCurrency((currentYearRevenue._sum.amount?.toNumber() ?? 0) - totalPaymentVat(currentYearVat))}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Zahlungseingänge{(vatContext || currentYearVat.size > 0) && ", ohne MWST"}
              </p>
            </CardContent>
          </Card>
        </Link>

        {modules.subscriptions && (
          <Link href="/subscriptions" className="h-full">
            <Card className="hover:bg-accent transition-colors cursor-pointer h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Geplante Abos
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{scheduledSubscriptionCount}</p>
                <p className="text-sm text-muted-foreground mt-1">Aktive Abos</p>
              </CardContent>
            </Card>
          </Link>
        )}
      </div>

      {modules.tasks && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Offene Aufgaben</CardTitle>
          </CardHeader>
          <CardContent>
            {openTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">Keine offenen Aufgaben.</p>
            ) : (
              <ul className="divide-y">
                {openTasks.map((task) => (
                  <ListRow key={task.id} className="py-2 flex justify-between items-center gap-3">
                    <CardLink href={`/customers/${task.customer.customerId}`} className="text-sm hover:underline">
                      <span className="font-medium">{task.title}</span>
                      <span className="text-muted-foreground">
                        {" · "}
                        {customerDisplayName(task.customer)}
                      </span>
                    </CardLink>
                    <span
                      className={`text-sm whitespace-nowrap ${task.dueDate < new Date() ? "text-destructive font-medium" : "text-muted-foreground"}`}
                    >
                      {formatDate(task.dueDate)}
                    </span>
                  </ListRow>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {modules.subscriptions && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Kommende Abo-Rechnungen</CardTitle>
            <Button variant="outline" size="sm" render={<Link href="/subscriptions" />}>
              Alle anzeigen
            </Button>
          </CardHeader>
          <CardContent>
            {scheduledSubscriptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Keine Abos geplant.</p>
            ) : (
              <ul className="divide-y">
                {scheduledSubscriptions.map((sub) => (
                  <ListRow key={sub.id} className="py-2 flex justify-between items-center gap-3">
                    <CardLink href={`/customers/${sub.customer.customerId}`} className="font-medium text-sm hover:underline">
                      {customerDisplayName(sub.customer)}
                    </CardLink>
                    <span className="text-sm text-muted-foreground whitespace-nowrap">
                      {INTERVAL_LABELS[sub.interval]} · {formatDate(sub.nextInvoiceDate)}
                    </span>
                  </ListRow>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Neueste Rechnungen</CardTitle>
        </CardHeader>
        <CardContent>
          {recentInvoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch keine Rechnungen vorhanden.</p>
          ) : (
            <ul className="divide-y">
              {recentInvoices.map((inv) => (
                <ListRow key={inv.id} className="py-2 flex justify-between items-center">
                  <div>
                    <CardLink
                      href={`/invoices/${inv.id}`}
                      className="font-medium text-sm hover:underline"
                    >
                      {documentLabel(inv.documentNumber)}
                    </CardLink>
                    {inv.creditNoteForId !== null && (
                      <span className="ml-2 text-xs text-muted-foreground">Gutschrift</span>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {customerDisplayName(inv.customer)}
                      {inv.topic && ` · ${inv.topic}`}
                    </p>
                  </div>
                  <span className="text-sm font-medium">
                    {formatCurrency(inv.totalAmount.toNumber())}
                  </span>
                </ListRow>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
