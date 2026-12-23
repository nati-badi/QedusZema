import type { Muzmur, MuzmurVersion } from "../types";
import { getVersions } from "./muzmur";

/**
 * Normalizes Ethiopic / Amharic text for search according to the BRD:
 * - Treats same-sounding letters as equal across all 7 vowel orders:
 *   ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ
 * - Ignores repeat marks such as /2/, /3/, /4/
 */
export function normalizeAmharicForSearch(input: string): string {
  // Remove repeat marks like /2/, /4/, etc.
  const withoutRepeats = input.replace(/\/\s*\d+\s*\//g, " ");

  let out = "";
  for (let i = 0; i < withoutRepeats.length; i++) {
    const code = withoutRepeats.charCodeAt(i);

    // ሐ..ሖ (0x1210..0x1216) -> ሀ..ሆ (0x1200..0x1206)
    if (code >= 0x1210 && code <= 0x1216) {
      out += String.fromCharCode(0x1200 + (code - 0x1210));
      continue;
    }
    // ኀ..ኆ (0x1280..0x1286) -> ሀ..ሆ (0x1200..0x1206)
    if (code >= 0x1280 && code <= 0x1286) {
      out += String.fromCharCode(0x1200 + (code - 0x1280));
      continue;
    }
    // ሗ (0x1217) -> ኋ (0x1288)
    if (code === 0x1217) {
      out += String.fromCharCode(0x1288);
      continue;
    }
    // ሠ..ሦ (0x1220..0x1226) -> ሰ..ሶ (0x1230..0x1236)
    if (code >= 0x1220 && code <= 0x1226) {
      out += String.fromCharCode(0x1230 + (code - 0x1220));
      continue;
    }
    // ሧ (0x1227) -> ሷ (0x1237)
    if (code === 0x1227) {
      out += String.fromCharCode(0x1237);
      continue;
    }
    // ዐ..ዖ (0x12D0..0x12D6) -> አ..ኦ (0x12A0..0x12A6)
    if (code >= 0x12d0 && code <= 0x12d6) {
      out += String.fromCharCode(0x12a0 + (code - 0x12d0));
      continue;
    }
    // ፀ..ፆ (0x1340..0x1346) -> ጸ..ጾ (0x1338..0x133E)
    if (code >= 0x1340 && code <= 0x1346) {
      out += String.fromCharCode(0x1338 + (code - 0x1340));
      continue;
    }

    out += withoutRepeats[i];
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
