import { describe, expect, it } from "vitest";
import {
  computeDraftVersionStats,
  createEmptyDraftVersion,
  lightAutoFormatVersion,
  tidyRepeatMarks,
} from "../autoFormat";

describe("tidyRepeatMarks", () => {
  it("normalizes spaced slashes, parens, and xN into /N/", () => {
    expect(tidyRepeatMarks("ሃሌ ሉያ / 2 /").text).toBe("ሃሌ ሉያ /2/");
    expect(tidyRepeatMarks("ሃሌ ሉያ (2)").text).toBe("ሃሌ ሉያ /2/");
    expect(tidyRepeatMarks("ሃሌ ሉያ x3").text).toBe("ሃሌ ሉያ /3/");
    expect(tidyRepeatMarks("ሃሌ ሉያ/2/").text).toBe("ሃሌ ሉያ /2/");
  });
});

describe("lightAutoFormatVersion", () => {
  it("splits inline አዝ፡- verses and --- ትርጉም --- translation out of refrain", () => {
    const v = createEmptyDraftVersion(0);
    v.refrainText = [
      "መስመር አንድ (2)",
      "አዝ፡-",
      "ቁጥር አንድ መስመር",
      "--- ትርጉም ---",
      "የአማርኛ ትርጉም",
    ].join("\n");

    const { formatted, summary } = lightAutoFormatVersion(v);
    expect(formatted.refrainText).toBe("መስመር አንድ /2/");
    expect(formatted.verses).toEqual(["ቁጥር አንድ መስመር"]);
    expect(formatted.translationText).toBe("የአማርኛ ትርጉም");
    expect(summary.repeatMarksTidied).toBeGreaterThanOrEqual(1);
    expect(summary.azDetected).toBeGreaterThanOrEqual(1);
    expect(summary.translationDetected).toBe(true);
  });
});

describe("computeDraftVersionStats", () => {
  it("classifies <= 4 lines as short and >= 5 lines as long, respecting override", () => {
    const v = createEmptyDraftVersion(0);
    v.refrainText = "መስመር 1\nመስመር 2";
    v.verses = ["መስመር 3\nመስመር 4"];
    expect(computeDraftVersionStats(v)).toEqual({ lineCount: 4, length: "short" });

    v.verses = ["መስመር 3\nመስመር 4\nመስመር 5"];
    expect(computeDraftVersionStats(v)).toEqual({ lineCount: 5, length: "long" });

    v.lengthOverride = "short";
    expect(computeDraftVersionStats(v)).toEqual({ lineCount: 5, length: "short" });
  });
});
