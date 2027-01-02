"use client";

import { useActionState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { approvePendingEmail, discardPendingEmail, type ApproveResult } from "./actions";
import { submitKeepingInput } from "@/hooks/submit-keeping-input";
import { SendIcon, Trash2Icon, TriangleAlertIcon, PencilIcon, FileTextIcon } from "lucide-react";
import { documentLabel } from "@/lib/document-display";
import ItemsView, { type ItemViewData } from "@/components/items-view";
import { formatCurrency } from "@/lib/utils";
import { VatSummary } from "@/components/vat-summary";
import type { DocumentVat } from "@/lib/vat";

type Props = {
  id: number;
  invoiceId: number;
  documentNumber: string | null;
  /** Topic of the draft invoice (from the subscription or its template). */
  topic: string | null;
  customerName: string;
  totalAmount: number;
  discountPercent: number;
  items: ItemViewData[];
  /** Stored VAT of the draft; null = without VAT. */
  vat: DocumentVat | null;
  to: string;
  subject: string;
  body: string;
};

export default function PendingEmailRow(props: Props) {
  // Toasted right where the result arrives: after a successful send the revalidated list
  // no longer contains this card, so an effect (useActionToast) would never run. Errors
  // stay inline under the form.
  const [state, formAction, isPending] = useActionState<ApproveResult, FormData>(
    async (prev, formData) => {
      const result = await approvePendingEmail(prev, formData);
      if (result.success) toast.success(`Rechnung ${documentLabel(result.documentNumber ?? props.documentNumber)} versendet`);
      return result;
    },
    {}
  );

  // ConfirmDialog toasts the returned error itself.
  const discard = async () => {
    const result = await discardPendingEmail(props.id);
    if (result.error) return { error: result.error };
    if (result.invoiceDeleted) toast.success("Abo-Entwurf und wartende E-Mail verworfen");
    else toast.info(result.message ?? "Wartende E-Mail entfernt");
  };

  const isEmpty = props.totalAmount === 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="text-base">{documentLabel(props.documentNumber)}</CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">
              {props.customerName}
              {props.topic && ` · ${props.topic}`}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            render={<Link href={`/invoices/${props.invoiceId}/edit?from=invoices/pending`} />}
          >
            <PencilIcon className="size-3.5 mr-1.5" />
            Positionen bearbeiten
          </Button>
        </div>
        {isEmpty && (
          <div className="flex items-center gap-2 rounded-md bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800 px-3 py-2 text-sm text-yellow-800 dark:text-yellow-300 mt-1">
            <TriangleAlertIcon className="size-4 shrink-0" />
            Rechnung hat noch keine Positionen (CHF 0.00). Bitte zuerst Positionen eintragen.
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {props.items.length > 0 && (
          <div>
            <ItemsView items={props.items} />
            <div className="flex justify-end mt-3">
              <div className="text-right text-sm space-y-1">
                {props.discountPercent > 0 && (
                  <p className="text-muted-foreground">Gesamtrabatt: {props.discountPercent}%</p>
                )}
                {props.vat ? (
                  <VatSummary vat={props.vat} />
                ) : (
                  <p className="font-semibold">Total: {formatCurrency(props.totalAmount)}</p>
                )}
              </div>
            </div>
          </div>
        )}
        <form action={formAction} onSubmit={submitKeepingInput(formAction)} className="space-y-3">
          <input type="hidden" name="id" value={props.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor={`to-${props.id}`}>Empfänger</Label>
              <Input
                id={`to-${props.id}`}
                name="to"
                type="email"
                required
                defaultValue={props.to}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`subject-${props.id}`}>Betreff</Label>
              <Input
                id={`subject-${props.id}`}
                name="subject"
                required
                defaultValue={props.subject}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`body-${props.id}`}>Nachricht</Label>
            <textarea
              id={`body-${props.id}`}
              name="body"
              rows={5}
              required
              defaultValue={props.body}
              className="w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-y"
            />
          </div>
          {state?.error && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}
          <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
            <ConfirmDialog
              title="Abo-Rechnung verwerfen"
              description="Entwurf und wartende E-Mail löschen? Die Abo-Periode wird übersprungen, das nächste Datum gilt bereits."
              confirmLabel="Verwerfen"
              onConfirm={discard}
              triggerVariant="ghost"
              triggerSize="sm"
              triggerDisabled={isPending}
            >
              <Trash2Icon className="size-4 mr-1.5" />
              Verwerfen
            </ConfirmDialog>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                render={<a href={`/api/invoices/${props.invoiceId}/pdf`} target="_blank" rel="noopener noreferrer" />}
              >
                <FileTextIcon className="size-4 mr-1.5" />
                PDF ansehen
              </Button>
              <Button type="submit" size="sm" disabled={isPending || isEmpty}>
                <SendIcon className="size-4 mr-1.5" />
                {isPending ? "Wird gesendet…" : "Senden"}
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
