"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { MAX_TOPIC_LENGTH } from "@/lib/document-topic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CustomerCombobox } from "@/components/customer-combobox";
import ItemsEditor, { type ItemData } from "@/components/items-editor";
import { DatePickerInput } from "@/components/ui/date-picker";
import { addDays, swissDateString } from "@/lib/date";
import { createQuote, updateQuote, type QuoteFormState } from "./actions";
import type { Category, Customer, Quote, Item, Service, Unit } from "@prisma/client";
import { documentLabel } from "@/lib/document-display";
import { SenderProfileSelect, type SenderProfileOption } from "@/components/sender-profile-select";
import { afterEditHref } from "@/lib/return-to";
import { ServicePeriodFields } from "@/components/service-period-fields";
import { vatRatesOn } from "@/lib/vat";

type SerializedItem = Omit<Item, "unitPrice" | "quantity" | "discountPercent" | "totalAmount" | "vatPercent"> & {
  unitPrice: number; quantity: number; discountPercent: number; totalAmount: number; vatPercent: number | null;
};
type SerializedQuote = Omit<Quote, "totalAmount" | "discountPercent"> & {
  totalAmount: number; discountPercent: number; items: SerializedItem[];
};

type SerializedService = Omit<Service, "unitPrice"> & { unitPrice: number };

type Props = {
  customers: Customer[];
  services: SerializedService[];
  categories: Category[];
  defaultQuoteValidityDays: number;
  quote?: SerializedQuote;
  defaultCustomerId?: number;
  from?: string;
  unitOrder?: readonly Unit[];
  roundTo5Rappen?: boolean;
  defaultClosingText?: string;
  senderProfiles?: SenderProfileOption[];
  firstSenderLabel?: string;
  /** The company charges VAT. */
  vatEnabled?: boolean;
};

const toDay = (date: Date | null | undefined) => (date ? new Date(date).toISOString().split("T")[0] : "");

function toItemData(item: SerializedItem): ItemData {
  return {
    name: item.name,
    description: item.description ?? "",
    unit: item.unit,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    discountPercent: item.discountPercent,
    totalAmount: item.totalAmount,
    customText: item.customText ?? "",
    categoryId: item.categoryId,
    vatCode: item.vatCode,
  };
}

export default function QuoteForm({
  customers,
  services,
  categories,
  defaultQuoteValidityDays,
  quote,
  defaultCustomerId,
  from,
  unitOrder,
  roundTo5Rappen,
  defaultClosingText,
  senderProfiles = [],
  firstSenderLabel = "Standard (Firmendaten)",
  vatEnabled = false,
}: Props) {
  const action = quote ? updateQuote.bind(null, quote.id) : createQuote;

  const cancelHref = quote
    ? afterEditHref(`/quotes/${quote.id}`, from ?? null)
    : "/quotes";

  const [state, formAction, isPending] = useActionState<QuoteFormState, FormData>(
    action,
    {}
  );

  const today = swissDateString();
  const defaultDate = quote
    ? new Date(quote.date).toISOString().split("T")[0]
    : today;
  const defaultValidUntil = quote
    ? new Date(quote.validUntil).toISOString().split("T")[0]
    : (() => {
        const d = new Date();
        d.setDate(d.getDate() + defaultQuoteValidityDays);
        return d.toISOString().split("T")[0];
      })();

  const [validUntil, setValidUntil] = useState(defaultValidUntil);
  const [discountInput, setDiscountInput] = useState(quote?.discountPercent?.toString() ?? "0");
  const discountPercent = Number(discountInput.replace(",", ".")) || 0;

  const [quoteDate, setQuoteDate] = useState(defaultDate);
  const [serviceFrom, setServiceFrom] = useState(toDay(quote?.serviceFrom));
  const [serviceTo, setServiceTo] = useState(toDay(quote?.serviceTo));

  function handleDateChange(value: string) {
    setQuoteDate(value);
    setValidUntil(addDays(value, defaultQuoteValidityDays));
  }

  const defaultCustomer =
    customers.find((c) => c.customerId === (quote?.customerId ?? defaultCustomerId)) ?? null;

  const initialItems = quote ? quote.items.map(toItemData) : [];

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          {quote ? `Offerte ${documentLabel(quote.documentNumber)}` : "Neue Offerte"}
        </h1>
        <Button variant="outline" render={<Link href={cancelHref} />}>
          Abbrechen
        </Button>
      </div>

      <form action={formAction} className="space-y-4">
        {from && <input type="hidden" name="from" value={from} />}
        {state.error && (
          <p className="text-sm text-destructive">{state.error}</p>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Offertendaten</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="customerId">
                Kunde <span className="text-destructive">*</span>
              </Label>
              <CustomerCombobox
                id="customerId"
                name="customerId"
                customers={customers}
                defaultValue={defaultCustomer}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="date">
                  Datum <span className="text-destructive">*</span>
                </Label>
                <DatePickerInput
                  id="date"
                  name="date"
                  defaultValue={defaultDate}
                  onChange={handleDateChange}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="validUntil">
                  Gültig bis <span className="text-destructive">*</span>
                </Label>
                <DatePickerInput
                  id="validUntil"
                  name="validUntil"
                  value={validUntil}
                  onChange={setValidUntil}
                />
              </div>
            </div>

            {vatEnabled && (
              <ServicePeriodFields from={serviceFrom} to={serviceTo} onFromChange={setServiceFrom} onToChange={setServiceTo} />
            )}

            <SenderProfileSelect profiles={senderProfiles} firstLabel={firstSenderLabel} value={quote?.senderProfileId ?? null} />

            <div className="space-y-1.5">
              <Label htmlFor="topic">Thema</Label>
              <Input
                id="topic"
                name="topic"
                defaultValue={quote?.topic ?? ""}
                maxLength={MAX_TOPIC_LENGTH}
                placeholder="z. B. Hosting 2027 oder Installation Office 365"
              />
              <p className="text-xs text-muted-foreground">
                Optional. Erscheint als Betreffzeile auf der Offerte und in der E-Mail.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="customUserText">Zusatztext</Label>
              <textarea
                id="customUserText"
                name="customUserText"
                defaultValue={quote?.customUserText ?? ""}
                rows={3}
                placeholder="Optionaler Text für die Offerte…"
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="closingText">Schlusstext</Label>
              <textarea
                id="closingText"
                name="closingText"
                defaultValue={quote ? (quote.closingText ?? "") : (defaultClosingText ?? "")}
                rows={2}
                maxLength={500}
                placeholder="Optionaler Text am Ende der Offerte, vor der Grussformel…"
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-none"
              />
              <p className="text-xs text-muted-foreground">
                Vorschlag aus Einstellungen → Design, hier pro Offerte änderbar oder leer lassbar.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Positionen</CardTitle>
          </CardHeader>
          <CardContent>
            <ItemsEditor services={services} categories={categories} initialItems={initialItems}
              showDiscount
              unitOrder={unitOrder}
              documentDiscountPercent={discountPercent}
              roundTo5Rappen={roundTo5Rappen}
              // The end of the service decides the rate (only a start = that single day), else the quote date.
              vat={vatEnabled ? { rates: vatRatesOn(serviceTo || serviceFrom || quoteDate) } : undefined}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Rabatt auf Gesamtofferte</CardTitle></CardHeader>
          <CardContent className="space-y-1.5">
            <Label htmlFor="discountPercent">Rabatt (%)</Label>
            <input
              id="discountPercent"
              name="discountPercent"
              type="number"
              min="0"
              max="100"
              step="any"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              className="h-9 w-32 rounded-lg border border-input bg-transparent px-2.5 text-sm"
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="outline" render={<Link href={cancelHref} />}>
            Abbrechen
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Speichern…" : "Speichern"}
          </Button>
        </div>
      </form>
    </div>
  );
}
