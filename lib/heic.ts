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

// Plain JavaScript as a string, so neither the bundler nor the Docker image needs a separate
// worker file. require() resolves from the working directory, where node_modules lives.
const WORKER_SOURCE = `
const { parentPort, workerData } = require("node:worker_threads");
const { all } = require("heic-decode");
(async () => {
  const images = await all({ buffer: workerData.bytes });
  const { width, height } = images[0];
  if (width * height > workerData.maxPixels) throw new Error("HEIC image too large: " + width + "x" + height);
  const { data } = await images[0].decode();
  parentPort.postMessage({ width, height, data }, [data.buffer]);
})().catch((err) => { setImmediate(() => { throw err; }); });
`;

type RawImage = { width: number; height: number; data: Uint8ClampedArray };

/**
 * Decodes in a worker thread: the decoder is synchronous and would block every other request,
 * and ending the thread is the only way to give its memory back.
 */
function decodeInWorker(bytes: Uint8Array): Promise<RawImage> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, {
      eval: true,
      workerData: { bytes, maxPixels: MAX_HEIC_PIXELS },
    });
    const timer = setTimeout(() => finish(() => reject(new Error("HEIC decoding timed out"))), DECODE_TIMEOUT_MS);
    function finish(settle: () => void) {
      clearTimeout(timer);
      void worker.terminate();
      settle();
    }
    worker.once("message", (image: RawImage) => finish(() => resolve(image)));
    worker.once("error", (err) => finish(() => reject(err)));
    worker.once("exit", (code) => finish(() => reject(new Error(`HEIC worker exited with code ${code}`))));
  });
}

async function convert(bytes: Uint8Array): Promise<Uint8Array> {
  const { width, height, data } = await decodeInWorker(bytes);
  // libheif has already applied the rotation stored in the file.
  const out = await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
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
  return new Uint8Array(out);
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Converts a HEIC/HEIF photo to a JPEG, downscaled like every other uploaded image.
 * One photo at a time, because a large one needs several hundred MB of memory.
 * Throws if the file cannot be decoded.
 */
export function convertHeicToJpeg(bytes: Uint8Array): Promise<Uint8Array> {
  const result = queue.then(() => convert(bytes));
  queue = result.catch(() => undefined);
  return result;
}
