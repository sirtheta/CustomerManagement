import { Worker } from "node:worker_threads";
import sharp from "sharp";
import { MAX_IMAGE_DIMENSION, JPEG_QUALITY } from "@/lib/image-limits";

/** Largest accepted photo (50 MP phone cameras). Decoding needs roughly 14 bytes of RAM per pixel. */
export const MAX_HEIC_PIXELS = 50_000_000;
const DECODE_TIMEOUT_MS = 60_000;

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "mif1", "msf1"]);

export function isHeicExtension(ext: string): boolean {
  return ext === ".heic" || ext === ".heif";
}

/** HEIC files start with an ISO media "ftyp" box; the brand follows at offset 8. */
export function isHeicContent(bytes: Uint8Array): boolean {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  return ascii(4, 8) === "ftyp" && HEIC_BRANDS.has(ascii(8, 12));
}

export class HeicTooLargeError extends Error {}

// Plain JavaScript as a string, so neither the bundler nor the Docker image needs a separate
// worker file. require() resolves from the working directory, where node_modules lives.
// A file can hold several pictures (bursts, edited photos); the primary one is the photo.
const WORKER_SOURCE = `
const { parentPort, workerData } = require("node:worker_threads");
const libheif = require("libheif-js/wasm-bundle");
(async () => {
  await libheif.ready;
  const images = new libheif.HeifDecoder().decode(workerData.bytes);
  if (!images.length) throw new Error("No image found in HEIC file");
  const image = images.find((i) => i.is_primary()) ?? images[0];
  const width = image.get_width();
  const height = image.get_height();
  if (width * height > workerData.maxPixels) {
    parentPort.postMessage({ tooLarge: true, width, height });
    return;
  }
  const target = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  image.display(target, (result) => {
    if (!result) throw new Error("HEIC image could not be decoded");
    parentPort.postMessage({ width, height, data: result.data }, [result.data.buffer]);
  });
})().catch((err) => { setImmediate(() => { throw err; }); });
`;

type RawImage = { width: number; height: number; data: Uint8ClampedArray };
type WorkerResult = RawImage | { tooLarge: true; width: number; height: number };

/**
 * Decodes in a worker thread: the decoder is synchronous and would block every other request,
 * and ending the thread is the only way to give its memory back.
 */
function decodeInWorker(bytes: Uint8Array): Promise<RawImage> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, {
      eval: true,
      workerData: { bytes, maxPixels: MAX_HEIC_PIXELS },
      // libheif prints parse errors itself; keep them out of the app log.
      stdout: true,
      stderr: true,
    });
    const timer = setTimeout(() => finish(() => reject(new Error("HEIC decoding timed out"))), DECODE_TIMEOUT_MS);
    function finish(settle: () => void) {
      clearTimeout(timer);
      void worker.terminate();
      settle();
    }
    worker.once("message", (result: WorkerResult) =>
      finish(() =>
        "tooLarge" in result
          ? reject(new HeicTooLargeError(`HEIC image too large: ${result.width}x${result.height}`))
          : resolve(result)
      )
    );
    worker.once("error", (err) => finish(() => reject(err)));
    worker.once("exit", (code) => finish(() => reject(new Error(`HEIC worker exited with code ${code}`))));
  });
}

/** sharp cannot decode HEIC pixels, but it reads the colour profile from the header. */
async function readRgbProfile(bytes: Uint8Array): Promise<Buffer | null> {
  try {
    const { icc } = await sharp(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)).metadata();
    return icc && icc.toString("latin1", 16, 20) === "RGB " ? icc : null;
  } catch {
    return null;
  }
}

const ICC_HEADER = Buffer.from("ICC_PROFILE\0\x01\x01", "latin1"); // chunk 1 of 1
/** A JPEG segment holds at most 65535 bytes including its two length bytes. */
const MAX_ICC_BYTES = 65_535 - 2 - ICC_HEADER.length;

/**
 * Embeds the colour profile of the photo, so wide-gamut pictures (iPhone: Display P3) keep
 * their colours. The decoder returns bare pixels, and sharp cannot attach a profile to those.
 */
function embedProfile(jpeg: Buffer, icc: Buffer | null): Buffer {
  if (!icc || icc.length > MAX_ICC_BYTES) return jpeg;
  const marker = Buffer.from([0xff, 0xe2, 0, 0]);
  marker.writeUInt16BE(2 + ICC_HEADER.length + icc.length, 2);
  // After the start marker and, if present, the JFIF segment, which has to come first.
  const at = jpeg[2] === 0xff && jpeg[3] === 0xe0 ? 4 + jpeg.readUInt16BE(4) : 2;
  return Buffer.concat([jpeg.subarray(0, at), marker, ICC_HEADER, icc, jpeg.subarray(at)]);
}

async function convert(bytes: Uint8Array): Promise<Uint8Array> {
  const icc = await readRgbProfile(bytes);
  const { width, height, data } = await decodeInWorker(bytes);
  // libheif has already applied the rotation stored in the file.
  const jpeg = await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
    raw: { width, height, channels: 4 },
  })
    .resize({
      width: MAX_IMAGE_DIMENSION,
      height: MAX_IMAGE_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();
  return new Uint8Array(embedProfile(jpeg, icc));
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Converts a HEIC/HEIF photo to a JPEG, downscaled like every other uploaded image.
 * One photo at a time, because a large one needs several hundred MB of memory.
 * Throws if the file cannot be decoded, HeicTooLargeError above MAX_HEIC_PIXELS.
 */
export function convertHeicToJpeg(bytes: Uint8Array): Promise<Uint8Array> {
  const result = queue.then(() => convert(bytes));
  queue = result.catch(() => undefined);
  return result;
}
