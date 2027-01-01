"use server";

import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Unit } from "@prisma/client";
import { requireAdmin, requireEditor } from "@/lib/permissions";
import { parseDecimalInput } from "@/lib/decimal-input";
import { logAudit } from "@/lib/audit";
import { VAT_CODES, type VatCode } from "@/lib/vat";

export type ServiceFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

/** The field is missing while VAT is off: then the stored code stays (or the default applies). */
function vatCodeOf(formData: FormData): { vatCode?: VatCode } {
  const code = VAT_CODES.find((c) => c === formData.get("vatCode"));
  return code ? { vatCode: code } : {};
}

export async function createService(
  _prev: ServiceFormState,
  formData: FormData
): Promise<ServiceFormState> {
  const session = await requireEditor();
  const name = formData.get("name") as string;
  const description = formData.get("description") as string | null;
  const unit = formData.get("unit") as Unit;
  const unitPriceRaw = formData.get("unitPrice") as string;
  const isActive = formData.get("isActive") === "on";
  const categoryIdRaw = formData.get("categoryId") as string | null;

  if (!name || !unit || !unitPriceRaw) {
    const fieldErrors: Record<string, string> = {};
    if (!name) fieldErrors.name = "Bezeichnung ist erforderlich.";
    if (!unit) fieldErrors.unit = "Einheit ist erforderlich.";
    if (!unitPriceRaw) fieldErrors.unitPrice = "Preis ist erforderlich.";
    return { error: "Bitte alle Pflichtfelder ausfüllen.", fieldErrors };
  }

  const unitPrice = parseDecimalInput(unitPriceRaw);
  if (isNaN(unitPrice) || unitPrice < 0) {
    return { error: "Ungültiger Preis.", fieldErrors: { unitPrice: "Bitte einen Preis wie 85.50 oder 85,50 eingeben." } };
  }

  const categoryId =
    categoryIdRaw && categoryIdRaw !== "" ? parseInt(categoryIdRaw, 10) : null;

  const service = await prisma.service.create({
    data: {
      name,
      description: description || null,
      unit,
      unitPrice,
      isActive,
      categoryId,
      ...vatCodeOf(formData),
    },
  });

  await logAudit(session, "CREATE", "Service", service.id, service.name);
  redirect("/services?flash=service-created");
}

export async function updateService(
  id: number,
  _prev: ServiceFormState,
  formData: FormData
): Promise<ServiceFormState> {
  const session = await requireEditor();
  const name = formData.get("name") as string;
  const description = formData.get("description") as string | null;
  const unit = formData.get("unit") as Unit;
  const unitPriceRaw = formData.get("unitPrice") as string;
  const isActive = formData.get("isActive") === "on";
  const categoryIdRaw = formData.get("categoryId") as string | null;

  if (!name || !unit || !unitPriceRaw) {
    const fieldErrors: Record<string, string> = {};
    if (!name) fieldErrors.name = "Bezeichnung ist erforderlich.";
    if (!unit) fieldErrors.unit = "Einheit ist erforderlich.";
    if (!unitPriceRaw) fieldErrors.unitPrice = "Preis ist erforderlich.";
    return { error: "Bitte alle Pflichtfelder ausfüllen.", fieldErrors };
  }

  const unitPrice = parseDecimalInput(unitPriceRaw);
  if (isNaN(unitPrice) || unitPrice < 0) {
    return { error: "Ungültiger Preis.", fieldErrors: { unitPrice: "Bitte einen Preis wie 85.50 oder 85,50 eingeben." } };
  }

  const categoryId =
    categoryIdRaw && categoryIdRaw !== "" ? parseInt(categoryIdRaw, 10) : null;

  // Price, unit and VAT code drive billing (time entries are priced from the catalog), so their changes are audited.
  const before = await prisma.service.findUnique({ where: { id }, select: { unitPrice: true, unit: true, vatCode: true } });
  await prisma.service.update({
    where: { id },
    data: {
      name,
      description: description || null,
      unit,
      unitPrice,
      isActive,
      categoryId,
      ...vatCodeOf(formData),
    },
  });

  const changes: Record<string, unknown> = {};
  if (before && before.unitPrice.toNumber() !== unitPrice) {
    changes.unitPrice = { from: before.unitPrice.toNumber(), to: unitPrice };
  }
  if (before && before.unit !== unit) changes.unit = { from: before.unit, to: unit };
  const { vatCode } = vatCodeOf(formData);
  if (before && vatCode && before.vatCode !== vatCode) changes.vatCode = { from: before.vatCode, to: vatCode };
  await logAudit(session, "UPDATE", "Service", id, name, Object.keys(changes).length > 0 ? changes : undefined);
  redirect("/services?flash=service-updated");
}

export async function deleteService(id: number): Promise<void> {
  const session = await requireAdmin();
  const service = await prisma.service.findUnique({ where: { id }, select: { name: true } });
  // WorkEntry.service is SET NULL: open entries stay but lose their catalog price, so the audit entry records how many.
  const openWorkEntries = await prisma.workEntry.count({ where: { serviceId: id, invoiceId: null } });
  await prisma.service.delete({ where: { id } });
  await logAudit(session, "DELETE", "Service", id, service?.name, openWorkEntries > 0 ? { openWorkEntries } : undefined);
  redirect("/services?flash=service-deleted");
}
