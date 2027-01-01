import { auth } from "@/lib/auth";
import { SESSION_EXPIRED_PATH } from "@/lib/session-expired";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { buildCsv, csvResponse } from "@/lib/csv-export";
import { InvoiceState, UserRole } from "@prisma/client";
import { z } from "zod";
import { loadVatContext } from "@/lib/vat-document";
import { documentVatColumns } from "@/lib/vat-reporting";
import { documentLabel } from "@/lib/document-display";
import { invoiceStateLabels } from "@/lib/document-states";
import { customerDisplayName } from "@/lib/customer-display";
import { invoiceStateFilter } from "@/lib/reminders";

const querySchema = z.object({
  state: z.nativeEnum(InvoiceState).optional(),
  dateFrom: z.string().date().optional(),
  dateTo: z.string().date().optional(),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session) redirect(SESSION_EXPIRED_PATH);
  if (session.user.role === UserRole.Viewer) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    state: url.searchParams.get("state") ?? undefined,
    dateFrom: url.searchParams.get("dateFrom") ?? undefined,
    dateTo: url.searchParams.get("dateTo") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json({ error: "Invalid query parameters" }, { status: 400 });
  }
  const { state, dateFrom, dateTo } = parsed.data;

  const invoices = await prisma.invoice.findMany({
    where: {
      // Same filter as the invoice list: "Überfällig" includes overdue PartiallyPaid invoices.
      ...(state ? { AND: [invoiceStateFilter(state)] } : {}),
      ...(dateFrom || dateTo
        ? {
            date: {
              ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
              ...(dateTo ? { lte: new Date(dateTo + "T23:59:59") } : {}),
            },
          }
        : {}),
    },
    include: { customer: true, vatLines: { select: { vatAmount: true } }, creditNoteFor: { select: { documentNumber: true } } },
    orderBy: { date: "desc" },
  });

  const vat = documentVatColumns(invoices, (await loadVatContext(prisma)) !== null);
  const headers = ["Nummer", "Datum", "Fälligkeit", "Kunde", "Betrag (CHF)", "Status", "Gutschrift zu", ...vat.headers];
  const rows = invoices.map((inv) => [
    documentLabel(inv.documentNumber),
    inv.date.toLocaleDateString("de-CH"),
    inv.creditNoteForId != null ? "" : inv.dueDate.toLocaleDateString("de-CH"),
    customerDisplayName(inv.customer),
    inv.totalAmount.toNumber().toFixed(2),
    invoiceStateLabels[inv.state],
    inv.creditNoteFor ? documentLabel(inv.creditNoteFor.documentNumber) : "",
    ...vat.row(inv),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  return csvResponse(buildCsv(headers, rows), `rechnungen-${today}.csv`);
}
