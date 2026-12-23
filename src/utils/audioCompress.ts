/**
 * Admin-only on-device audio compression using ffmpeg.wasm (single-threaded core,
 * no SharedArrayBuffer / COOP / COEP required — works on GitHub Pages, Android, and iPhone).
 *
 * IMPORTANT:
 * - This module MUST only be dynamically imported by admin publish flows so
 *   students never download or execute ffmpeg.wasm.
 * - Compresses audio to M4A (AAC, mono, 48 kbps).
 * - NEVER falls back to uploading the original file.
 */

const CORE_CDN_BASES = [
  "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm",
  "https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm",
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedFfmpeg: any = null;
let loadPromise: Promise<void> | null = null;

function sanitizeExt(fileName: string, mimeType: string): string {
  const match = /\.([a-z0-9]{2,5})$/i.exec(fileName.trim());
  if (match) return match[1].toLowerCase();
  if (mimeType.includes("webm")) return "webm";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "mp3";
  if (mimeType.includes("flac")) return "flac";
  if (mimeType.includes("aac")) return "aac";
  return "m4a";
}

async function ensureFfmpegLoaded(
  onProgress?: (percent: number) => void
): Promise<typeof cachedFfmpeg> {
  if (cachedFfmpeg && cachedFfmpeg.loaded) {
    return cachedFfmpeg;
  }

  if (!loadPromise) {
    loadPromise = (async () => {
      onProgress?.(5);
      const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
        import("@ffmpeg/ffmpeg"),
        import("@ffmpeg/util"),
      ]);

      const ffmpeg = new FFmpeg();
      let lastErr: unknown = null;

      for (const base of CORE_CDN_BASES) {
        try {
          onProgress?.(25);
          const coreURL = await toBlobURL(
            `${base}/ffmpeg-core.js`,
            "text/javascript"
          );
          onProgress?.(60);
          const wasmURL = await toBlobURL(
            `${base}/ffmpeg-core.wasm`,
            "application/wasm"
          );
          onProgress?.(85);
          await ffmpeg.load({ coreURL, wasmURL });
          cachedFfmpeg = ffmpeg;
          onProgress?.(100);
          return;
        } catch (err) {
          lastErr = err;
        }
      }

      throw new Error(
        `Could not load the on-phone audio encoder (ffmpeg.wasm). Check your internet connection and try again. (${
          lastErr instanceof Error ? lastErr.message : String(lastErr)
        })`
      );
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
  }

  await loadPromise;
  return cachedFfmpeg;
}

export interface CompressedAudioResult {
  bytes: Uint8Array;
  size: number;
  sha256Short: string;
}

async function sha256ShortHex(bytes: Uint8Array): Promise<string> {
  const buf = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const digest = await crypto.subtle.digest("SHA-256", buf);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return hex.slice(0, 12);
}

/**
 * Compresses an audio Blob on the phone to M4A (AAC, mono, 48 kbps).
 * Throws if compression fails — never returns the original audio.
 */
export async function compressAudioToM4A(
  blob: Blob,
  fileName: string,
  onStageProgress?: (stage: "loading-ffmpeg" | "compressing", percent: number) => void
): Promise<CompressedAudioResult> {
  const ffmpeg = await ensureFfmpegLoaded((pct) =>
    onStageProgress?.("loading-ffmpeg", pct)
  );

  const ext = sanitizeExt(fileName, blob.type);
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inputFile = `in_${stamp}.${ext}`;
  const outputFile = `out_${stamp}.m4a`;

  const handleProgress = ({ progress }: { progress: number }) => {
    const pct = Math.max(0, Math.min(99, Math.round(progress * 100)));
    onStageProgress?.("compressing", pct);
  };

  ffmpeg.on("progress", handleProgress);

  try {
    onStageProgress?.("compressing", 0);
    const inputBytes = new Uint8Array(await blob.arrayBuffer());
    await ffmpeg.writeFile(inputFile, inputBytes);

    const exitCode: number = await ffmpeg.exec([
      "-i",
      inputFile,
      "-vn",
      "-ac",
      "1",
      "-c:a",
      "aac",
      "-b:a",
      "48k",
      "-movflags",
      "+faststart",
      outputFile,
    ]);

    if (exitCode !== 0) {
      throw new Error(
        `Audio compression failed (exit code ${exitCode}). The original file was NOT uploaded.`
      );
    }

    const outData = await ffmpeg.readFile(outputFile);
    if (!(outData instanceof Uint8Array) || outData.byteLength === 0) {
      throw new Error(
        "Audio compression produced an empty file. The original file was NOT uploaded."
      );
    }

    const copy = new Uint8Array(outData);
    const hash = await sha256ShortHex(copy);
    onStageProgress?.("compressing", 100);

    return {
      bytes: copy,
      size: copy.byteLength,
      sha256Short: hash,
    };
  } finally {
    ffmpeg.off("progress", handleProgress);
    try {
      await ffmpeg.deleteFile(inputFile);
    } catch {
      // Ignore cleanup errors
    }
    try {
      await ffmpeg.deleteFile(outputFile);
    } catch {
      // Ignore cleanup errors
    }
  }
}
