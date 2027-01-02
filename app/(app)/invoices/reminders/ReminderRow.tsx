"use client";

import { useActionState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { sendReminder, dismissReminder, undoDismissReminder } from "./actions";
import type { ActionState } from "@/hooks/use-action-toast";
import { submitKeepingInput } from "@/hooks/submit-keeping-input";
import { ChevronRightIcon, ClockIcon, SendIcon } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { documentLabel } from "@/lib/document-display";

import { reminderTitle } from "@/lib/reminder-charges";

type Props = {
  reminderId: number;
  invoiceId: number;
  documentNumber: string | null;
  /** Topic of the invoice, shown after the customer name. */
  topic: string | null;
  customerName: string;
  /** Open remainder (after payments and sent credit notes): what the notice requests. */
  totalAmount: number;
  invoiceTotal: number;
  paidAmount: number;
  creditedAmount: number;
  dueDate: string;
  /** Whole days past the due date, shown in the collapsed summary line. */
  daysOverdue: number;
  customerEmail: string;
  reminderLevel: number;
  defaultSubject: string;
  defaultBody: string;
  feeRappen: number;
  interestRappen: number;
  lastLevelSent: boolean;
  /** Newest notice of this reminder (from `SentDocument`), null before the first one. */
  lastSent: { level: number; title: string; date: string } | null;
  /** `ApplicationSettings.reminderCooldownDays`: how long "Zurückstellen" hides the reminder. */
  cooldownDays: number;
};

function SnoozeButton({ cooldownDays, pending, onClick }: { cooldownDays: number; pending: boolean; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-muted-foreground"
      disabled={pending}
      title={`Blendet die Mahnung ${cooldownDays} Tage aus, ohne etwas zu senden. Danach erscheint sie wieder mit derselben Stufe.`}
      onClick={onClick}
    >
      <ClockIcon className="size-4 mr-1.5" />
      {pending ? "Wird zurückgestellt…" : `${cooldownDays} ${cooldownDays === 1 ? "Tag" : "Tage"} später erinnern`}
    </Button>
  );
}

export default function ReminderRow(props: Props) {
  const label = documentLabel(props.documentNumber);

  // The toasts are raised right where the action result arrives, not from an effect of this card:
  // on success the revalidated list no longer contains the card, so an effect would never run.
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(async (prev, formData) => {
    const result = await sendReminder(prev, formData);
    if (result.success) toast.success(`Mahnung für ${label} versendet`);
    else if (result.error) toast.error(result.error);
    return result;
  }, {});
  const [dismissing, startDismiss] = useTransition();

  const levelLabel = reminderTitle(props.reminderLevel);
  const { reminderId, cooldownDays } = props;

  const undoSnooze = async (snoozedUntil: string) => {
    const result = await undoDismissReminder(reminderId, snoozedUntil);
    if (result.success) toast.success(`Mahnung für ${label} wird wieder angezeigt`);
    else if (result.error) toast.error(result.error);
  };

  const snooze = () =>
    startDismiss(async () => {
      const result = await dismissReminder(reminderId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      const until = result.snoozedUntil;
      toast.success(
        `Mahnung für ${label} für ${cooldownDays} ${cooldownDays === 1 ? "Tag" : "Tage"} zurückgestellt`,
        until ? { action: { label: "Rückgängig", onClick: () => void undoSnooze(until) } } : undefined
      );
    });

  return (
    <Card id={`reminder-${props.reminderId}`} className="scroll-mt-28 py-0">
      {/* Collapsed to one line so a long list stays scannable; ReminderHighlight opens the targeted card. */}
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 sm:items-center [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 sm:mt-0" />
          {/* Two rows on narrow screens (number + amount, then level, customer, days), one line from sm up. */}
          <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 sm:flex sm:gap-x-2">
            <span className="font-medium sm:shrink-0">{label}</span>
            <span className="col-start-2 row-start-1 text-right font-medium tabular-nums sm:order-1 sm:ml-auto sm:shrink-0">
              {formatCurrency(props.totalAmount)}
            </span>
            <span className="col-span-2 row-start-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:contents">
              <span className="text-xs text-muted-foreground sm:shrink-0">{levelLabel}</span>
              <span className="min-w-0 text-muted-foreground sm:truncate">
                {props.customerName}
                {props.topic && ` · ${props.topic}`}
              </span>
              <span className="text-xs text-destructive tabular-nums sm:order-2 sm:shrink-0">
                {props.daysOverdue} {props.daysOverdue === 1 ? "Tag" : "Tage"} überfällig
              </span>
            </span>
          </span>
        </summary>
        <div className="space-y-4 border-t border-border py-4">
      <CardHeader>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <p className="text-sm text-muted-foreground">
              {props.customerName}
              {props.topic && ` · ${props.topic}`} · Fällig:{" "}
              <span className="text-destructive font-medium">{props.dueDate}</span> ·{" "}
              {props.paidAmount > 0 || props.creditedAmount > 0 ? "offen " : ""}
              {formatCurrency(props.totalAmount)}
            </p>
            {(props.paidAmount > 0 || props.creditedAmount > 0) && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {[
                  `Rechnungsbetrag ${formatCurrency(props.invoiceTotal)}`,
                  props.paidAmount > 0 ? `Teilzahlung erhalten ${formatCurrency(props.paidAmount)}` : null,
                  props.creditedAmount > 0 ? `Gutschrift ${formatCurrency(props.creditedAmount)}` : null,
                  `gemahnt wird der offene Rest von ${formatCurrency(props.totalAmount)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {!props.lastLevelSent && (props.feeRappen > 0 || props.interestRappen > 0) && (
              <p className="text-xs text-muted-foreground mt-0.5">
                + Mahngebühr {formatCurrency(props.feeRappen / 100)} · Verzugszins{" "}
                {formatCurrency(props.interestRappen / 100)} (auf dem Beleg)
              </p>
            )}
            <p className="text-xs text-muted-foreground mt-0.5">
              {props.lastSent
                ? `Letzte Mahnung: ${props.lastSent.title} (Stufe ${props.lastSent.level}) am ${props.lastSent.date}`
                : "Noch keine Mahnung versendet"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!props.lastLevelSent && (
              <Button
                variant="outline"
                size="sm"
                render={<a href={`/api/reminders/${props.reminderId}/pdf`} target="_blank" rel="noopener noreferrer" />}
              >
                Mahnung als PDF ansehen
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/invoices/${props.invoiceId}?from=invoices/reminders`} />}
            >
              Rechnung anzeigen
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {props.lastLevelSent ? (
          <p className="text-sm text-muted-foreground">
            Letzte Stufe erreicht. Die App sendet keine weitere Mahnung, weitere Schritte (z. B. Betreibung)
            erfolgen ausserhalb der App. Die Rechnung bleibt hier sichtbar, bis sie bezahlt ist.
          </p>
        ) : (
        <form action={formAction} onSubmit={submitKeepingInput(formAction)} className="space-y-3">
          <input type="hidden" name="reminderId" value={props.reminderId} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor={`to-${props.reminderId}`}>Empfänger</Label>
              <Input
                id={`to-${props.reminderId}`}
                name="to"
                type="email"
                required
                defaultValue={props.customerEmail}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`subject-${props.reminderId}`}>Betreff</Label>
              <Input
                id={`subject-${props.reminderId}`}
                name="subject"
                required
                defaultValue={props.defaultSubject}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`body-${props.reminderId}`}>Nachricht</Label>
            <textarea
              id={`body-${props.reminderId}`}
              name="body"
              rows={5}
              required
              defaultValue={props.defaultBody}
              className="w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-y"
            />
          </div>
          {state?.error && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}
          <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
            <SnoozeButton cooldownDays={cooldownDays} pending={dismissing} onClick={snooze} />
            <Button type="submit" size="sm" className="ml-auto" disabled={isPending}>
              <SendIcon className="size-4 mr-1.5" />
              {isPending ? "Wird gesendet…" : `${levelLabel} senden`}
            </Button>
          </div>
        </form>
        )}
      </CardContent>
        </div>
      </details>
    </Card>
  );
}
