import type { SyncedLyricCue } from "../types";
import { normalizeSyncedLyrics } from "./syncedLyrics";

export interface SharedSyncPayload {
  muzmurId: string;
  versionId: string;
  cues: SyncedLyricCue[];
}

interface CompactSyncWire {
  v: 1;
  m: string;
  vid: string;
  c: Array<[number, number] | [number, number, number]>;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(encoded: string): string | null {
  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    const binary = atob(normalized + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeSyncPayload(payload: SharedSyncPayload): string | null {
  const normalized = normalizeSyncedLyrics(payload.cues);
  if (!normalized || !payload.muzmurId || !payload.versionId) return null;

  const wire: CompactSyncWire = {
    v: 1,
    m: payload.muzmurId,
    vid: payload.versionId,
    c: normalized.map((cue) =>
      cue.wordIndex !== undefined
        ? [cue.time, cue.lineIndex, cue.wordIndex]
        : [cue.time, cue.lineIndex]
    ),
  };

  return toBase64Url(JSON.stringify(wire));
}

export function decodeSyncPayload(encoded: string): SharedSyncPayload | null {
  if (!encoded || encoded.length > 64000) return null;
  const json = fromBase64Url(encoded.trim());
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as Partial<CompactSyncWire>;
    if (
      parsed.v !== 1 ||
      typeof parsed.m !== "string" ||
      typeof parsed.vid !== "string" ||
      !Array.isArray(parsed.c)
    ) {
      return null;
    }
    const rawCues: SyncedLyricCue[] = [];
    for (const item of parsed.c) {
      if (!Array.isArray(item) || item.length < 2) continue;
      const [time, lineIndex, wordIndex] = item;
      if (typeof time !== "number" || typeof lineIndex !== "number") continue;
      rawCues.push(
        typeof wordIndex === "number"
          ? { time, lineIndex, wordIndex }
          : { time, lineIndex }
      );
    }
    const cues = normalizeSyncedLyrics(rawCues);
    if (!cues) return null;
    return {
      muzmurId: parsed.m,
      versionId: parsed.vid,
      cues,
    };
  } catch {
    return null;
  }
}

export function buildSyncShareUrl(payload: SharedSyncPayload): string | null {
  const encoded = encodeSyncPayload(payload);
  if (!encoded) return null;
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?importSync=${encoded}`;
}
