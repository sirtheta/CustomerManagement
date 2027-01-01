import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatCurrency, formatUnitPrice } from "@/lib/utils";
import { UNIT_LABELS } from "@/lib/units";
import type { Unit } from "@prisma/client";
import { vatItemLabel, type VatCode } from "@/lib/vat";

export type ItemViewData = {
  id: number;
  name: string;
  description: string | null;
  unit: Unit;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  totalAmount: number;
  /** Both only on documents with VAT; the column appears when an item has them. */
  vatCode?: VatCode | null;
  vatPercent?: number | null;
};

function vatLabel(item: ItemViewData): string | null {
  return item.vatCode ? vatItemLabel(item.vatCode, item.vatPercent ?? 0) : null;
}

export default function ItemsView({ items }: { items: ItemViewData[] }) {
  if (items.length === 0) {
    return <p className="text-center text-muted-foreground py-6">Noch keine Positionen vorhanden.</p>;
  }

  const showVat = items.some((item) => item.vatCode);

  return (
    <>
      {/* Mobile: Cards pro Position (analog zum Editor) */}
      <div className="space-y-3 sm:hidden">
        {items.map((item, i) => (
          <div
            key={item.id}
            className={cn(
              "rounded-lg border p-3 space-y-1.5",
              i % 2 === 0 ? "" : "bg-muted/20"
            )}
          >
            <span className="text-xs font-medium text-muted-foreground">
              Position {i + 1}
            </span>
            <p className="font-medium text-sm">{item.name}</p>
            {item.description && (
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {item.description}
              </p>
            )}
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-sm text-muted-foreground">
                {item.quantity} × {UNIT_LABELS[item.unit]} à{" "}
                {formatUnitPrice(item.unitPrice)}
              </span>
              <span className="text-sm font-semibold">
                {formatCurrency(item.totalAmount)}
              </span>
            </div>
            {(item.discountPercent ?? 0) > 0 && (
              <p className="text-xs text-muted-foreground">Rabatt: {item.discountPercent}%</p>
            )}
            {showVat && <p className="text-xs text-muted-foreground">MWST: {vatLabel(item) ?? "—"}</p>}
          </div>
        ))}
      </div>

      {/* Desktop: Tabelle */}
      <div className="overflow-x-auto hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bezeichnung</TableHead>
              <TableHead>Beschreibung</TableHead>
              <TableHead>Einheit</TableHead>
              <TableHead className="text-right">Menge</TableHead>
              <TableHead className="text-right">Preis</TableHead>
              <TableHead className="text-right">Rabatt</TableHead>
              {showVat && <TableHead className="text-right">MWST</TableHead>}
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.name}</TableCell>
                <TableCell className="text-muted-foreground">
                  {item.description ?? "—"}
                </TableCell>
                <TableCell>{UNIT_LABELS[item.unit]}</TableCell>
                <TableCell className="text-right">{item.quantity}</TableCell>
                <TableCell className="text-right">
                  {formatUnitPrice(item.unitPrice)}
                </TableCell>
                <TableCell className="text-right">
                  {(item.discountPercent ?? 0) > 0 ? `${item.discountPercent}%` : "—"}
                </TableCell>
                {showVat && <TableCell className="text-right">{vatLabel(item) ?? "—"}</TableCell>}
                <TableCell className="text-right font-medium">
                  {formatCurrency(item.totalAmount)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
