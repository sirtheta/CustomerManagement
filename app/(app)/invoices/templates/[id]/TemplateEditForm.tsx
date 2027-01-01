"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ItemsEditor, { type EditorVat, type ItemData } from "@/components/items-editor";
import { updateTemplate } from "../actions";
import { useActionToast, type ActionState } from "@/hooks/use-action-toast";
import Link from "next/link";
import type { Category, Service, Unit } from "@prisma/client";
import { TopicTemplateField } from "@/components/topic-template-field";

type SerializedService = Omit<Service, "unitPrice"> & { unitPrice: number };

type Props = {
  templateId: number;
  name: string;
  topic: string | null;
  initialItems: ItemData[];
  services: SerializedService[];
  categories: Category[];
  unitOrder?: readonly Unit[];
  /** Today's rates while VAT is on, for the preview; the invoice gets those of its own date. */
  vat?: EditorVat;
};

export default function TemplateEditForm({ templateId, name, topic, initialItems, services, categories, unitOrder, vat }: Props) {
  const action = updateTemplate.bind(null, templateId);
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(action, {});
  useActionToast(state, "Vorlage gespeichert", { toastErrors: false });

  return (
    <form action={formAction} className="space-y-4">
      <h1 className="text-2xl font-semibold">Vorlage bearbeiten</h1>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <Card>
        <CardHeader>
          <CardTitle>Vorlagendaten</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" defaultValue={name} required className="max-w-sm" />
          </div>
          <TopicTemplateField id="topic" defaultValue={topic ?? ""} />
        </CardContent>
      </Card>

      <ItemsEditor services={services} categories={categories} initialItems={initialItems} unitOrder={unitOrder} vat={vat} />

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Speichern…" : "Speichern"}
        </Button>
        <Button variant="outline" render={<Link href="/invoices/templates" />}>
          Abbrechen
        </Button>
      </div>
    </form>
  );
}
