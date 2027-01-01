"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VAT_CODES, VAT_CODE_LABELS, type VatCode, type VatRates } from "@/lib/vat";

type Props = {
  id?: string;
  name?: string;
  value?: VatCode;
  defaultValue?: VatCode;
  onValueChange?: (code: VatCode) => void;
  /** Codes to choose from; a credit note only offers those of its invoice. */
  codes?: readonly VatCode[];
  rates: VatRates;
  size?: "sm" | "default";
  className?: string;
  "aria-label"?: string;
};

function label(code: VatCode, rates: VatRates): string {
  const percent = rates[code];
  return percent ? `${VAT_CODE_LABELS[code]} (${percent} %)` : VAT_CODE_LABELS[code];
}

export function VatCodeSelect({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
  codes = VAT_CODES,
  rates,
  size,
  className = "w-full",
  "aria-label": ariaLabel,
}: Props) {
  return (
    <Select
      name={name}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(code: string | null) => {
        if (code) onValueChange?.(code as VatCode);
      }}
    >
      <SelectTrigger id={id} size={size} className={className} aria-label={ariaLabel}>
        <SelectValue>{(code: string | null) => (code ? label(code as VatCode, rates) : "MWST wählen")}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {codes.map((code) => (
          <SelectItem key={code} value={code}>
            {label(code, rates)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
