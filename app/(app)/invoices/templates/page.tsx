import prisma from "@/lib/prisma";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { UserRole } from "@prisma/client";
import { hasRole, isEditorSession, requireSession } from "@/lib/permissions";
import { EditorOnlyNotice } from "@/components/editor-only-notice";
import DeleteTemplateButton from "./DeleteTemplateButton";
import ItemsView from "@/components/items-view";
import { vatRatesOn } from "@/lib/vat";
import { loadVatContext } from "@/lib/vat-document";
import { BackLink } from "@/components/back-link";

export default async function TemplatesPage() {
  const session = await requireSession();
  if (!isEditorSession(session)) return <EditorOnlyNotice backHref="/invoices" backLabel="Zu den Rechnungen" />;
  // deleteTemplate requires an Admin
  const canDelete = session ? hasRole(session, [UserRole.Admin]) : false;

  const templates = await prisma.invoiceTemplate.findMany({
    include: { items: { orderBy: { id: "asc" } } },
    orderBy: { name: "asc" },
  });

  const rates = (await loadVatContext()) ? vatRatesOn(new Date()) : null;

  return (
    <div className="space-y-4">
      <BackLink href="/invoices">Rechnungen</BackLink>
      <div>
        <h1 className="text-2xl font-semibold">Rechnungsvorlagen</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Gespeicherte Positionsvorlagen für schnelle Rechnungserstellung
        </p>
      </div>

      {templates.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm border rounded-lg">
          Noch keine Vorlagen vorhanden. Speichere eine bestehende Rechnung als Vorlage.
        </div>
      ) : (
        <div className="space-y-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="border rounded-lg overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 bg-muted/40 border-b">
                <span className="min-w-0">
                  <span className="font-medium">{tpl.name}</span>
                  {tpl.topic && <span className="block truncate text-xs text-muted-foreground">Thema: {tpl.topic}</span>}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {tpl.items.length} Position{tpl.items.length !== 1 ? "en" : ""}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    render={<Link href={`/invoices/templates/${tpl.id}`} />}
                  >
                    Bearbeiten
                  </Button>
                  {canDelete && <DeleteTemplateButton templateId={tpl.id} />}
                </div>
              </div>
              {tpl.items.length > 0 && (
                <div className="p-3 sm:p-0">
                  <ItemsView
                    items={tpl.items.map((item) => ({
                      id: item.id,
                      name: item.name,
                      description: item.description,
                      unit: item.unit,
                      quantity: item.quantity.toNumber(),
                      unitPrice: item.unitPrice.toNumber(),
                      discountPercent: 0,
                      ...(rates ? { vatCode: item.vatCode, vatPercent: rates[item.vatCode] ?? 0 } : {}),
                      totalAmount:
                        item.quantity.toNumber() * item.unitPrice.toNumber(),
                    }))}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
