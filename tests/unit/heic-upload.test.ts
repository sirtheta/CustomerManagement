import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { convertHeicToJpeg, HeicTooLargeError, isHeicContent } from "@/lib/heic";
import { prepareUpload } from "@/lib/upload-prepare";
import { readReceipts } from "@/lib/expense-receipts";

// 64x48, blue with a red top-left quarter; the second file carries a 90° clockwise rotation.
const fixture = (name: string) => new Uint8Array(readFileSync(join(__dirname, "../fixtures", name)));
const photo = fixture("photo.heic");
const rotated = fixture("photo-rotated.heic");

async function pixel(jpeg: Uint8Array, left: number, top: number) {
  const [r, , b] = await sharp(Buffer.from(jpeg)).extract({ left, top, width: 1, height: 1 }).raw().toBuffer();
  return r > b ? "red" : "blue";
}

describe("convertHeicToJpeg", () => {
  it("converts a HEIC photo to a JPEG with the same content", async () => {
    const jpeg = await convertHeicToJpeg(photo);
    const meta = await sharp(Buffer.from(jpeg)).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", 64, 48]);
    expect(await pixel(jpeg, 5, 5)).toBe("red");
    expect(await pixel(jpeg, 58, 5)).toBe("blue");
  });

  it("applies the rotation stored by the phone exactly once", async () => {
    const jpeg = await convertHeicToJpeg(rotated);
    const meta = await sharp(Buffer.from(jpeg)).metadata();
    expect([meta.width, meta.height, meta.orientation]).toEqual([48, 64, undefined]);
    expect(await pixel(jpeg, 42, 5)).toBe("red");
    expect(await pixel(jpeg, 5, 5)).toBe("blue");
  });

  it("rejects a damaged file and still converts the next one", async () => {
    const [bad, good] = await Promise.allSettled([convertHeicToJpeg(photo.slice(0, 200)), convertHeicToJpeg(photo)]);
    expect(bad.status).toBe("rejected");
    expect(good.status).toBe("fulfilled");
  });
});

describe("convertHeicToJpeg – special files", () => {
  it("takes the primary picture of a file with several", async () => {
    // red 64x48, blue 80x60 (primary), green 96x64
    const jpeg = await convertHeicToJpeg(fixture("photo-multiple.heic"));
    const meta = await sharp(Buffer.from(jpeg)).metadata();
    expect([meta.width, meta.height]).toEqual([80, 60]);
    expect(await pixel(jpeg, 40, 30)).toBe("blue");
  });

  it("keeps the colour profile, so Display P3 colours are not washed out", async () => {
    const jpeg = Buffer.from(await convertHeicToJpeg(fixture("photo-display-p3.heic")));
    expect((await sharp(jpeg).metadata()).icc).toBeDefined();
    // sharp converts to sRGB using the profile; ignoring it gives about (212, 61, 52)
    const [r, g, b] = await sharp(jpeg).extract({ left: 20, top: 20, width: 1, height: 1 }).raw().toBuffer();
    expect(r).toBeGreaterThan(222);
    expect(g).toBeLessThan(52);
    expect(b).toBeLessThan(48);
  });

  it("refuses photos above the pixel limit before decoding them", async () => {
    await expect(convertHeicToJpeg(fixture("photo-64mp.heic"))).rejects.toThrow(HeicTooLargeError);
  });
});

describe("isHeicContent", () => {
  it("recognises HEIC and refuses other files, including AVIF", () => {
    expect(isHeicContent(photo)).toBe(true);
    expect(isHeicContent(new TextEncoder().encode("<html></html>"))).toBe(false);
    expect(isHeicContent(new TextEncoder().encode("\0\0\0\x1cftypavif"))).toBe(false);
    expect(isHeicContent(new Uint8Array())).toBe(false);
  });
});

describe("prepareUpload", () => {
  it("stores a HEIC photo as .jpg", async () => {
    const result = await prepareUpload("IMG_1.HEIC", ".heic", photo);
    expect(result).toMatchObject({ name: "IMG_1.jpg", ext: ".jpg" });
  });

  it("refuses a HEIC photo that cannot be converted instead of storing it", async () => {
    const result = await prepareUpload("kaputt.heic", ".heic", photo.slice(0, 200));
    expect(result).toEqual({ error: expect.stringContaining("kaputt.heic") });
  });

  it("says so when a HEIC photo is too large", async () => {
    const result = await prepareUpload("gross.heic", ".heic", fixture("photo-64mp.heic"));
    expect(result).toEqual({ error: "HEIC-Foto zu gross (max. 50 Megapixel): gross.heic" });
  });

  it("refuses files whose content does not match the extension", async () => {
    const html = new TextEncoder().encode("<html></html>");
    for (const ext of [".heic", ".jpg"]) {
      expect(await prepareUpload(`x${ext}`, ext, html)).toEqual({ error: expect.stringContaining("Dateityp") });
    }
  });
});

describe("readReceipts", () => {
  it("accepts a HEIC receipt and returns it as JPG", async () => {
    const result = await readReceipts([new File([photo], "beleg.heic")]);
    expect(result).toEqual({ receipts: [expect.objectContaining({ name: "beleg.jpg", fileType: ".jpg" })] });
  });
});
