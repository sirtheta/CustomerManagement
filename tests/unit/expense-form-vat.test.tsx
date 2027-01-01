import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/app/(app)/accounting/actions", () => ({ createExpense: vi.fn(), updateExpense: vi.fn() }));

import ExpenseForm from "@/app/(app)/accounting/ExpenseForm";

const expense = {
  id: 1, date: "2027-01-15T00:00:00.000Z", description: "Zoll", amount: 65, categoryId: null, notes: null, supplier: null,
  dueDate: null, paidDate: null, createdAt: new Date(), updatedAt: new Date(),
  vatCode: "Normal" as const, vatPercent: 8.1, vatAmount: 50,
};
const html = (props: object) => renderToStaticMarkup(createElement(ExpenseForm, { categories: [], ...props }));

describe("expense form with VAT", () => {
  it("shows nothing about VAT while it is off", () => {
    expect(html({ expense })).not.toMatch(/MWST|Vorsteuer/);
  });

  it("starts as not recorded", () => {
    const form = html({ vatEnabled: true });
    expect(form).toContain("Nicht erfasst");
    expect(form).not.toContain('name="vatAmount"');
  });

  it("keeps the stored amount and only remarks on a high one", () => {
    const form = html({ vatEnabled: true, expense });
    expect(form).toContain("Normalsatz (8.1 %)");
    expect(form).toMatch(/name="vatAmount"[^>]*value="50.00"|value="50.00"[^>]*name="vatAmount"/);
    expect(form).toContain("Bei Einfuhrsteuer ist das richtig");
  });
});
