"use client";

import { DatePickerInput } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";

type Props = {
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
};

/** "Leistung von/bis" of an invoice or quote with VAT; both optional. */
export function ServicePeriodFields({ from, to, onFromChange, onToChange }: Props) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="serviceFrom">Leistung von</Label>
          <DatePickerInput id="serviceFrom" name="serviceFrom" value={from} onChange={onFromChange} clearable />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="serviceTo">Leistung bis</Label>
          <DatePickerInput id="serviceTo" name="serviceTo" value={to} onChange={onToChange} clearable />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Optional, leer gilt das Datum oben. Das Enddatum bestimmt den MWST-Satz. Leistungen über einen Satzwechsel
        bitte auf zwei Rechnungen aufteilen.
      </p>
    </div>
  );
}
