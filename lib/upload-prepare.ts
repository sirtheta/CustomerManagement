import { matchesMagicBytes } from "@/lib/file-validation";
import { compressUpload } from "@/lib/file-compression";
import { convertHeicToJpeg, HeicTooLargeError, isHeicContent, isHeicExtension, MAX_HEIC_PIXELS } from "@/lib/heic";
import logger from "@/lib/logger";

export type PreparedUpload = { name: string; ext: string; bytes: Uint8Array<ArrayBuffer> };

/**
 * Turns an uploaded file into what is stored: checks the content against the
 * extension, compresses it, and converts HEIC/HEIF photos to JPG (most
 * browsers cannot show them). Unlike compression, a failed conversion is an
 * error: the original would be stored as a file nobody can open.
 */
export async function prepareUpload(
  name: string,
  ext: string,
  raw: Uint8Array
): Promise<PreparedUpload | { error: string }> {
  const mismatch = { error: `Dateiinhalt entspricht nicht dem Dateityp ${ext}: ${name}` };
  if (isHeicExtension(ext)) {
    if (!isHeicContent(raw)) return mismatch;
    try {
      const bytes = (await convertHeicToJpeg(raw)) as Uint8Array<ArrayBuffer>;
      return { name: `${name.slice(0, -ext.length)}.jpg`, ext: ".jpg", bytes };
    } catch (err) {
      if (err instanceof HeicTooLargeError)
        return { error: `HEIC-Foto zu gross (max. ${MAX_HEIC_PIXELS / 1_000_000} Megapixel): ${name}` };
      logger.warn({ err }, "HEIC conversion failed, upload refused");
      return { error: `HEIC-Foto konnte nicht umgewandelt werden. Bitte als JPG hochladen: ${name}` };
    }
  }
  if (!matchesMagicBytes(ext, raw)) return mismatch;
  return { name, ext, bytes: (await compressUpload(ext, raw)) as Uint8Array<ArrayBuffer> };
}
