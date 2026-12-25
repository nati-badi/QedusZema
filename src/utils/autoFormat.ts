import type {
  AudioInfo,
  DraftVersion,
  Muzmur,
  MuzmurDraft,
  MuzmurVersion,
} from "../types";
import { defaultVersionLabel, getVersions } from "./muzmur";
import { buildMuzmurBaseSnapshot } from "./serializeMuzmur";

export interface AutoFormatSummary {
  trimmedSpacesOrLines: number;
  repeatMarksTidied: number;
  azDetected: number;
  translationDetected: boolean;
}

export interface AutoFormatResult {
  formatted: DraftVersion;
  changed: boolean;
  summary: AutoFormatSummary;
}

// Matches አዝ followed by marker punctuation (፡-, :-, :, ፡, -, ., ።) or end-of-line / whitespace.
// Does NOT match words like አዝማች, አዝኖ, አዝማሪ.
const AZ_LINE_REGEX = /^አዝ(?:\s*(?:፡-|:-|፡|:|-|\.|።)\s*(.*)|\s+(.*)|)$/;

const TRANSLATION_LINE_REGEX =
  /^(?:-{2,}\s*ትርጉም\s*-{2,}|ትርጉም\s*(?:፡-|:-|፡|:)?|-{2,}\s*translation\s*-{2,}|translation\s*:)$/i;

function collapseLineSpaces(line: string): string {
  return line.replace(/[ \t\u00A0]+/g, " ").trim();
}

/**
 * Tidies repeat marks in a single line into canonical `/N/` form:
 * - `/ 2 /`, `/2 /`, `/ 2/`, `//2//` -> `/2/`
 * - End-of-line `(2)`, `[2]`, `x2`, `×2`, `2x`, `2×` -> `/2/`
 * - Ensures a single space before `/N/` when preceded by text.
 */
export function tidyRepeatMarks(line: string): { text: string; count: number } {
  let count = 0;
  let result = line;

  // 1. Slash-wrapped repeat marks with extra spaces or double slashes: // 2 // or / 2 /
  result = result.replace(/\/{1,2}\s*(\d+)\s*\/{1,2}/g, (match, num) => {
    const canonical = `/${num}/`;
    if (match !== canonical) count++;
    return canonical;
  });

  // 2. End-of-line parenthesized or bracketed repeat counts: (2), ( 3 ), [2]
  result = result.replace(/(?:\s*[\(\[]\s*(\d+)\s*[\)\]]\s*)$/, (_match, num) => {
    count++;
    return ` /${num}/`;
  });

  // 3. End-of-line x2 / ×2 / 2x / 2×
  result = result.replace(/(?:\s+(?:[x×]\s*(\d+)|(\d+)\s*[x×]))$/i, (_match, n1, n2) => {
    count++;
    return ` /${n1 || n2}/`;
  });

  // 4. Ensure single space before /N/ if immediately attached to preceding word/char
  result = result.replace(/(\S)(\/\d+\/)/g, (_match, prev, mark) => {
    count++;
    return `${prev} ${mark}`;
  });

  // 5. Collapse any extra spaces introduced
  result = collapseLineSpaces(result);

  return { text: result, count };
}

function matchAzMarker(line: string): { matched: true; rest: string } | { matched: false } {
  const m = line.match(AZ_LINE_REGEX);
  if (!m) return { matched: false };
  const rest = collapseLineSpaces(m[1] ?? m[2] ?? "");
  return { matched: true, rest };
}

function isTranslationMarker(line: string): boolean {
  return TRANSLATION_LINE_REGEX.test(line);
}

function cleanLinesBlock(
  rawText: string,
  counters: { trimmedSpacesOrLines: number; repeatMarksTidied: number }
): string[] {
  const rawLines = rawText.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];

  for (const raw of rawLines) {
    const collapsed = collapseLineSpaces(raw);
    if (collapsed === "") {
      if (raw !== "" || rawLines.length > 1) {
        counters.trimmedSpacesOrLines++;
      }
      continue;
    }
    if (collapsed !== raw) {
      counters.trimmedSpacesOrLines++;
    }
    const { text: tidied, count } = tidyRepeatMarks(collapsed);
    if (count > 0) {
      counters.repeatMarksTidied += count;
    }
    out.push(tidied);
  }

  return out;
}

/**
 * Light auto-format for a single DraftVersion:
 * - Trims extra spaces and empty lines
 * - Tidies repeat marks like /2/
 * - Detects አዝ markers in refrain or verses and splits them into clean verses
 * - Detects optional translation divider if pasted inline
 */
export function lightAutoFormatVersion(version: DraftVersion): AutoFormatResult {
  const summary: AutoFormatSummary = {
    trimmedSpacesOrLines: 0,
    repeatMarksTidied: 0,
    azDetected: 0,
    translationDetected: false,
  };

  // 1. Clean & scan refrain for አዝ or translation markers
  const refrainRawLines = cleanLinesBlock(version.refrainText, summary);
  const nextRefrain: string[] = [];
  const extractedVersesFromRefrain: string[][] = [];
  const extractedTranslation: string[] = [];

  let refrainMode: "refrain" | "verse" | "translation" = "refrain";
  let currentExtractedVerse: string[] | null = null;

  for (const line of refrainRawLines) {
    if (isTranslationMarker(line)) {
      refrainMode = "translation";
      summary.translationDetected = true;
      continue;
    }
    if (refrainMode === "translation") {
      extractedTranslation.push(line);
      continue;
    }
    const az = matchAzMarker(line);
    if (az.matched) {
      refrainMode = "verse";
      summary.azDetected++;
      currentExtractedVerse = [];
      extractedVersesFromRefrain.push(currentExtractedVerse);
      if (az.rest) {
        currentExtractedVerse.push(az.rest);
      }
      continue;
    }
    if (refrainMode === "refrain") {
      nextRefrain.push(line);
    } else if (currentExtractedVerse) {
      currentExtractedVerse.push(line);
    }
  }

  // 2. Clean & scan existing verses for አዝ or translation markers
  const nextVerses: string[][] = extractedVersesFromRefrain.filter((v) => v.length > 0);

  for (const verseText of version.verses) {
    const lines = cleanLinesBlock(verseText, summary);
    if (lines.length === 0) continue;

    let verseMode: "verse" | "translation" = "verse";
    let bucket: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (isTranslationMarker(line)) {
        verseMode = "translation";
        summary.translationDetected = true;
        continue;
      }
      if (verseMode === "translation") {
        extractedTranslation.push(line);
        continue;
      }
      const az = matchAzMarker(line);
      if (az.matched) {
        summary.azDetected++;
        if (bucket.length > 0) {
          nextVerses.push(bucket);
          bucket = [];
        }
        if (az.rest) {
          bucket.push(az.rest);
        }
        continue;
      }
      bucket.push(line);
    }

    if (bucket.length > 0) {
      nextVerses.push(bucket);
    }
  }

  // 3. Clean existing translation + append any extracted translation
  const cleanedTranslation: string[] = [];
  if (version.translationText !== null) {
    const tLines = cleanLinesBlock(version.translationText, summary);
    for (const line of tLines) {
      if (isTranslationMarker(line)) continue;
      cleanedTranslation.push(line);
    }
  }
  for (const line of extractedTranslation) {
    cleanedTranslation.push(line);
  }

  const nextTranslationText =
    cleanedTranslation.length > 0
      ? cleanedTranslation.join("\n")
      : version.translationText !== null
        ? ""
        : null;

  const formatted: DraftVersion = {
    ...version,
    label: collapseLineSpaces(version.label),
    title: collapseLineSpaces(version.title),
    melody: collapseLineSpaces(version.melody),
    refrainText: nextRefrain.join("\n"),
    verses: nextVerses.map((v) => v.join("\n")),
    translationText: nextTranslationText,
  };

  const changed =
    formatted.label !== version.label ||
    formatted.title !== version.title ||
    formatted.melody !== version.melody ||
    formatted.refrainText !== version.refrainText ||
    formatted.translationText !== version.translationText ||
    formatted.verses.length !== version.verses.length ||
    formatted.verses.some((v, idx) => v !== version.verses[idx]);

  return { formatted, changed, summary };
}

export function generateDraftId(): string {
  return `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateDraftVersionId(): string {
  return `ver_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyDraftVersion(index: number): DraftVersion {
  return {
    id: generateDraftVersionId(),
    label: defaultVersionLabel(index),
    title: "",
    refrainText: "",
    verses: [],
    translationText: null,
    melody: "",
    lengthOverride: "auto",
    audio: null,
    syncedLyrics: null,
  };
}

export function createBlankDraft(): MuzmurDraft {
  const now = Date.now();
  return {
    id: generateDraftId(),
    kind: "new",
    title: "",
    versions: [createEmptyDraftVersion(0)],
    createdAt: now,
    updatedAt: now,
  };
}

export function muzmurVersionToDraftVersion(
  v: MuzmurVersion,
  index: number,
  parentTitle: string
): DraftVersion {
  return {
    id: v.id,
    label: v.label || defaultVersionLabel(index),
    title: v.title && v.title !== parentTitle ? v.title : "",
    refrainText: v.refrain.join("\n"),
    verses: v.verses.map((stanza) => stanza.join("\n")),
    translationText: v.translation && v.translation.length > 0 ? v.translation.join("\n") : null,
    melody: v.melody ?? "",
    lengthOverride: "auto",
    audio: v.audio
      ? {
          source: "existing",
          name: v.audio.url.split("/").pop() || `${v.id}.m4a`,
          mimeType: "audio/mp4",
          size: v.audio.size,
          existingAudio: v.audio,
        }
      : null,
    syncedLyrics: v.syncedLyrics ?? null,
  };
}

export function muzmurToDraft(muzmur: Muzmur): MuzmurDraft {
  const now = Date.now();
  const rawVersions = getVersions(muzmur);
  const versions = rawVersions.map((v, i) =>
    muzmurVersionToDraftVersion(v, i, muzmur.title)
  );
  return {
    id: generateDraftId(),
    kind: "edit",
    sourceMuzmurId: muzmur.id,
    originalVersionIds: rawVersions.map((v) => v.id),
    baseSnapshot: buildMuzmurBaseSnapshot(muzmur),
    title: muzmur.title,
    versions: versions.length > 0 ? versions : [createEmptyDraftVersion(0)],
    createdAt: now,
    updatedAt: now,
  };
}

function splitNonEmptyLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t\u00A0]+/g, " ").trim())
    .filter((l) => l.length > 0);
}

export function computeDraftVersionStats(v: DraftVersion): {
  lineCount: number;
  length: "short" | "long";
} {
  const refrainLines = splitNonEmptyLines(v.refrainText);
  const verseLineCount = v.verses.reduce(
    (sum, verseText) => sum + splitNonEmptyLines(verseText).length,
    0
  );
  const lineCount = refrainLines.length + verseLineCount;
  const length =
    v.lengthOverride === "auto"
      ? lineCount <= 4
        ? "short"
        : "long"
      : v.lengthOverride;
  return { lineCount, length };
}

export function draftVersionToMuzmurVersion(
  v: DraftVersion,
  index: number,
  parentTitle: string,
  localAudioUrl?: string | null
): MuzmurVersion {
  const refrain = splitNonEmptyLines(v.refrainText);
  const verses = v.verses
    .map((stanza) => splitNonEmptyLines(stanza))
    .filter((lines) => lines.length > 0);
  const translationLines =
    v.translationText !== null ? splitNonEmptyLines(v.translationText) : [];
  const { lineCount, length } = computeDraftVersionStats(v);

  let audio: AudioInfo | null = null;
  if (v.audio) {
    if (v.audio.source === "existing" && v.audio.existingAudio) {
      audio = v.audio.existingAudio;
    } else if (v.audio.source === "local" && localAudioUrl) {
      audio = {
        url: localAudioUrl,
        size: v.audio.size,
        hash: `local-${v.id}`,
      };
    }
  }

  return {
    id: v.id,
    label: v.label.trim() || defaultVersionLabel(index),
    title: v.title.trim() || parentTitle.trim(),
    length,
    lineCount,
    refrain,
    verses,
    translation: translationLines.length > 0 ? translationLines : null,
    melody: v.melody.trim() || null,
    audio,
    syncedLyrics: v.syncedLyrics && v.syncedLyrics.length > 0 ? v.syncedLyrics : null,
  };
}

export function draftToMuzmur(
  draft: MuzmurDraft,
  localAudioUrls: Record<string, string> = {}
): Muzmur {
  const mainTitle = draft.title.trim();
  const versions = draft.versions.map((v, i) =>
    draftVersionToMuzmurVersion(v, i, mainTitle, localAudioUrls[v.id])
  );
  const first = versions[0];
  return {
    id: draft.sourceMuzmurId || draft.id,
    title: mainTitle,
    length: first?.length ?? "short",
    lineCount: first?.lineCount ?? 0,
    refrain: first?.refrain ?? [],
    verses: first?.verses ?? [],
    translation: first?.translation ?? null,
    melody: first?.melody ?? null,
    audio: first?.audio ?? null,
    syncedLyrics: first?.syncedLyrics ?? null,
    versions,
  };
}

export function muzmurToDeleteDraft(muzmur: Muzmur): MuzmurDraft {
  const now = Date.now();
  const versions = getVersions(muzmur);
  return {
    id: generateDraftId(),
    kind: "delete",
    sourceMuzmurId: muzmur.id,
    originalVersionIds: versions.map((v) => v.id),
    baseSnapshot: buildMuzmurBaseSnapshot(muzmur),
    title: muzmur.title,
    versions: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function isDraftMeaningful(draft: MuzmurDraft): boolean {
  if (draft.kind === "edit" || draft.kind === "delete") return true;
  if (draft.title.trim().length > 0) return true;
  if (draft.versions.length > 1) return true;
  return draft.versions.some(
    (v) =>
      v.refrainText.trim().length > 0 ||
      v.verses.some((stanza) => stanza.trim().length > 0) ||
      (v.translationText !== null && v.translationText.trim().length > 0) ||
      v.melody.trim().length > 0 ||
      v.audio !== null
  );
}
