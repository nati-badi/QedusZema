import type { SyncedLyricCue } from "../types";

export const SYNC_MARKER = "--- sync ---";

const SYNC_LINE_REGEX = /^\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]\s*(-?\d+)(?::(\d+))?(?:\s*\|.*)?$/;

/**
 * Splits a lyric line into displayable words (preserving repeat marks like /2/ as tokens).
 */
export function splitLyricWords(line: string): string[] {
  return line.trim().split(/\s+/).filter(Boolean);
}

/**
 * Formats seconds into canonical LRC timestamp `[mm:ss.xx]`.
 */
export function formatSyncTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  const wholeSecs = Math.floor(secs);
  const hundredths = Math.round((secs - wholeSecs) * 100);
  if (hundredths === 100) {
    const carrySecs = wholeSecs + 1;
    const carryMins = mins + Math.floor(carrySecs / 60);
    return `[${String(carryMins).padStart(2, "0")}:${String(carrySecs % 60).padStart(2, "0")}.00]`;
  }
  return `[${String(mins).padStart(2, "0")}:${String(wholeSecs).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}]`;
}

/**
 * Formats seconds into compact display time `m:ss.x` for pills in the recorder.
 */
export function formatShortCueTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  const whole = Math.floor(secs);
  const tenths = Math.floor((secs - whole) * 10);
  return `${mins}:${String(whole).padStart(2, "0")}.${tenths}`;
}

/**
 * Parses a single `[mm:ss.xx] <lineIndex>` line from a `--- sync ---` section.
 */
export function parseSyncCueLine(line: string): SyncedLyricCue | null {
  const match = line.trim().match(SYNC_LINE_REGEX);
  if (!match) return null;
  const mins = Number.parseInt(match[1], 10);
  const secs = Number.parseInt(match[2], 10);
  const fracRaw = match[3] ?? "0";
  const frac = Number.parseInt(fracRaw.padEnd(3, "0").slice(0, 3), 10) / 1000;
  const lineIndex = Number.parseInt(match[4], 10);
  const wordIndex =
    match[5] !== undefined ? Number.parseInt(match[5], 10) : undefined;
  if (!Number.isFinite(mins) || !Number.isFinite(secs) || !Number.isFinite(lineIndex)) {
    return null;
  }
  const time = Math.round((mins * 60 + secs + frac) * 100) / 100;
  return wordIndex !== undefined && Number.isFinite(wordIndex) && wordIndex >= 0
    ? { time, lineIndex, wordIndex }
    : { time, lineIndex };
}

/**
 * Normalizes and sorts synced lyric cues chronologically.
 */
export function normalizeSyncedLyrics(
  cues: SyncedLyricCue[] | null | undefined
): SyncedLyricCue[] | null {
  if (!Array.isArray(cues) || cues.length === 0) return null;
  const cleaned: SyncedLyricCue[] = [];
  for (const c of cues) {
    if (
      !c ||
      typeof c.time !== "number" ||
      !Number.isFinite(c.time) ||
      c.time < 0 ||
      typeof c.lineIndex !== "number" ||
      !Number.isInteger(c.lineIndex) ||
      c.lineIndex < -1
    ) {
      continue;
    }
    const base: SyncedLyricCue = {
      time: Math.round(c.time * 100) / 100,
      lineIndex: c.lineIndex,
    };
    if (
      typeof c.wordIndex === "number" &&
      Number.isInteger(c.wordIndex) &&
      c.wordIndex >= 0
    ) {
      base.wordIndex = c.wordIndex;
    }
    cleaned.push(base);
  }
  if (cleaned.length === 0) return null;
  cleaned.sort((a, b) => a.time - b.time);
  return cleaned;
}

/**
 * Returns the index into `cues` of the currently active cue at `currentTime`,
 * or -1 if playback is before the first cue.
 */
export function findActiveCueIndex(
  cues: SyncedLyricCue[],
  currentTime: number,
  lookaheadSeconds = 0.08
): number {
  if (cues.length === 0) return -1;
  const target = currentTime + lookaheadSeconds;
  if (target < cues[0].time) return -1;

  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (cues[mid].time <= target) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return hi;
}

export interface FlattenedLyricLine {
  lineIndex: number;
  section: "refrain" | "verse";
  verseIndex: number; // -1 for refrain, 0..N for verse
  lineInSection: number;
  text: string;
}

/**
 * Flattens refrain + verses into a 0-based linear array of lyric lines.
 */
export function flattenLyricLines(
  refrain: string[],
  verses: string[][]
): FlattenedLyricLine[] {
  const out: FlattenedLyricLine[] = [];
  let idx = 0;
  for (let i = 0; i < refrain.length; i++) {
    out.push({
      lineIndex: idx++,
      section: "refrain",
      verseIndex: -1,
      lineInSection: i,
      text: refrain[i],
    });
  }
  for (let v = 0; v < verses.length; v++) {
    for (let l = 0; l < verses[v].length; l++) {
      out.push({
        lineIndex: idx++,
        section: "verse",
        verseIndex: v,
        lineInSection: l,
        text: verses[v][l],
      });
    }
  }
  return out;
}
