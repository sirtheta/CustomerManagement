"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseDecimalInput } from "@/lib/decimal-input";
import { INPUT_VAT_CODES, inputVatPercent, type InputVatChoice, type InputVatFields } from "@/lib/expense-vat";
import { isUnusuallyHighInputVat, VAT_CODE_LABELS, vatPercentOn } from "@/lib/vat";

const CHOICES: InputVatChoice[] = ["", ...INPUT_VAT_CODES, "none"];

function choiceLabel(choice: InputVatChoice, date: string): string {
  if (choice === "") return "Nicht erfasst";
  if (choice === "none") return "Keine Vorsteuer";
  const percent = date ? vatPercentOn(choice, date) : null;
  return percent === null ? VAT_CODE_LABELS[choice] : `${VAT_CODE_LABELS[choice]} (${percent} %)`;
}

type Props = {
  fields: InputVatFields;
  onChange: (change: Partial<InputVatFields>) => void;
  errors: Record<string, string>;
};

/** Input tax contained in an expense; only rendered while VAT is on. */
export function InputVatSection({ fields, onChange, errors }: Props) {
  const { choice, date } = fields;
  const taxed = choice !== "" && choice !== "none";
  const amountRappen = Math.round(parseDecimalInput(fields.amount) * 100);
  const vatRappen = Math.round(parseDecimalInput(fields.vatAmount) * 100);
  const missingRate = taxed && date !== "" && inputVatPercent(fields) === null;
  const high = taxed && date !== "" && vatRappen <= amountRappen && isUnusuallyHighInputVat(amountRappen, vatRappen, date);

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="vatCode">Vorsteuer (MWST)</Label>
          <Select
            name="vatCode"
            value={choice}
            onValueChange={(value: string | null) => onChange({ choice: (value ?? "") as InputVatChoice })}
          >
            <SelectTrigger id="vatCode" className="w-full" aria-invalid={!!errors.vatCode}>
              <SelectValue>{(value: string | null) => choiceLabel((value ?? "") as InputVatChoice, date)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {CHOICES.map((option) => (
                <SelectItem key={option} value={option}>
                  {choiceLabel(option, date)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {(errors.vatCode || missingRate) && (
            <p className="text-xs text-destructive" role="alert">
              {errors.vatCode ?? "Für dieses Datum ist kein MWST-Satz hinterlegt."}
            </p>
          )}
        </div>
        {taxed && (
          <div className="space-y-1.5">
            <Label htmlFor="vatAmount">Enthaltene MWST (CHF)</Label>
            <Input
              id="vatAmount"
              name="vatAmount"
              type="text"
              inputMode="decimal"
              value={fields.vatAmount}
              onChange={(e) => onChange({ vatAmount: e.target.value })}
              placeholder="0.00"
              aria-invalid={!!errors.vatAmount}
              aria-describedby={errors.vatAmount ? "vatAmount-error" : undefined}
            />
            {errors.vatAmount && (
              <p id="vatAmount-error" className="text-xs text-destructive" role="alert">
                {errors.vatAmount}
              </p>
            )}
            {high && (
              <p className="text-xs text-amber-700 dark:text-amber-500">
                Mehr als beim Normalsatz üblich. Bei Einfuhrsteuer ist das richtig.
              </p>
            )}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Vorschlag aus dem Betrag, bitte mit dem Beleg vergleichen. Nur eintragen, soweit die Ausgabe für steuerbare oder
        steuerbefreite Leistungen gebraucht wird. Für ausgenommene Leistungen (z. B. Wohnungsmiete) ist in der Regel
        kein Abzug möglich.
      </p>
    </div>
  );
}
