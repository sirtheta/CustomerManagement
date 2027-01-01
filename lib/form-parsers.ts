import { itemDataSchema, type ItemData } from "@/components/items-editor-schema";
import { DocumentItemsError } from "@/lib/document-items-error";
import { calculateInvoiceTotal, calculateItemTotal, type TotalOptions } from "@/lib/calculations";
import { applyVat, VatRateMissingError, type StoredVat, type VatRates } from "@/lib/vat";

/** An item ready to be stored; `vatPercent` is set by the server, only on documents with VAT. */
export type DocumentItem = ItemData & { vatPercent?: number | null };

export type ParsedItems = {
  items: DocumentItem[];
  totalAmount: number;
  discountPercent: number;
  /** null = document without VAT. */
  vat: StoredVat;
};

export type ParseOptions = TotalOptions & {
  /** Set on documents with VAT. `missingRateMessage` replaces the default text for a code without a rate. */
  vat?: { vatNumber: string; rates: VatRates; missingRateMessage?: string };
};

export function parseDocumentItems(
  formData: FormData,
  { vat, ...totalOptions }: ParseOptions = {}
): ParsedItems {
  const itemsJson = (formData.get("itemsJson") as string) || "[]";
  const items = itemDataSchema.array().parse(JSON.parse(itemsJson)).map((item) => ({
    ...item,
    totalAmount: calculateItemTotal(item),
  }));
  const unnamed = items.findIndex((item) => !item.name.trim());
  if (unnamed !== -1) {
    throw new DocumentItemsError(`Position ${unnamed + 1} hat keine Bezeichnung. Bitte ausfüllen oder die Position entfernen.`);
  }
  const rawDiscount = formData.get("discountPercent");
  const discountPercent = rawDiscount === null || rawDiscount === ""
    ? 0
    : Number(String(rawDiscount).replace(",", "."));
  if (!vat) {
    // A code from the catalog or a template means nothing on a document without VAT.
    const plain = items.map((item) => {
      const copy = { ...item };
      delete copy.vatCode;
      return copy;
    });
    return {
      items: plain,
      totalAmount: calculateInvoiceTotal(plain, discountPercent, totalOptions),
      discountPercent,
      vat: null,
    };
  }
  try {
    const result = applyVat({
      items: items.map((item) => ({ ...item, vatCode: item.vatCode ?? "Normal" })),
      discountPercent,
      vatNumber: vat.vatNumber,
      rates: vat.rates,
      options: totalOptions,
    });
    return { ...result, discountPercent };
  } catch (err) {
    if (err instanceof VatRateMissingError) throw new DocumentItemsError(vat.missingRateMessage ?? err.message);
    throw err;
  }
}
