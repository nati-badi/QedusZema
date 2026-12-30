import { describe, expect, it } from "vitest";
import { createEmptyDraftVersion } from "../autoFormat";
import {
  normalizeTxtForConflictCheck,
  serializeDraftVersionToTxt,
} from "../serializeMuzmur";

describe("serializeDraftVersionToTxt", () => {
  it("serializes title, melody, refrain, verses, translation, and synced cues", () => {
    const v = createEmptyDraftVersion(0);
    v.title = "ቅዱስ ሚካኤል";
    v.melody = "በዜማ 1";
    v.refrainText = "ቅዱስ ሚካኤል /2/";
    v.verses = ["መልአከ ሰላም"];
    v.translationText = "Saint Michael";
    v.syncedLyrics = [
      { time: 1.5, lineIndex: 0 },
      { time: 4.25, lineIndex: 1, wordIndex: 0 },
    ];

    const txt = serializeDraftVersionToTxt(v, {
      mainTitle: "ቅዱስ ሚካኤል",
      isGrouped: false,
      versionIndex: 0,
    });

    expect(txt).toContain("title: ቅዱስ ሚካኤል");
    expect(txt).toContain("melody: በዜማ 1");
    expect(txt).toContain("አዝ፡-");
    expect(txt).toContain("--- ትርጉም ---");
    expect(txt).toContain("--- sync ---");
    expect(txt).toContain("[00:01.50] 0");
    expect(txt).toContain("[00:04.25] 1:0");
  });

  it("normalizes line endings and whitespace for conflict checks", () => {
    const a = "title: ሀ\r\n\r\nመስመር   አንድ  \r\n";
    const b = "title: ሀ\n\nመስመር አንድ\n";
    expect(normalizeTxtForConflictCheck(a)).toBe(normalizeTxtForConflictCheck(b));
  });
});
