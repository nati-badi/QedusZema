/**
 * Admin-only on-device OCR for Amharic & Ge'ez (Ethiopic script) using Tesseract.js.
 *
 * IMPORTANT:
 * - This module MUST only be dynamically imported by admin UI flows so
 *   students never download or execute Tesseract.js or its language data.
 * - Uses Tesseract's `amh` (Amharic / Ethiopic script) traineddata, which covers
 *   the Ge'ez fidel character set shared by Amharic and Ge'ez.
 */

export interface CropRect {
  /** Normalized 0..1 coordinates relative to the rotated image */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OcrProgress {
  status: string;
  /** 0..100 */
  percent: number;
}

export interface OcrScanResult {
  text: string;
  confidence: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedWorker: any = null;
let workerInitPromise: Promise<void> | null = null;
let activeLogger: ((p: OcrProgress) => void) | null = null;

function mapStatusLabel(rawStatus: string): string {
  switch (rawStatus) {
    case "loading tesseract core":
      return "loading-core";
    case "initializing tesseract":
      return "initializing";
    case "loading language traineddata":
      return "loading-lang";
    case "initializing api":
      return "initializing";
    case "recognizing text":
      return "recognizing";
    default:
      return rawStatus || "recognizing";
  }
}

async function ensureWorker(onProgress?: (p: OcrProgress) => void) {
  activeLogger = onProgress ?? null;

  if (cachedWorker) {
    return cachedWorker;
  }

  if (!workerInitPromise) {
    workerInitPromise = (async () => {
      activeLogger?.({ status: "loading-core", percent: 5 });
      const Tesseract = await import("tesseract.js");
      const worker = await Tesseract.createWorker("amh", 1, {
        logger: (msg: { status?: string; progress?: number }) => {
          const pct = Math.max(
            0,
            Math.min(100, Math.round((msg.progress ?? 0) * 100))
          );
          activeLogger?.({
            status: mapStatusLabel(msg.status ?? ""),
            percent: pct,
          });
        },
      });
      // Preserve spaces and treat cropped block as a uniform block of text lines
      try {
        await worker.setParameters({
          preserve_interword_spaces: "1",
        });
      } catch {
        // Non-fatal if parameter is unsupported
      }
      cachedWorker = worker;
    })().catch((err) => {
      workerInitPromise = null;
      throw err;
    });
  }

  await workerInitPromise;
  return cachedWorker;
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode photo."));
    img.src = url;
  });
}

/**
 * Renders the rotated + cropped region onto an offscreen canvas with light
 * contrast enhancement to improve Ethiopic fidel recognition on phone photos.
 */
export async function renderProcessedPhotoCanvas(
  imageUrl: string,
  rotation: 0 | 90 | 180 | 270,
  crop: CropRect | null,
  enhanceContrast = true
): Promise<HTMLCanvasElement> {
  const img = await loadImageFromUrl(imageUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  // 1. Rotate full image onto intermediate canvas
  const rotatedW = rotation === 90 || rotation === 270 ? srcH : srcW;
  const rotatedH = rotation === 90 || rotation === 270 ? srcW : srcH;

  const rotCanvas = document.createElement("canvas");
  rotCanvas.width = rotatedW;
  rotCanvas.height = rotatedH;
  const rotCtx = rotCanvas.getContext("2d");
  if (!rotCtx) throw new Error("Canvas is not available on this browser.");

  rotCtx.save();
  rotCtx.translate(rotatedW / 2, rotatedH / 2);
  rotCtx.rotate((rotation * Math.PI) / 180);
  rotCtx.drawImage(img, -srcW / 2, -srcH / 2);
  rotCtx.restore();

  // 2. Apply normalized crop rect (defaults to full rotated image)
  const cx = crop ? Math.max(0, Math.min(1, crop.x)) : 0;
  const cy = crop ? Math.max(0, Math.min(1, crop.y)) : 0;
  const cw = crop ? Math.max(0.05, Math.min(1 - cx, crop.w)) : 1;
  const ch = crop ? Math.max(0.05, Math.min(1 - cy, crop.h)) : 1;

  const cropX = Math.round(cx * rotatedW);
  const cropY = Math.round(cy * rotatedH);
  const cropW = Math.max(1, Math.round(cw * rotatedW));
  const cropH = Math.max(1, Math.round(ch * rotatedH));

  // 3. Scale so text is crisp without blowing up mobile memory (cap at 2200px)
  const MAX_DIM = 2200;
  const MIN_DIM = 900;
  let scale = 1;
  const longest = Math.max(cropW, cropH);
  if (longest > MAX_DIM) {
    scale = MAX_DIM / longest;
  } else if (longest < MIN_DIM) {
    scale = Math.min(2, MIN_DIM / longest);
  }

  const outW = Math.max(1, Math.round(cropW * scale));
  const outH = Math.max(1, Math.round(cropH * scale));

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) throw new Error("Canvas is not available on this browser.");

  outCtx.fillStyle = "#ffffff";
  outCtx.fillRect(0, 0, outW, outH);
  outCtx.drawImage(rotCanvas, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

  // 4. Gentle grayscale + contrast stretch (helps phone shadows & yellow paper)
  if (enhanceContrast) {
    const imgData = outCtx.getImageData(0, 0, outW, outH);
    const data = imgData.data;

    let minLum = 255;
    let maxLum = 0;
    const step = Math.max(4, Math.floor(data.length / 4 / 8000) * 4);
    for (let i = 0; i < data.length; i += step) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }

    const range = Math.max(30, maxLum - minLum);
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      // Stretch contrast slightly while keeping anti-aliased edges smooth for LSTM
      const stretched = Math.max(
        0,
        Math.min(255, Math.round(((lum - minLum) / range) * 255))
      );
      data[i] = stretched;
      data[i + 1] = stretched;
      data[i + 2] = stretched;
    }
    outCtx.putImageData(imgData, 0, 0);
  }

  return outCanvas;
}

/**
 * Runs Tesseract.js (`amh`) on a photo with the given rotation and optional crop.
 */
export async function scanPhotoWithOcr(params: {
  imageUrl: string;
  rotation: 0 | 90 | 180 | 270;
  crop: CropRect | null;
  onProgress?: (p: OcrProgress) => void;
}): Promise<OcrScanResult> {
  const { imageUrl, rotation, crop, onProgress } = params;

  onProgress?.({ status: "preparing", percent: 5 });
  const canvas = await renderProcessedPhotoCanvas(imageUrl, rotation, crop, true);

  const worker = await ensureWorker(onProgress);
  activeLogger = onProgress ?? null;

  try {
    const result = await worker.recognize(canvas);
    const rawText: string = result?.data?.text ?? "";
    const confidence: number =
      typeof result?.data?.confidence === "number"
        ? Math.round(result.data.confidence)
        : 0;

    // Clean up trailing whitespace on each line while preserving line breaks
    const cleaned = rawText
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    onProgress?.({ status: "done", percent: 100 });
    return { text: cleaned, confidence };
  } finally {
    activeLogger = null;
  }
}

export async function terminateOcrWorker(): Promise<void> {
  if (cachedWorker) {
    try {
      await cachedWorker.terminate();
    } catch {
      // Ignore
    }
    cachedWorker = null;
    workerInitPromise = null;
  }
}
