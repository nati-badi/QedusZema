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
