import { describe, expect, it } from "vitest";
import type { Playlist } from "../../types";
import { getSuggestedFeastPlaylist, toEthiopianDate } from "../ethiopianCalendar";

const makePl = (id: string, name: string): Playlist => ({
  id,
  name,
  muzmurIds: ["1"],
  createdAt: 0,
  updatedAt: 0,
  builtIn: true,
});

describe("toEthiopianDate", () => {
  it("converts known Ethiopian feast dates accurately", () => {
    // Sep 11, 2025 = Meskerem 1, 2018 (Enkutatash)
    const enkutatash = toEthiopianDate(new Date(2025, 8, 11));
    expect(enkutatash.year).toBe(2018);
    expect(enkutatash.month).toBe(1);
    expect(enkutatash.day).toBe(1);
    expect(enkutatash.monthNameEn).toBe("Meskerem");

    // Sep 27, 2025 = Meskerem 17, 2018 (Meskel)
    const meskel = toEthiopianDate(new Date(2025, 8, 27));
    expect(meskel.month).toBe(1);
    expect(meskel.day).toBe(17);

    // Jan 19, 2026 = Tir 11, 2018 (Timket)
    const timket = toEthiopianDate(new Date(2026, 0, 19));
    expect(timket.month).toBe(5);
    expect(timket.day).toBe(11);
  });
});

describe("getSuggestedFeastPlaylist", () => {
  const playlists: Playlist[] = [
    makePl("pl_builtin_sec_02", "Meskel"),
    makePl("pl_builtin_sec_06", "St. Michael"),
    makePl("pl_builtin_sec_21", "Praise"),
  ];

  it("picks annual feast playlist on Meskel", () => {
    const res = getSuggestedFeastPlaylist(playlists, new Date(2025, 8, 27));
    expect(res?.playlist.id).toBe("pl_builtin_sec_02");
  });

  it("picks monthly saint playlist on the 12th (St. Michael)", () => {
    // Meskerem 12, 2018 = Sep 22, 2025
    const res = getSuggestedFeastPlaylist(playlists, new Date(2025, 8, 22));
    expect(res?.playlist.id).toBe("pl_builtin_sec_06");
  });
});
