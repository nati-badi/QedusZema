import { describe, expect, it } from "vitest";
import { decodeSyncPayload, encodeSyncPayload } from "../syncShare";

describe("syncShare", () => {
  it("round-trips synced lyric cues with and without wordIndex", () => {
    const encoded = encodeSyncPayload({
      muzmurId: "001",
      versionId: "001-v1",
      cues: [
        { time: 1.25, lineIndex: 0 },
        { time: 4.5, lineIndex: 1, wordIndex: 2 },
        { time: 8.0, lineIndex: -1 },
      ],
    });
    expect(encoded).toBeTruthy();
    const decoded = decodeSyncPayload(encoded!);
    expect(decoded).toEqual({
      muzmurId: "001",
      versionId: "001-v1",
      cues: [
        { time: 1.25, lineIndex: 0 },
        { time: 4.5, lineIndex: 1, wordIndex: 2 },
        { time: 8.0, lineIndex: -1 },
      ],
    });
  });

  it("returns null for invalid or empty payloads", () => {
    expect(encodeSyncPayload({ muzmurId: "001", versionId: "001-v1", cues: [] })).toBeNull();
    expect(decodeSyncPayload("")).toBeNull();
    expect(decodeSyncPayload("not-valid-base64!!!")).toBeNull();
  });
});
