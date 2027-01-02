import { prepareUpload } from "@/lib/upload-prepare";
import { isHeicExtension } from "@/lib/heic";

export const MAX_RECEIPT_SIZE = 5 * 1024 * 1024; // 5 MB

export const RECEIPT_MIME_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export type ValidReceipt = {
  name: string;
  fileType: string;
  size: number;
  content: Uint8Array<ArrayBuffer>;
};

function getExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  return lastDot === -1 ? "" : filename.slice(lastDot).toLowerCase();
}

/**
 * Validates the uploaded receipt files (PDF, JPG/PNG or HEIC, which is stored as
 * JPG; max. 5 MB, content must match the extension). Empty file inputs are skipped. Returns either
 * the files ready to store or a German error message for the first bad file.
 */
export async function readReceipts(
  files: FormDataEntryValue[]
): Promise<{ receipts: ValidReceipt[] } | { error: string }> {
  const receipts: ValidReceipt[] = [];
  for (const entry of files) {
    if (!(entry instanceof File) || entry.size === 0) continue;

    if (entry.size > MAX_RECEIPT_SIZE)
      return { error: `Beleg zu gross (max. 5 MB): ${entry.name}` };

    const ext = getExtension(entry.name);
    if (!RECEIPT_MIME_TYPES[ext] && !isHeicExtension(ext))
      return { error: `Dateityp nicht erlaubt (nur PDF, JPG, PNG, HEIC): ${entry.name}` };

    const raw = new Uint8Array(await entry.arrayBuffer());
    const file = await prepareUpload(entry.name, ext, raw);
    if ("error" in file) return file;
    receipts.push({ name: file.name, fileType: file.ext, size: file.bytes.length, content: file.bytes });
  }
  return { receipts };
}
