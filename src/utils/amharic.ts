import type { Muzmur, MuzmurVersion } from "../types";
import { getVersions } from "./muzmur";

/**
 * Normalizes Ethiopic / Amharic text for search:
 * - Treats same-sounding letters as equal across all 7 vowel orders:
 *   ሀ/ሐ/ኀ (and ሀ/ሃ), ሰ/ሠ, አ/ዐ (and አ/ኣ), ጸ/ፀ
 * - Normalizes labiovelar variants (e.g. ጐ/ጎ, ኰ/ኮ, ቈ/ቆ, ኈ/ሆ, ጕ/ጉ, ኵ/ኩ, ቍ/ቁ, ኍ/ሁ, etc.)
 * - Ignores repeat marks such as /2/, /3/, /4/ and Ethiopic punctuation
 */
export function normalizeAmharicForSearch(input: string): string {
  // Remove repeat marks like /2/, /4/, etc. and Ethiopic punctuation
  const cleaned = input
    .replace(/\/\s*\d+\s*\//g, " ")
    .replace(/[።፣፤፥፦፧፨()[\]{}"'«».,:;!?-]/g, " ");

  let out = "";
  for (let i = 0; i < cleaned.length; i++) {
    let code = cleaned.charCodeAt(i);

    // ሐ..ሖ (0x1210..0x1216) -> ሀ..ሆ (0x1200..0x1206)
    if (code >= 0x1210 && code <= 0x1216) {
      code = 0x1200 + (code - 0x1210);
    }
    // ኀ..ኆ (0x1280..0x1286) -> ሀ..ሆ (0x1200..0x1206)
    else if (code >= 0x1280 && code <= 0x1286) {
      code = 0x1200 + (code - 0x1280);
    }
    // ሗ (0x1217) -> ኋ (0x128B)
    else if (code === 0x1217) {
      code = 0x128b;
    }
    // ሠ..ሦ (0x1220..0x1226) -> ሰ..ሶ (0x1230..0x1236)
    else if (code >= 0x1220 && code <= 0x1226) {
      code = 0x1230 + (code - 0x1220);
    }
    // ሧ (0x1227) -> ሷ (0x1237)
    else if (code === 0x1227) {
      code = 0x1237;
    }
    // ዐ..ዖ (0x12D0..0x12D6) -> አ..ኦ (0x12A0..0x12A6)
    else if (code >= 0x12d0 && code <= 0x12d6) {
      code = 0x12a0 + (code - 0x12d0);
    }
    // ፀ..ፆ (0x1340..0x1346) -> ጸ..ጾ (0x1338..0x133E)
    else if (code >= 0x1340 && code <= 0x1346) {
      code = 0x1338 + (code - 0x1340);
    }
    // Labiovelar ቈ/ቊ/ቌ/ቍ -> ቆ/ቂ/ቄ/ቁ
    else if (code === 0x1248) code = 0x1246;
    else if (code === 0x124a) code = 0x1242;
    else if (code === 0x124c) code = 0x1244;
    else if (code === 0x124d) code = 0x1241;
    // Labiovelar ኈ/ኊ/ኌ/ኍ -> ሆ/ሂ/ሄ/ሁ
    else if (code === 0x1288) code = 0x1206;
    else if (code === 0x128a) code = 0x1202;
    else if (code === 0x128c) code = 0x1204;
    else if (code === 0x128d) code = 0x1201;
    // Labiovelar ኰ/ኲ/ኴ/ኵ -> ኮ/ኪ/ኬ/ኩ
    else if (code === 0x12b0) code = 0x12ae;
    else if (code === 0x12b2) code = 0x12aa;
    else if (code === 0x12b4) code = 0x12ac;
    else if (code === 0x12b5) code = 0x12a9;
    // Labiovelar ጐ/ጒ/ጔ/ጕ -> ጎ/ጊ/ጌ/ጉ
    else if (code === 0x1310) code = 0x130e;
    else if (code === 0x1312) code = 0x130a;
    else if (code === 0x1314) code = 0x130c;
    else if (code === 0x1315) code = 0x1309;

    // ሃ (0x1203) -> ሀ (0x1200) and ኣ (0x12A3) -> አ (0x12A0)
    if (code === 0x1203) code = 0x1200;
    else if (code === 0x12a3) code = 0x12a0;

    out += String.fromCharCode(code);
  }

  return out.toLowerCase().replace(/\s+/g, " ").trim();
}

const amharicCollator = new Intl.Collator("am", { sensitivity: "base" });

export function sortMuzmursAmharic(muzmurs: Muzmur[]): Muzmur[] {
  return [...muzmurs].sort((a, b) => amharicCollator.compare(a.title, b.title));
}

export function buildVersionSearchableText(
  muzmurTitle: string,
  version: MuzmurVersion
): string {
  const parts: string[] = [
    muzmurTitle,
    version.title,
    version.label,
    ...(version.melody ? [version.melody] : []),
    ...version.refrain,
    ...version.verses.flat(),
    ...(version.translation ?? []),
  ];
  return normalizeAmharicForSearch(parts.join(" "));
}

export function buildSearchableText(muzmur: Muzmur): string {
  return getVersions(muzmur)
    .map((v) => buildVersionSearchableText(muzmur.title, v))
    .join(" ");
}

/**
 * Base consonant sounds for normalized Ethiopic families (U+1200..U+1357).
 * Input is assumed to be normalized via normalizeAmharicForSearch first,
 * so homophones (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ) are already unified.
 */
const ETHIOPIC_CONSONANTS: Record<number, string> = {
  0x1200: "h", // ሀ
  0x1208: "l", // ለ
  0x1218: "m", // መ
  0x1228: "r", // ረ
  0x1230: "s", // ሰ
  0x1238: "sh", // ሸ
  0x1240: "k", // ቀ (unified with k for phonetic matching)
  0x1260: "b", // በ
  0x1268: "v", // ቨ
  0x1270: "t", // ተ
  0x1278: "ch", // ቸ
  0x1290: "n", // ነ
  0x1298: "gn", // ኘ
  0x12a0: "", // አ (vowel carrier)
  0x12a8: "k", // ከ
  0x12b8: "h", // ኸ
  0x12c8: "w", // ወ
  0x12d8: "z", // ዘ
  0x12e0: "zh", // ዠ
  0x12e8: "y", // የ
  0x12f0: "d", // ደ
  0x1300: "j", // ጀ
  0x1308: "g", // ገ
  0x1320: "t", // ጠ
  0x1328: "ch", // ጨ
  0x1330: "p", // ጰ
  0x1338: "ts", // ጸ
  0x1348: "f", // ፈ
  0x1350: "p", // ፐ
};

const ETHIOPIC_VOWELS = ["e", "u", "i", "a", "e", "", "o", "wa"] as const;

function transliterateNormalizedEthiopicChar(code: number): string | null {
  if (code < 0x1200 || code > 0x1357) return null;
  const order = (code - 0x1200) % 8;
  const base = code - order;
  const consonant = ETHIOPIC_CONSONANTS[base];
  if (consonant === undefined) return null;
  // ሀ (0x1200) and አ (0x12A0) 1st order sound like "ha" / "a"
  if (order === 0 && (base === 0x1200 || base === 0x12a0)) {
    return `${consonant}a`;
  }
  return `${consonant}${ETHIOPIC_VOWELS[order] ?? ""}`;
}

/**
 * Normalizes a Latin string into a canonical phonetic form so common Amharic
 * transliteration spellings (q/k, ph/f, ny/gn, double letters) match.
 */
export function normalizeLatinPhonetic(input: string): string {
  const s = input
    .toLowerCase()
    .replace(/\/\s*\d+\s*\//g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/ph/g, "f")
    .replace(/ny/g, "gn")
    .replace(/q/g, "k")
    .replace(/c(?!h)/g, "k")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/ie/g, "e")
    .replace(/([a-z])\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return s;
}

/**
 * Strips e/i schwa vowels so 6th-order Amharic letters (e.g. ቅዱስ -> "kdus")
 * match Latin queries with inserted e/i vowels ("kidus", "qedus").
 */
export function toFuzzyLatinPhonetic(normalizedLatin: string): string {
  return normalizedLatin.replace(/[ei]/g, "").replace(/([a-z])\1+/g, "$1");
}

/**
 * Converts Ethiopic (and mixed) text into canonical Latin phonetic form.
 */
export function ethiopicToLatin(input: string): string {
  const norm = normalizeAmharicForSearch(input);
  let out = "";
  for (let i = 0; i < norm.length; i++) {
    const code = norm.charCodeAt(i);
    const mapped = transliterateNormalizedEthiopicChar(code);
    if (mapped !== null) {
      out += mapped;
    } else {
      out += norm[i];
    }
  }
  return normalizeLatinPhonetic(out);
}

/**
 * Returns true if the query contains Latin letters (and no Ethiopic script).
 */
export function isLatinQuery(query: string): boolean {
  return /[a-zA-Z]/.test(query) && !/[\u1200-\u137F]/.test(query);
}

export interface HighlightRange {
  start: number;
  end: number;
}

/**
 * Finds character ranges in `originalText` that match `rawQuery`
 * (supports both Ethiopic homophone-normalized search and Latin phonetic search).
 */
export function findHighlightRanges(
  originalText: string,
  rawQuery: string
): HighlightRange[] {
  const trimmed = rawQuery.trim();
  if (!trimmed || !originalText) return [];

  const latinMode = isLatinQuery(trimmed);

  // Build normalized string while tracking each output char's source index in originalText
  let normStr = "";
  const charToOrigIdx: number[] = [];

  if (latinMode) {
    const queryExact = normalizeLatinPhonetic(trimmed);
    const queryFuzzy = toFuzzyLatinPhonetic(queryExact);
    if (!queryExact) return [];

    // Build exact Latin with index map
    for (let i = 0; i < originalText.length; i++) {
      const ch = originalText[i];
      const normCh = normalizeAmharicForSearch(ch);
      if (!normCh) {
        if (normStr.length > 0 && normStr[normStr.length - 1] !== " ") {
          normStr += " ";
          charToOrigIdx.push(i);
        }
        continue;
      }
      for (let j = 0; j < normCh.length; j++) {
        const code = normCh.charCodeAt(j);
        const mapped = transliterateNormalizedEthiopicChar(code);
        const piece = mapped !== null ? mapped : normalizeLatinPhonetic(normCh[j]);
        for (let k = 0; k < piece.length; k++) {
          const c = piece[k];
          if (normStr.length > 0 && normStr[normStr.length - 1] === c && /[a-z]/.test(c)) {
            continue;
          }
          normStr += c;
          charToOrigIdx.push(i);
        }
      }
    }

    const ranges = collectRanges(normStr, charToOrigIdx, queryExact);
    if (ranges.length > 0 || queryExact.length < 3 || !queryFuzzy) {
      return ranges;
    }

    // Fallback to fuzzy Latin (e/i stripped)
    let fuzzyStr = "";
    const fuzzyMap: number[] = [];
    for (let i = 0; i < normStr.length; i++) {
      const c = normStr[i];
      if (c === "e" || c === "i") continue;
      if (fuzzyStr.length > 0 && fuzzyStr[fuzzyStr.length - 1] === c && /[a-z]/.test(c)) {
        continue;
      }
      fuzzyStr += c;
      fuzzyMap.push(charToOrigIdx[i]);
    }
    return collectRanges(fuzzyStr, fuzzyMap, queryFuzzy);
  }

  // Ethiopic / general mode
  const normQuery = normalizeAmharicForSearch(trimmed);
  if (!normQuery) return [];

  for (let i = 0; i < originalText.length; i++) {
    const normCh = normalizeAmharicForSearch(originalText[i]);
    if (!normCh) {
      if (normStr.length > 0 && normStr[normStr.length - 1] !== " ") {
        normStr += " ";
        charToOrigIdx.push(i);
      }
      continue;
    }
    for (let j = 0; j < normCh.length; j++) {
      normStr += normCh[j];
      charToOrigIdx.push(i);
    }
  }

  return collectRanges(normStr, charToOrigIdx, normQuery);
}

function collectRanges(
  haystack: string,
  indexMap: number[],
  needle: string
): HighlightRange[] {
  if (!needle) return [];
  const ranges: HighlightRange[] = [];
  let pos = 0;
  while (pos <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, pos);
    if (idx === -1) break;
    const origStart = indexMap[idx];
    const origEnd = indexMap[idx + needle.length - 1] + 1;
    if (ranges.length > 0 && origStart <= ranges[ranges.length - 1].end) {
      ranges[ranges.length - 1].end = Math.max(ranges[ranges.length - 1].end, origEnd);
    } else {
      ranges.push({ start: origStart, end: origEnd });
    }
    pos = idx + needle.length;
  }
  return ranges;
}
