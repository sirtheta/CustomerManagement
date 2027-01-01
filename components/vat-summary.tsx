import { formatCurrency } from "@/lib/utils";
import { vatLineText, type DocumentVat } from "@/lib/vat";

/** Net, tax per rate, rounding and gross total of a document with VAT. */
export function VatSummary({ vat }: { vat: DocumentVat }) {
  return (
    <>
      <p className="text-muted-foreground">Total exkl. MWST: {formatCurrency(vat.netRappen / 100)}</p>
      {vat.lines.map((line) => {
        const { text, taxed } = vatLineText(line, formatCurrency);
        return (
          <p key={line.vatCode} className="text-muted-foreground">
            {text}
            {taxed && `: ${formatCurrency(line.vatRappen / 100)}`}
          </p>
        );
      })}
      {vat.roundingRappen !== 0 && (
        <p className="text-muted-foreground">Rundung: {formatCurrency(vat.roundingRappen / 100)}</p>
      )}
      <p className="font-semibold">Total inkl. MWST: {formatCurrency(vat.totalRappen / 100)}</p>
    </>
  );
}
