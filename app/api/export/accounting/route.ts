import { redirect } from "next/navigation";
import { SESSION_EXPIRED_PATH } from "@/lib/session-expired";
import prisma from "@/lib/prisma";
import { csvResponse } from "@/lib/csv-export";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/permissions";
import { UserRole } from "@prisma/client";
import { fetchJournal, journalCsv, journalHasVat } from "@/lib/journal";
import { loadVatContext } from "@/lib/vat-document";
import { moduleDisabledResponse } from "@/lib/module-guard";

export async function GET(request: Request) {
  const session = await auth();
  if (!session) redirect(SESSION_EXPIRED_PATH);
  if (!hasRole(session, [UserRole.Admin, UserRole.Editor])) redirect("/dashboard");

  const disabled = await moduleDisabledResponse("accounting");
  if (disabled) return disabled;

  const url = new URL(request.url);
  const yearParam = url.searchParams.get("year");
  const parsedYear = yearParam ? parseInt(yearParam, 10) : NaN;
  const year = Number.isInteger(parsedYear) ? parsedYear : new Date().getFullYear();

  const [journal, vatContext] = await Promise.all([fetchJournal(prisma, year), loadVatContext(prisma)]);
  const withVat = vatContext !== null || journalHasVat(journal);
  const today = new Date().toISOString().slice(0, 10);
  return csvResponse(journalCsv(journal, withVat), `accounting-${today}.csv`);
}
