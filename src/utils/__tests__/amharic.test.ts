import { describe, expect, it } from "vitest";
import {
  ethiopicToLatin,
  findHighlightRanges,
  isLatinQuery,
  normalizeAmharicForSearch,
  normalizeLatinPhonetic,
  toFuzzyLatinPhonetic,
} from "../amharic";

describe("normalizeAmharicForSearch", () => {
  it("unifies Amharic homophones across vowel orders", () => {
    expect(normalizeAmharicForSearch("ሐለየ")).toBe(normalizeAmharicForSearch("ሀለየ"));
    expect(normalizeAmharicForSearch("ኀይል")).toBe(normalizeAmharicForSearch("ሀይል"));
    expect(normalizeAmharicForSearch("ሠላም")).toBe(normalizeAmharicForSearch("ሰላም"));
    expect(normalizeAmharicForSearch("ዓለም")).toBe(normalizeAmharicForSearch("አለም"));
    expect(normalizeAmharicForSearch("ፀሎት")).toBe(normalizeAmharicForSearch("ጸሎት"));
  });

  it("strips repeat marks and Ethiopic punctuation", () => {
    expect(normalizeAmharicForSearch("ቅዱስ /2/ እግዚአብሔር።")).toBe("ቅዱስ እግዚአብሄር");
  });
});

describe("Latin phonetic search", () => {
  it("detects Latin-only queries vs Ethiopic queries", () => {
    expect(isLatinQuery("kidane")).toBe(true);
    expect(isLatinQuery("ኪዳነ")).toBe(false);
    expect(isLatinQuery("123")).toBe(false);
  });

  it("matches common Amharic Latin spellings via exact and fuzzy phonetic forms", () => {
    const kidus = toFuzzyLatinPhonetic(ethiopicToLatin("ቅዱስ ሚካኤል"));
    expect(kidus).toContain(toFuzzyLatinPhonetic(normalizeLatinPhonetic("kidus")));
    expect(kidus).toContain(toFuzzyLatinPhonetic(normalizeLatinPhonetic("qedus")));

    const medhanealem = toFuzzyLatinPhonetic(ethiopicToLatin("መድኃኔዓለም"));
    expect(medhanealem).toBe(toFuzzyLatinPhonetic(normalizeLatinPhonetic("medhanealem")));
    expect(medhanealem).toBe(toFuzzyLatinPhonetic(normalizeLatinPhonetic("medhanialem")));

    const misgana = toFuzzyLatinPhonetic(ethiopicToLatin("ምስጋና"));
    expect(misgana).toBe(toFuzzyLatinPhonetic(normalizeLatinPhonetic("misgana")));
  });
});

describe("findHighlightRanges", () => {
  it("highlights homophone matches in Ethiopic text", () => {
    const text = "ኪዳነ ምሕረት";
    const ranges = findHighlightRanges(text, "ምህረት");
    expect(ranges).toEqual([{ start: 4, end: 8 }]);
    expect(text.slice(ranges[0].start, ranges[0].end)).toBe("ምሕረት");
  });

  it("highlights Ethiopic spans for Latin phonetic queries", () => {
    const text = "ኪዳነ ምሕረት";
    const ranges = findHighlightRanges(text, "kidane");
    expect(ranges.length).toBe(1);
    expect(text.slice(ranges[0].start, ranges[0].end)).toBe("ኪዳነ");
  });
});
