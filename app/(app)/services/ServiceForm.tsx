"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createService, updateService, type ServiceFormState } from "./actions";
import { UNIT_LABELS, UNIT_VALUES } from "@/lib/units";
import { VatCodeSelect } from "@/components/vat-code-select";
import type { VatRates } from "@/lib/vat";
import type { Category, Service, Unit } from "@prisma/client";

type SerializedService = Omit<Service, "unitPrice"> & { unitPrice: number };

type Props = {
  service?: SerializedService;
  categories: Category[];
  /** Units in dropdown order (most used first); defaults to the fixed order. */
  unitOrder?: readonly Unit[];
  /** Today's rates while VAT is on; without them the field is hidden and the stored code stays. */
  vatRates?: VatRates;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-destructive mt-1" role="alert">
      {message}
    </p>
  );
}

export default function ServiceForm({ service, categories, unitOrder = UNIT_VALUES, vatRates }: Props) {
  const action = service
    ? updateService.bind(null, service.id)
    : createService;

  const [state, formAction, isPending] = useActionState<ServiceFormState, FormData>(
    action,
    {}
  );

  const fe = state.fieldErrors ?? {};

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          {service ? "Leistung bearbeiten" : "Neue Leistung"}
        </h1>
        <Button variant="outline" render={<Link href="/services" />}>
          Abbrechen
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Leistungsdaten</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
            {state.error && !state.fieldErrors && (
              <p className="text-sm text-destructive">{state.error}</p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="name">
                Bezeichnung <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                name="name"
                required
                defaultValue={service?.name ?? ""}
                placeholder="z.B. Webentwicklung"
                aria-invalid={!!fe.name}
                aria-describedby={fe.name ? "name-error" : undefined}
              />
              <FieldError id="name-error" message={fe.name} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Beschreibung</Label>
              <textarea
                id="description"
                name="description"
                defaultValue={service?.description ?? ""}
                rows={3}
                placeholder="Kurze Beschreibung der Leistung"
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="unit">
                  Einheit <span className="text-destructive">*</span>
                </Label>
                <Select name="unit" defaultValue={service?.unit ?? "Hour"}>
                  <SelectTrigger id="unit" className="w-full">
                    <SelectValue placeholder="Einheit wählen">
                      {(value: string | null) =>
                        value ? (UNIT_LABELS[value as Unit] ?? value) : "Einheit wählen"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {unitOrder.map((unit) => (
                      <SelectItem key={unit} value={unit}>
                        {UNIT_LABELS[unit]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="unitPrice">
                  Preis (CHF) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="unitPrice"
                  name="unitPrice"
                  type="text"
                  inputMode="decimal"
                  required
                  defaultValue={service?.unitPrice ?? ""}
                  placeholder="0.00"
                  aria-invalid={!!fe.unitPrice}
                  aria-describedby={fe.unitPrice ? "unitPrice-error" : undefined}
                />
                <FieldError id="unitPrice-error" message={fe.unitPrice} />
              </div>
            </div>

            {vatRates && (
              <div className="space-y-1.5">
                <Label htmlFor="vatCode">MWST</Label>
                <VatCodeSelect id="vatCode" name="vatCode" defaultValue={service?.vatCode ?? "Normal"} rates={vatRates} />
                <p className="text-xs text-muted-foreground">Der Preis oben versteht sich ohne MWST.</p>
              </div>
            )}

            {categories.length === 0 ? (
              <div className="space-y-1.5">
                <Label>Kategorie</Label>
                <p className="text-sm text-muted-foreground">
                  Noch keine Kategorien vorhanden.{" "}
                  <Link href="/settings/categories" className="font-medium text-foreground underline">
                    Kategorien verwalten →
                  </Link>
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="categoryId">Kategorie</Label>
                <Select
                  name="categoryId"
                  defaultValue={service?.categoryId?.toString() ?? ""}
                >
                  <SelectTrigger id="categoryId" className="w-full">
                    <SelectValue placeholder="Keine Kategorie">
                      {(value: string | null) =>
                        value
                          ? (categories.find((c) => c.categoryId.toString() === value)?.name ?? value)
                          : "Keine Kategorie"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Keine Kategorie</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.categoryId} value={cat.categoryId.toString()}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="pt-1">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked={service?.isActive ?? true}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                Leistung aktiv
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" render={<Link href="/services" />}>
                Abbrechen
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Speichern…" : "Speichern"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
