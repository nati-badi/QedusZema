import { describe, expect, it } from "vitest";
import {
  findActiveCueIndex,
  formatSyncTimestamp,
  normalizeSyncedLyrics,
  parseSyncCueLine,
} from "../syncedLyrics";

describe("syncedLyrics utilities", () => {
  it("formats and parses LRC sync timestamps", () => {
    expect(formatSyncTimestamp(0)).toBe("[00:00.00]");
    expect(formatSyncTimestamp(65.432)).toBe("[01:05.43]");
    expect(parseSyncCueLine("[01:05.43] 2")).toEqual({ time: 65.43, lineIndex: 2 });
    expect(parseSyncCueLine("[00:12.50] 1:3")).toEqual({
      time: 12.5,
      lineIndex: 1,
      wordIndex: 3,
    });
    expect(parseSyncCueLine("invalid line")).toBeNull();
  });

  it("normalizes, sorts, and finds the active cue index", () => {
    const cues = normalizeSyncedLyrics([
      { time: 10, lineIndex: 2 },
      { time: -1, lineIndex: 0 }, // invalid
      { time: 2.5, lineIndex: 0 },
      { time: 6.0, lineIndex: 1 },
    ]);
    expect(cues).toEqual([
      { time: 2.5, lineIndex: 0 },
      { time: 6.0, lineIndex: 1 },
      { time: 10, lineIndex: 2 },
    ]);

    expect(findActiveCueIndex(cues!, 1.0)).toBe(-1);
    expect(findActiveCueIndex(cues!, 2.5)).toBe(0);
    expect(findActiveCueIndex(cues!, 7.2)).toBe(1);
    expect(findActiveCueIndex(cues!, 15.0)).toBe(2);
  });
});
