import { Suspense } from "react";
import { FlashToast } from "@/components/flash-toast";
import prisma from "@/lib/prisma";
import { vatItemLabel, vatRatesOn } from "@/lib/vat";
import { loadVatContext } from "@/lib/vat-document";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatUnitPrice } from "@/lib/utils";
import { UNIT_LABELS } from "@/lib/units";
import { SearchInput } from "@/components/search-input";
import { SortableColumn } from "@/components/ui/sortable-column";
import { Pagination } from "@/components/ui/pagination";
import { isEditorSession, requireSession } from "@/lib/permissions";
import { activeBadge } from "@/lib/document-states";
import { CardLink, ListCard, cardInteractiveClass } from "@/components/ui/list-card";

const PAGE_SIZE = 25;

type SortField = "name" | "unitPrice";
type SortOrder = "asc" | "desc";

type Props = {
  searchParams: Promise<{ search?: string; page?: string; sortBy?: string; order?: string }>;
};

export default async function ServicesPage({ searchParams }: Props) {
  const { search, page, sortBy, order } = await searchParams;
  const canEdit = isEditorSession(await requireSession());
  const currentPage = Math.max(1, parseInt(page ?? "1", 10) || 1);
  const sortField: SortField = sortBy === "unitPrice" ? "unitPrice" : "name";
  const sortOrder: SortOrder = order === "desc" ? "desc" : "asc";
  const term = search?.trim() ?? "";

  const where = term
    ? {
        OR: [
          { name: { contains: term } },
          { description: { contains: term } },
          { category: { name: { contains: term } } },
        ],
      }
    : undefined;

  const [services, totalCount, vatContext] = await Promise.all([
    prisma.service.findMany({
      where,
      orderBy: { [sortField]: sortOrder },
      include: { category: true },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.service.count({ where }),
    loadVatContext(),
  ]);

  const vatRates = vatContext ? vatRatesOn(new Date()) : null;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  function sortHref(col: SortField) {
    const p = new URLSearchParams();
    if (term) p.set("search", term);
    p.set("sortBy", col);
    p.set("order", sortField === col && sortOrder === "asc" ? "desc" : "asc");
    return `/services?${p.toString()}`;
  }

  const baseHref = (() => {
    const p = new URLSearchParams();
    if (term) p.set("search", term);
    if (sortField !== "name") p.set("sortBy", sortField);
    if (sortOrder !== "asc") p.set("order", sortOrder);
    return `/services${p.size ? "?" + p.toString() : ""}`;
  })();

  return (
    <div className="space-y-4">
      <Suspense fallback={null}>
        <FlashToast />
      </Suspense>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h1 className="text-2xl font-semibold">Leistungen</h1>
        {canEdit && <Button render={<Link href="/services/new" />}>Neue Leistung</Button>}
      </div>

      <Suspense fallback={<div className="h-9 rounded-lg border border-input bg-muted animate-pulse" />}>
        <SearchInput defaultValue={search ?? ""} placeholder="Leistung oder Kategorie suchen…" />
      </Suspense>

      {services.length > 0 && (
        // Phones get cards instead of a table that scrolls sideways
        <ul className="space-y-3 md:hidden">
          {services.map((s) => (
            <ListCard key={s.id} className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                {canEdit ? (
                  <CardLink href={`/services/${s.id}`} className="font-medium hover:underline">
                    {s.name}
                  </CardLink>
                ) : (
                  <span className="font-medium">{s.name}</span>
                )}
                <Badge variant={activeBadge(s.isActive).variant}>{activeBadge(s.isActive).label}</Badge>
              </div>
              {s.description && <p className="text-xs text-muted-foreground">{s.description}</p>}
              <p className="text-sm text-muted-foreground">
                {s.category?.name ?? "—"} · {UNIT_LABELS[s.unit]}
                {vatRates && ` · MWST ${vatItemLabel(s.vatCode, vatRates[s.vatCode] ?? 0)}`}
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{formatUnitPrice(s.unitPrice.toNumber())}</span>
                {canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    className={cardInteractiveClass}
                    // same target as the card link: keep it for the look, skip it for keyboard/screen readers
                    tabIndex={-1}
                    aria-hidden="true"
                    render={<Link href={`/services/${s.id}`} />}
                  >
                    Bearbeiten
                  </Button>
                )}
              </div>
            </ListCard>
          ))}
        </ul>
      )}

      <div className={services.length > 0 ? "hidden overflow-x-auto md:block" : "overflow-x-auto"}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <SortableColumn href={sortHref("name")} active={sortField === "name"} direction={sortOrder}>
                  Bezeichnung
                </SortableColumn>
              </TableHead>
              <TableHead>Kategorie</TableHead>
              <TableHead>Einheit</TableHead>
              <TableHead>
                <SortableColumn href={sortHref("unitPrice")} active={sortField === "unitPrice"} direction={sortOrder}>
                  Preis
                </SortableColumn>
              </TableHead>
              {vatRates && <TableHead>MWST</TableHead>}
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {services.length === 0 ? (
              <TableRow>
                <TableCell colSpan={vatRates ? 7 : 6} className="text-center text-muted-foreground py-8">
                  {term ? (
                    "Keine Leistungen für diesen Suchbegriff."
                  ) : (
                    <div className="space-y-3">
                      <p>Noch keine Leistungen vorhanden.</p>
                      {canEdit && (
                        <Button size="sm" render={<Link href="/services/new" />}>
                          Erste Leistung anlegen
                        </Button>
                      )}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              services.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium">{s.name}</div>
                    {s.description && (
                      <div className="text-xs text-muted-foreground">{s.description}</div>
                    )}
                  </TableCell>
                  <TableCell>{s.category?.name ?? "—"}</TableCell>
                  <TableCell>{UNIT_LABELS[s.unit]}</TableCell>
                  <TableCell>{formatUnitPrice(s.unitPrice.toNumber())}</TableCell>
                  {vatRates && <TableCell>{vatItemLabel(s.vatCode, vatRates[s.vatCode] ?? 0)}</TableCell>}
                  <TableCell>
                    <Badge variant={activeBadge(s.isActive).variant}>{activeBadge(s.isActive).label}</Badge>
                  </TableCell>
                  <TableCell>
                    {canEdit && (
                      <Button
                        variant="outline"
                        size="sm"
                        render={<Link href={`/services/${s.id}`} />}
                      >
                        Bearbeiten
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalCount={totalCount}
        pageSize={PAGE_SIZE}
        baseHref={baseHref}
      />
    </div>
  );
}
