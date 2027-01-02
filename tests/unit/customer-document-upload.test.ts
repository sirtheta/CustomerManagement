import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

vi.mock("@/lib/prisma", () => ({ default: { document: { create: vi.fn() } } }));
vi.mock("@/lib/permissions", () => ({ requireAdmin: vi.fn(), requireEditor: vi.fn().mockResolvedValue({ user: {} }) }));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { uploadDocument } from "@/app/(app)/customers/document-actions";
import prisma from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

const photo = new Uint8Array(readFileSync(join(__dirname, "../fixtures/photo.heic")));

function upload(bytes: Uint8Array<ArrayBuffer>, name: string) {
  const fd = new FormData();
  fd.append("file", new File([bytes], name));
  return uploadDocument(7, {}, fd);
}

describe("uploadDocument with HEIC", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.document.create).mockResolvedValue({ documentId: 3 } as never);
  });

  it("stores and audits the photo as JPG", async () => {
    expect(await upload(photo, "Foto.HEIC")).toMatchObject({ success: true });
    const { data } = vi.mocked(prisma.document.create).mock.calls[0][0];
    expect(data).toMatchObject({ customerId: 7, name: "Foto.jpg", fileType: ".jpg" });
    expect([...(data.content as Uint8Array).subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    expect(logAudit).toHaveBeenCalledWith(expect.anything(), "CREATE", "CustomerDocument", 3, "Foto.jpg", { customerId: 7 });
  });

  it("stores nothing when the photo cannot be converted", async () => {
    expect(await upload(photo.slice(0, 200), "kaputt.heic")).toEqual({ error: expect.stringContaining("kaputt.heic") });
    expect(prisma.document.create).not.toHaveBeenCalled();
  });
});
