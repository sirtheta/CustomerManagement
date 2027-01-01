import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  default: {
    expense: {
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findUnique: vi.fn(),
    },
    expenseReceipt: {
      findMany: vi.fn(),
    },
    applicationSettings: { findFirst: vi.fn() },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/audit", () => ({
  logAudit: vi.fn(),
}));

import {
  createExpense,
  updateExpense,
  deleteExpense,
} from "@/app/(app)/accounting/actions";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { logAudit } from "@/lib/audit";

const editorSession = {
  user: { id: "1", name: "Editor User", email: "editor@example.com", role: "Editor" },
} as never;

const adminSession = {
  user: { id: "2", name: "Admin User", email: "admin@example.com", role: "Admin" },
} as never;

const viewerSession = {
  user: { id: "3", name: "Viewer User", email: "viewer@example.com", role: "Viewer" },
} as never;

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

describe("accounting actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createExpense", () => {
    it("rejects Viewer role", async () => {
      vi.mocked(auth).mockResolvedValue(viewerSession);
      vi.mocked(redirect).mockImplementation(() => {
        throw new Error("REDIRECT:/dashboard");
      });

      await expect(
        createExpense({}, form({ date: "2026-01-15", description: "Büromaterial", amount: "50" }))
      ).rejects.toThrow("REDIRECT:/dashboard");
      expect(prisma.expense.create).not.toHaveBeenCalled();
    });

    it("returns field errors for missing required fields", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);

      const result = await createExpense({}, form({}));
      expect(result.fieldErrors?.date).toBeDefined();
      expect(result.fieldErrors?.description).toBeDefined();
      expect(result.fieldErrors?.amount).toBeDefined();
      expect(prisma.expense.create).not.toHaveBeenCalled();
    });

    it("rejects a non-positive amount", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);

      const result = await createExpense(
        {},
        form({ date: "2026-01-15", description: "Büromaterial", amount: "-10" })
      );
      expect(result.fieldErrors?.amount).toBe("Betrag muss eine positive Zahl sein.");
      expect(prisma.expense.create).not.toHaveBeenCalled();
    });

    it("creates an expense and writes an audit log for Editor", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      vi.mocked(prisma.expense.create).mockResolvedValue({
        id: 1,
        description: "Büromaterial",
      } as never);

      const result = await createExpense(
        {},
        form({ date: "2026-01-15", description: "Büromaterial", amount: "50", paid: "on" })
      );

      expect(result).toEqual({ success: true, redirectTo: "/accounting?year=2026" });

      expect(prisma.expense.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          description: "Büromaterial",
          amount: 50,
          paidDate: new Date("2026-01-15"),
        }),
      });
      expect(logAudit).toHaveBeenCalledWith(editorSession, "CREATE", "Expense", 1, "Büromaterial");
    });

    it("stores an open supplier invoice without paidDate", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      vi.mocked(prisma.expense.create).mockResolvedValue({ id: 2, description: "Hosting" } as never);

      const result = await createExpense(
        {},
        form({
          date: "2026-01-15",
          description: "Hosting",
          amount: "99",
          supplier: " Muster AG ",
          dueDate: "2026-02-14",
        })
      );

      expect(result.success).toBe(true);

      expect(prisma.expense.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          supplier: "Muster AG",
          dueDate: new Date("2026-02-14"),
          paidDate: null,
        }),
      });
    });

    it("uses the entered payment date, and drops it when the expense is not marked paid", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      vi.mocked(prisma.expense.create).mockResolvedValue({ id: 4, description: "Hosting" } as never);
      const base = { date: "2026-01-15", description: "Hosting", amount: "99", paidDate: "2026-02-01" };

      await createExpense({}, form({ ...base, paid: "on" }));
      expect(prisma.expense.create).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ paidDate: new Date("2026-02-01") }),
      });

      await createExpense({}, form(base));
      expect(prisma.expense.create).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ paidDate: null }),
      });
    });

    it("stores valid receipts with the expense", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      vi.mocked(prisma.expense.create).mockResolvedValue({ id: 3, description: "Papier" } as never);
      const fd = form({ date: "2026-01-15", description: "Papier", amount: "10" });
      fd.append("receipts", new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "beleg.pdf"));

      expect((await createExpense({}, fd)).success).toBe(true);

      expect(prisma.expense.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          receipts: {
            create: [expect.objectContaining({ name: "beleg.pdf", fileType: ".pdf", size: 5 })],
          },
        }),
      });
    });

    it("rejects a receipt whose content does not match its extension", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      const fd = form({ date: "2026-01-15", description: "Papier", amount: "10" });
      fd.append("receipts", new File(["<html></html>"], "beleg.pdf"));

      const result = await createExpense({}, fd);

      expect(result.error).toContain("entspricht nicht");
      expect(prisma.expense.create).not.toHaveBeenCalled();
    });

    it("rejects a receipt with a disallowed file type", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      const fd = form({ date: "2026-01-15", description: "Papier", amount: "10" });
      fd.append("receipts", new File(["x"], "beleg.exe"));

      const result = await createExpense({}, fd);

      expect(result.error).toContain("nicht erlaubt");
      expect(prisma.expense.create).not.toHaveBeenCalled();
    });
  });

  describe("updateExpense", () => {
    it("rejects Viewer role", async () => {
      vi.mocked(auth).mockResolvedValue(viewerSession);
      vi.mocked(redirect).mockImplementation(() => {
        throw new Error("REDIRECT:/dashboard");
      });

      await expect(
        updateExpense(1, {}, form({ date: "2026-01-15", description: "Miete", amount: "1200" }))
      ).rejects.toThrow("REDIRECT:/dashboard");
      expect(prisma.expense.update).not.toHaveBeenCalled();
    });

    it("updates an expense and writes an audit log for Admin", async () => {
      vi.mocked(auth).mockResolvedValue(adminSession);
      vi.mocked(prisma.expense.update).mockResolvedValue({} as never);

      const result = await updateExpense(
        1,
        {},
        form({ date: "2025-12-31", description: "Miete", amount: "1200" })
      );

      expect(result).toEqual({ success: true, redirectTo: "/accounting?year=2025" });

      expect(prisma.expense.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({ description: "Miete", amount: 1200 }),
      });
      expect(logAudit).toHaveBeenCalledWith(adminSession, "UPDATE", "Expense", 1, "Miete");
    });
  });

  describe("input tax", () => {
    const base = { date: "2027-01-15", description: "Material", amount: "540.50" };
    const vat = (vatEnabled: boolean) =>
      vi.mocked(prisma.applicationSettings.findFirst).mockResolvedValue({
        vatEnabled,
        companyInfo: { vatNumber: "CHE-123.456.788" },
      } as never);
    const saved = () => vi.mocked(prisma.expense.update).mock.calls[0][0].data;

    beforeEach(() => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      vi.mocked(prisma.expense.create).mockResolvedValue({ id: 1, description: "Material" } as never);
      vi.mocked(prisma.expense.update).mockResolvedValue({} as never);
      vi.mocked(prisma.expense.findUnique).mockResolvedValue({ vatAmount: { toNumber: () => 40.5 } } as never);
    });

    it("stores the amount of the form and the rate of the server", async () => {
      vat(true);
      await createExpense({}, form({ ...base, vatCode: "Normal", vatAmount: "40,50", vatPercent: "99" }));
      expect(prisma.expense.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ amount: 540.5, vatCode: "Normal", vatPercent: 8.1, vatAmount: 40.5 }),
      });
    });

    it("returns every input with the error", async () => {
      vat(true);
      const fields = { ...base, vatCode: "Normal", vatAmount: "600" };
      const result = await updateExpense(1, {}, form(fields));
      expect(result.fieldErrors?.vatAmount).toBe("Die Vorsteuer darf nicht höher sein als der Betrag.");
      expect(result.values).toEqual(fields);
      expect(prisma.expense.update).not.toHaveBeenCalled();
    });

    it("leaves stored values alone while VAT is off, whatever the form says", async () => {
      vat(false);
      await updateExpense(1, {}, form({ ...base, vatCode: "", vatAmount: "" }));
      expect(saved()).not.toHaveProperty("vatAmount");
      expect(saved()).not.toHaveProperty("vatCode");
    });

    it("drops a stored tax that exceeds the new amount", async () => {
      vat(false);
      await updateExpense(1, {}, form({ ...base, amount: "20" }));
      expect(saved()).toMatchObject({ vatCode: null, vatPercent: null, vatAmount: null });
    });
  });

  describe("updateExpense receipt removal", () => {
    const base = { date: "2026-01-15", description: "Miete", amount: "1200" };

    it("deletes marked receipts on save and audits each one (Admin)", async () => {
      vi.mocked(auth).mockResolvedValue(adminSession);
      vi.mocked(prisma.expenseReceipt.findMany).mockResolvedValue([{ id: 9, name: "beleg.pdf" }] as never);
      vi.mocked(prisma.expense.update).mockResolvedValue({} as never);
      const fd = form(base);
      fd.append("deleteReceiptIds", "9");

      expect((await updateExpense(4, {}, fd)).success).toBe(true);

      expect(prisma.expenseReceipt.findMany).toHaveBeenCalledWith({
        where: { id: { in: [9] }, expenseId: 4 },
        select: { id: true, name: true },
      });
      expect(prisma.expense.update).toHaveBeenCalledWith({
        where: { id: 4 },
        data: expect.objectContaining({ receipts: { deleteMany: { id: { in: [9] } } } }),
      });
      expect(logAudit).toHaveBeenCalledWith(adminSession, "DELETE", "ExpenseReceipt", 9, "beleg.pdf");
    });

    it("refuses receipt removal for Editor and saves nothing", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      const fd = form(base);
      fd.append("deleteReceiptIds", "9");

      const result = await updateExpense(4, {}, fd);

      expect(result.error).toContain("Admin");
      expect(prisma.expense.update).not.toHaveBeenCalled();
    });
  });

  describe("deleteExpense", () => {
    it("rejects Editor role (Admin only)", async () => {
      vi.mocked(auth).mockResolvedValue(editorSession);
      vi.mocked(redirect).mockImplementation(() => {
        throw new Error("REDIRECT:/dashboard");
      });

      await expect(deleteExpense(1)).rejects.toThrow("REDIRECT:/dashboard");
      expect(prisma.expense.delete).not.toHaveBeenCalled();
    });

    it("deletes an expense and writes an audit log for Admin", async () => {
      vi.mocked(auth).mockResolvedValue(adminSession);
      vi.mocked(prisma.expense.findUnique).mockResolvedValue({
        description: "Miete",
        date: new Date("2025-03-01T00:00:00Z"),
      } as never);
      vi.mocked(prisma.expense.delete).mockResolvedValue({} as never);
      vi.mocked(redirect).mockImplementation((url: string) => {
        throw new Error(`REDIRECT:${url}`);
      });

      // Leaves the detail page for the list of the expense's year, with a toast
      await expect(deleteExpense(1)).rejects.toThrow("REDIRECT:/accounting?year=2025&flash=expense-deleted");

      expect(prisma.expense.delete).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(logAudit).toHaveBeenCalledWith(adminSession, "DELETE", "Expense", 1, "Miete");
      expect(vi.mocked(logAudit).mock.invocationCallOrder[0]).toBeLessThan(
        vi.mocked(redirect).mock.invocationCallOrder[0],
      );
    });
  });
});
