"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { MAX_TOPIC_LENGTH, resolveTopic } from "@/lib/document-topic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CustomerCombobox } from "@/components/customer-combobox";
import ItemsEditor, { type EditorVat, type ItemData } from "@/components/items-editor";
import { DatePickerInput } from "@/components/ui/date-picker";
import { addDays, swissDateString } from "@/lib/date";
import { effectivePaymentTermDays } from "@/lib/customer-billing";
import { customerDisplayName } from "@/lib/customer-display";
import { createInvoice, updateInvoice, type InvoiceFormState } from "./actions";
import type { Category, Customer, Invoice, Item, Service, Unit, VatCode } from "@prisma/client";
import { documentLabel } from "@/lib/document-display";
import { SenderProfileSelect, type SenderProfileOption } from "@/components/sender-profile-select";
import { afterEditHref } from "@/lib/return-to";
import { ServicePeriodFields } from "@/components/service-period-fields";
import { vatRatesOn } from "@/lib/vat";

type SerializedItem = Omit<Item, "unitPrice" | "quantity" | "discountPercent" | "totalAmount" | "vatPercent"> & {
  unitPrice: number; quantity: number; discountPercent: number; totalAmount: number; vatPercent: number | null;
};
type SerializedInvoice = Omit<Invoice, "totalAmount" | "discountPercent"> & {
  totalAmount: number; discountPercent: number; items: SerializedItem[];
};

type SerializedService = Omit<Service, "unitPrice"> & { unitPrice: number };

type SerializedTemplateItem = {
  id: number;
  templateId: number;
  name: string;
  description: string | null;
  unit: Unit;
  unitPrice: number;
  quantity: number;
  discountPercent: number;
  categoryId: number | null;
  vatCode: VatCode;
};

type SerializedTemplate = {
  id: number;
  name: string;
  topic: string | null;
  items: SerializedTemplateItem[];
};

type Props = {
  customers: Customer[];
  services: SerializedService[];
  categories: Category[];
  defaultPaymentTermDays: number;
  invoice?: SerializedInvoice;
  templates?: SerializedTemplate[];
  defaultCustomerId?: number;
  from?: string;
  creditNoteFor?: { id: number; documentNumber: string | null };
  unitOrder?: readonly Unit[];
  roundTo5Rappen?: boolean;
  senderProfiles?: SenderProfileOption[];
  firstSenderLabel?: string;
  /** The company charges VAT; not used for credit notes. */
  vatEnabled?: boolean;
  /** Codes and rates of the original, for a credit note to an invoice with VAT. */
  creditVat?: EditorVat;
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

export default function InvoiceForm({
  customers,
  services,
  categories,
  defaultPaymentTermDays,
  invoice,
  templates = [],
  defaultCustomerId,
  from,
  creditNoteFor,
  unitOrder,
  roundTo5Rappen,
  senderProfiles = [],
  firstSenderLabel = "Standard (Firmendaten)",
  vatEnabled = false,
  creditVat,
}: Props) {
  const action = invoice
    ? updateInvoice.bind(null, invoice.id)
    : createInvoice;

  const cancelHref = invoice
    ? afterEditHref(`/invoices/${invoice.id}`, from ?? null)
    : "/invoices";

  const [state, formAction, isPending] = useActionState<InvoiceFormState, FormData>(
    action,
    {}
  );

  const today = swissDateString();
  const defaultDate = invoice
    ? new Date(invoice.date).toISOString().split("T")[0]
    : today;

  const initialCustomer =
    customers.find((c) => c.customerId === (invoice?.customerId ?? defaultCustomerId)) ?? null;
  // Term of the selected customer, else the global default. Existing invoices keep their due date.
  const [termDays, setTermDays] = useState(
    effectivePaymentTermDays(initialCustomer, defaultPaymentTermDays)
  );
  const [invoiceDate, setInvoiceDate] = useState(defaultDate);
  const defaultDueDate = invoice
    ? new Date(invoice.dueDate).toISOString().split("T")[0]
    : addDays(defaultDate, termDays);

  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [discountInput, setDiscountInput] = useState(invoice?.discountPercent?.toString() ?? "0");
  const discountPercent = Number(discountInput.replace(",", ".")) || 0;

  const [serviceFrom, setServiceFrom] = useState(toDay(invoice?.serviceFrom));
  const [serviceTo, setServiceTo] = useState(toDay(invoice?.serviceTo));
  // The end of the service decides the rate (only a start = that single day), else the invoice date.
  const showVatFields = vatEnabled && !creditNoteFor;
  const editorVat = creditNoteFor
    ? creditVat
    : vatEnabled
      ? { rates: vatRatesOn(serviceTo || serviceFrom || invoiceDate) }
      : undefined;

  function handleDateChange(value: string) {
    setInvoiceDate(value);
    setDueDate(addDays(value, termDays));
  }

  function handleCustomerChange(customer: Customer | null) {
    const days = effectivePaymentTermDays(customer, defaultPaymentTermDays);
    setTermDays(days);
    if (!invoice) setDueDate(addDays(invoiceDate, days));
  }

  const defaultCustomer = initialCustomer;

  const initialItems = invoice ? invoice.items.map(toItemData) : [];
  const [templateKey, setTemplateKey] = useState(0);
  const [topic, setTopic] = useState(invoice?.topic ?? "");
  const [currentItems, setCurrentItems] = useState<ItemData[]>(initialItems);

  function handleTemplateLoad(templateId: string | null) {
    if (!templateId) return;
    const tpl = templates.find((t) => t.id.toString() === templateId);
    if (!tpl) return;
    setCurrentItems(
      tpl.items.map((item) => ({
        name: item.name,
        description: item.description ?? "",
        unit: item.unit,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        discountPercent: item.discountPercent ?? 0,
        totalAmount: item.unitPrice * item.quantity,
        customText: "",
        categoryId: item.categoryId,
        vatCode: item.vatCode,
      }))
    );
    setTemplateKey((k) => k + 1);
    // A topic typed by hand wins; {period} only means something on subscription invoices.
    const templateTopic = resolveTopic(tpl.topic);
    if (templateTopic && !topic.trim()) setTopic(templateTopic);
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">
            {invoice ? `${creditNoteFor ? "Gutschrift" : "Rechnung"} ${documentLabel(invoice.documentNumber)}` : "Neue Rechnung"}
          </h1>
          {creditNoteFor && (
            <p className="text-sm text-muted-foreground">
              Zu Rechnung {documentLabel(creditNoteFor.documentNumber)}. Erfasse die gutzuschreibenden Beträge positiv.
            </p>
          )}
        </div>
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
            <CardTitle>{creditNoteFor ? "Gutschriftsdaten" : "Rechnungsdaten"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="customerId">
                Kunde <span className="text-destructive">*</span>
              </Label>
              {creditNoteFor ? (
                <>
                  <input type="hidden" name="customerId" value={invoice!.customerId} />
                  <p className="text-sm">{defaultCustomer && customerDisplayName(defaultCustomer)}</p>
                </>
              ) : (
                <CustomerCombobox
                  id="customerId"
                  name="customerId"
                  customers={customers}
                  defaultValue={defaultCustomer}
                  onValueChange={handleCustomerChange}
                  required
                />
              )}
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

              {!creditNoteFor && (
                <div className="space-y-1.5">
                  <Label htmlFor="dueDate">
                    Fälligkeitsdatum <span className="text-destructive">*</span>
                  </Label>
                  <DatePickerInput
                    id="dueDate"
                    name="dueDate"
                    value={dueDate}
                    onChange={setDueDate}
                  />
                </div>
              )}
            </div>

            {showVatFields && (
              <ServicePeriodFields from={serviceFrom} to={serviceTo} onFromChange={setServiceFrom} onToChange={setServiceTo} />
            )}

            {/* A credit note keeps the sender of its original invoice. */}
            {!creditNoteFor && (
              <SenderProfileSelect profiles={senderProfiles} firstLabel={firstSenderLabel} value={invoice?.senderProfileId ?? null} />
            )}

            <div className="space-y-1.5">
              <Label htmlFor="topic">Thema</Label>
              <Input
                id="topic"
                name="topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={MAX_TOPIC_LENGTH}
                placeholder="z. B. Hosting 2027 oder Installation Office 365"
              />
              <p className="text-xs text-muted-foreground">
                Optional. Erscheint als Betreffzeile auf der Rechnung und in der E-Mail.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="customUserText">Zusatztext</Label>
              <textarea
                id="customUserText"
                name="customUserText"
                defaultValue={invoice?.customUserText ?? ""}
                rows={3}
                placeholder="Optionaler Text für die Rechnung…"
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-none"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Positionen</CardTitle>
              {templates.length > 0 && !invoice && (
                <Select onValueChange={handleTemplateLoad}>
                  <SelectTrigger className="w-48 h-7 text-xs">
                    <SelectValue placeholder="Vorlage laden…" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id.toString()}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <ItemsEditor key={templateKey} services={services} categories={categories} initialItems={currentItems} showDiscount={!creditNoteFor}
              unitOrder={unitOrder}
              documentDiscountPercent={discountPercent}
              roundTo5Rappen={roundTo5Rappen}
              vat={editorVat}
              documentDiscountLabel={creditNoteFor ? `Rabatt der Originalrechnung ${discountPercent} %` : undefined}
            />
          </CardContent>
        </Card>

        {creditNoteFor ? (
          // A credit note keeps the original's discount so a full credit matches the original amount.
          <input type="hidden" name="discountPercent" value={invoice?.discountPercent?.toString() ?? "0"} />
        ) : (
          <Card>
            <CardHeader><CardTitle>Rabatt auf Gesamtrechnung</CardTitle></CardHeader>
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
        )}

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
