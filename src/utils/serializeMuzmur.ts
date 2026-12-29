import type { DraftVersion, Muzmur, MuzmurVersion, SyncedLyricCue } from "../types";
import { defaultVersionLabel, getVersions } from "./muzmur";
import {
  formatSyncTimestamp,
  normalizeSyncedLyrics,
  parseSyncCueLine,
  SYNC_MARKER,
} from "./syncedLyrics";

const VERSE_MARKER = "አዝ፡-";
const TRANSLATION_MARKER = "--- ትርጉም ---";

function splitCleanLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t\u00A0]+/g, " ").trim())
    .filter((l) => l.length > 0);
}

export interface SerializeVersionOptions {
  mainTitle: string;
  isGrouped: boolean;
  groupId?: string;
  versionIndex: number;
}

/**
 * Serializes a DraftVersion into canonical UTF-8 `content/{id}.txt` format
 * that matches `scripts/publish.mjs` 1:1.
 */
export function serializeDraftVersionToTxt(
  v: DraftVersion,
  opts: SerializeVersionOptions
): string {
  const mainTitle = opts.mainTitle.trim();
  const versionTitle = v.title.trim() || mainTitle;
  const lines: string[] = [];

  lines.push(`title: ${versionTitle}`);

  if (v.lengthOverride === "short" || v.lengthOverride === "long") {
    lines.push(`length: ${v.lengthOverride}`);
  }

  if (opts.isGrouped && opts.groupId) {
    lines.push(`group: ${opts.groupId}`);
    if (mainTitle) {
      lines.push(`group-title: ${mainTitle}`);
    }
    const label = v.label.trim() || defaultVersionLabel(opts.versionIndex);
    lines.push(`version: ${label}`);
  }

  const melody = v.melody.trim();
  if (melody) {
    lines.push(`melody: ${melody}`);
  }

  lines.push("");

  const refrainLines = splitCleanLines(v.refrainText);
  if (refrainLines.length > 0) {
    lines.push(...refrainLines);
  }

  const verseBlocks = v.verses
    .map((block) => splitCleanLines(block))
    .filter((block) => block.length > 0);

  for (const block of verseBlocks) {
    if (lines.length > 0 && lines[lines.length - 1] !== "") {
      lines.push("");
    }
    lines.push(VERSE_MARKER);
    lines.push(...block);
  }

  const translationLines =
    v.translationText !== null ? splitCleanLines(v.translationText) : [];
  if (translationLines.length > 0) {
    if (lines.length > 0 && lines[lines.length - 1] !== "") {
      lines.push("");
    }
    lines.push(TRANSLATION_MARKER);
    lines.push(...translationLines);
  }

  const syncedCues = normalizeSyncedLyrics(v.syncedLyrics);
  if (syncedCues && syncedCues.length > 0) {
    if (lines.length > 0 && lines[lines.length - 1] !== "") {
      lines.push("");
    }
    lines.push(SYNC_MARKER);
    for (const cue of syncedCues) {
      const target =
        cue.wordIndex !== undefined
          ? `${cue.lineIndex}:${cue.wordIndex}`
          : `${cue.lineIndex}`;
      lines.push(`${formatSyncTimestamp(cue.time)} ${target}`);
    }
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

/**
 * Produces a normalized fingerprint of a parsed muzmur `.txt` file so we can
 * compare remote GitHub `.txt` content against the catalog version the admin
 * started editing, without false positives from whitespace or header ordering.
 */
export function normalizeTxtForConflictCheck(rawContent: string): string {
  const content = rawContent.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rawLines = content.split("\n");

  let idx = 0;
  while (idx < rawLines.length && rawLines[idx].trim() === "") idx++;
  if (idx >= rawLines.length) return "";

  const first = rawLines[idx].replace(/\s+/g, " ").trim();
  const title = first.replace(/^title\s*:/i, "").replace(/\s+/g, " ").trim();
  idx++;

  let melody = "";
  let group = "";
  let versionLabel = "";
  while (idx < rawLines.length) {
    const trimmed = rawLines[idx].replace(/\s+/g, " ").trim();
    if (trimmed === "") {
      idx++;
      continue;
    }
    if (/^(length|group[-_]?title)\s*:/i.test(trimmed)) {
      idx++;
      continue;
    }
    if (/^group\s*:/i.test(trimmed)) {
      group = trimmed.replace(/^group\s*:/i, "").trim();
      idx++;
      continue;
    }
    if (/^(version|tab)\s*:/i.test(trimmed)) {
      versionLabel = trimmed.replace(/^(version|tab)\s*:/i, "").trim();
      idx++;
      continue;
    }
    if (/^melody\s*:/i.test(trimmed)) {
      melody = trimmed.replace(/^melody\s*:/i, "").trim();
      idx++;
      continue;
    }
    break;
  }

  const refrain: string[] = [];
  const verses: string[][] = [];
  const translation: string[] = [];
  const syncedLyrics: SyncedLyricCue[] = [];
  let mode: "refrain" | "verse" | "translation" | "sync" = "refrain";
  let currentVerse: string[] | null = null;

  for (; idx < rawLines.length; idx++) {
    const line = rawLines[idx].replace(/\s+/g, " ").trim();
    if (!line) continue;
    if (line.toLowerCase() === SYNC_MARKER) {
      mode = "sync";
      continue;
    }
    if (mode === "sync") {
      const cue = parseSyncCueLine(line);
      if (cue) syncedLyrics.push(cue);
      continue;
    }
    if (line === TRANSLATION_MARKER) {
      mode = "translation";
      continue;
    }
    if (mode === "translation") {
      translation.push(line);
      continue;
    }
    if (line === VERSE_MARKER || line.startsWith(VERSE_MARKER)) {
      mode = "verse";
      currentVerse = [];
      verses.push(currentVerse);
      const rest = line.slice(VERSE_MARKER.length).replace(/\s+/g, " ").trim();
      if (rest) currentVerse.push(rest);
      continue;
    }
    if (mode === "refrain") refrain.push(line);
    else if (currentVerse) currentVerse.push(line);
  }

  return JSON.stringify({
    title,
    melody,
    group,
    versionLabel,
    refrain,
    verses: verses.filter((v) => v.length > 0),
    translation,
    syncedLyrics: normalizeSyncedLyrics(syncedLyrics) ?? [],
  });
}

export function fingerprintMuzmurVersion(
  m: Muzmur,
  v: MuzmurVersion,
  isGrouped: boolean
): string {
  return JSON.stringify({
    title: (v.title || m.title).replace(/\s+/g, " ").trim(),
    melody: (v.melody ?? "").replace(/\s+/g, " ").trim(),
    group: isGrouped ? m.id : "",
    versionLabel: isGrouped ? (v.label || "").replace(/\s+/g, " ").trim() : "",
    refrain: v.refrain.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean),
    verses: v.verses
      .map((stanza) => stanza.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean))
      .filter((stanza) => stanza.length > 0),
    translation: (v.translation ?? [])
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter(Boolean),
    syncedLyrics: normalizeSyncedLyrics(v.syncedLyrics) ?? [],
  });
}

export function buildMuzmurBaseSnapshot(m: Muzmur): Record<string, string> {
  const versions = getVersions(m);
  const isGrouped = versions.length > 1;
  const map: Record<string, string> = {};
  for (const v of versions) {
    map[v.id] = fingerprintMuzmurVersion(m, v, isGrouped);
  }
  return map;
}
