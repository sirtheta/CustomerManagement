import { auth } from "@/lib/auth";
import { SESSION_EXPIRED_PATH } from "@/lib/session-expired";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { buildCsv, csvResponse } from "@/lib/csv-export";
import { QuoteState, UserRole } from "@prisma/client";
import { z } from "zod";
import { loadVatContext } from "@/lib/vat-document";
import { documentVatColumns } from "@/lib/vat-reporting";
import { documentLabel } from "@/lib/document-display";
import { quoteStateLabels } from "@/lib/document-states";
import { customerDisplayName } from "@/lib/customer-display";
import { moduleDisabledResponse } from "@/lib/module-guard";

const querySchema = z.object({
  state: z.nativeEnum(QuoteState).optional(),
  dateFrom: z.string().date().optional(),
  dateTo: z.string().date().optional(),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session) redirect(SESSION_EXPIRED_PATH);
  if (session.user.role === UserRole.Viewer) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const disabled = await moduleDisabledResponse("quotes");
  if (disabled) return disabled;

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

  const quotes = await prisma.quote.findMany({
    where: {
      ...(state ? { state } : {}),
      ...(dateFrom || dateTo
        ? {
            date: {
              ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
              ...(dateTo ? { lte: new Date(dateTo + "T23:59:59") } : {}),
            },
          }
        : {}),
    },
    include: { customer: true, vatLines: { select: { vatAmount: true } } },
    orderBy: { date: "desc" },
  });

  const vat = documentVatColumns(quotes, (await loadVatContext(prisma)) !== null);
  const headers = ["Nummer", "Datum", "Gültig bis", "Kunde", "Betrag (CHF)", "Status", ...vat.headers];
  const rows = quotes.map((q) => [
    documentLabel(q.documentNumber),
    q.date.toLocaleDateString("de-CH"),
    q.validUntil.toLocaleDateString("de-CH"),
    customerDisplayName(q.customer),
    q.totalAmount.toNumber().toFixed(2),
    quoteStateLabels[q.state],
    ...vat.row(q),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  return csvResponse(buildCsv(headers, rows), `offerten-${today}.csv`);
}
