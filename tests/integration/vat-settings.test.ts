import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Session } from "next-auth";
import { createTestDatabase, createValidTestCustomer } from "../test-utils";

// The VAT switch and number of the settings page against a temporary SQLite database.
const holder = vi.hoisted(() => ({ prisma: null as unknown, session: null as Session | null }));
vi.mock("@/lib/prisma", () => ({
  default: new Proxy(
    {},
    {
      get: (_t, prop) => {
        const target = holder.prisma as Record<string | symbol, unknown>;
        const value = target[prop];
        return typeof value === "function" ? value.bind(target) : value;
      },
    }
  ),
}));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => holder.session) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

import { saveSettings, setSetting } from "@/app/(app)/settings/actions";
import { countOutdatedDrafts } from "@/lib/vat-settings";

const NUMBER = "CHE-123.456.788";
const as = (role: string) =>
  ({ user: { id: "1", name: "Test", email: "t@example.com", role }, expires: "2099-01-01" }) as Session;
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
};

describe("VAT settings", () => {
  const db = createTestDatabase();
  const stored = async () => {
    const row = await db.prisma.applicationSettings.findFirstOrThrow({ include: { companyInfo: true } });
    return { enabled: row.vatEnabled, number: row.companyInfo.vatNumber };
  };
  const reset = async (vatEnabled: boolean, vatNumber: string | null) => {
    const row = await db.prisma.applicationSettings.findFirst();
    if (!row) {
      await db.prisma.applicationSettings.create({ data: { vatEnabled, companyInfo: { create: { vatNumber } } } });
    } else {
      await db.prisma.applicationSettings.update({
        where: { applicationSettingsId: row.applicationSettingsId },
        data: { vatEnabled, companyInfo: { update: { vatNumber } } },
      });
    }
  };
  const audits = () => db.prisma.auditLog.findMany({ orderBy: { id: "asc" } });

  beforeEach(async () => {
    holder.prisma = db.prisma;
    holder.session = as("Admin");
    await reset(false, null);
  });

  it("switches on only with a stored valid number", async () => {
    expect((await setSetting("vatEnabled", true)).error).toContain("gültige MWST-Nummer");
    await reset(false, "CHE-123.456.789"); // wrong check digit
    expect((await setSetting("vatEnabled", true)).error).toContain("gültige MWST-Nummer");
    expect((await stored()).enabled).toBe(false);

    expect((await saveSettings({}, form({ vatNumber: "che-123.456.788 mwst" }))).success).toBe(true);
    expect(await setSetting("vatEnabled", true)).toEqual({ success: true });
    expect(await stored()).toEqual({ enabled: true, number: NUMBER });
  });

  it("refuses an invalid number and keeps everything", async () => {
    await reset(false, NUMBER);
    expect((await saveSettings({}, form({ vatNumber: "CHE-123.456.789", companyName: "Neu" }))).error).toContain("Ungültige MWST-Nummer");
    expect((await stored()).number).toBe(NUMBER);
  });

  it("keeps the number while VAT is on; saving the form never moves the switch", async () => {
    await reset(true, NUMBER);
    expect((await saveSettings({}, form({ vatNumber: "" }))).error).toContain("Zuerst die MWST ausschalten");
    expect((await saveSettings({}, form({ vatNumber: NUMBER, vatEnabled: "false" }))).success).toBe(true);
    expect(await stored()).toEqual({ enabled: true, number: NUMBER });

    expect(await setSetting("vatEnabled", false)).toEqual({ success: true });
    expect((await saveSettings({}, form({ vatNumber: "" }))).success).toBe(true);
    expect(await stored()).toEqual({ enabled: false, number: null });
  });

  it.each(["Editor", "Viewer"])("is closed to %s", async (role) => {
    await reset(false, NUMBER);
    holder.session = as(role);
    await expect(setSetting("vatEnabled", true)).rejects.toThrow();
    await expect(saveSettings({}, form({ vatNumber: "" }))).rejects.toThrow();
    expect(await stored()).toEqual({ enabled: false, number: NUMBER });
  });

  it("audits number and switch", async () => {
    const before = (await audits()).length;
    await saveSettings({}, form({ vatNumber: NUMBER }));
    await setSetting("vatEnabled", true);
    const text = JSON.stringify((await audits()).slice(before));
    expect(text).toContain(NUMBER);
    expect(text).toContain("vatEnabled");
  });

  it("counts the drafts to be saved again in both directions", async () => {
    const { customerId } = await db.prisma.customer.create({ data: createValidTestCustomer() });
    const day = new Date("2027-01-05T00:00:00.000Z");
    const base = { customerId, date: day, totalAmount: 100 };
    const lines = (vatPercent: number) => ({ create: [{ vatCode: "Normal" as const, vatPercent, netAmount: 100, vatAmount: 8.1 }] });
    await db.prisma.invoice.create({ data: { ...base, dueDate: day } });
    await db.prisma.invoice.create({ data: { ...base, dueDate: day, vatNumber: NUMBER, vatLines: lines(8.1) } });
    await db.prisma.invoice.create({ data: { ...base, dueDate: day, vatNumber: NUMBER, vatLines: lines(7.7) } });
    await db.prisma.invoice.create({ data: { ...base, dueDate: day, state: "Sent", documentNumber: "I-1" } });
    await db.prisma.quote.create({ data: { ...base, validUntil: day } });

    const count = (on: boolean, includeQuotes = true) =>
      countOutdatedDrafts(db.prisma, on ? { vatNumber: NUMBER } : null, { includeQuotes });
    expect(await count(true)).toBe(3); // without VAT, old rate, quote
    expect(await count(true, false)).toBe(2);
    expect(await count(false)).toBe(2);
  });
});
