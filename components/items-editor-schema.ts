import { z } from "zod";
import { UNIT_VALUES } from "@/lib/units";
import { VAT_CODES } from "@/lib/vat";

export const itemDataSchema = z.object({
  name: z.string(),
  description: z.string(),
  unit: z.enum(UNIT_VALUES),
  unitPrice: z.number(),
  quantity: z.number(),
  discountPercent: z.number().min(0).max(100).default(0),
  totalAmount: z.number(),
  customText: z.string(),
  categoryId: z.number().nullable(),
  isCustom: z.boolean().optional(),
  saveToCatalog: z.boolean().optional(),
  includeDescription: z.boolean().optional(),
  /** Only the code: rate and tax are always determined by the server. */
  vatCode: z.enum(VAT_CODES).nullish(),
});

export type ItemData = z.infer<typeof itemDataSchema>;
