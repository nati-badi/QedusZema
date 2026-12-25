import type { LengthFilter, Muzmur, MuzmurVersion, PlayerTrack } from "../types";

export function defaultVersionLabel(index: number): string {
  return `ቁ ${index + 1}`;
}

export function getVersions(muzmur: Muzmur): MuzmurVersion[] {
  if (muzmur.versions && muzmur.versions.length > 0) {
    return muzmur.versions;
  }
  return [
    {
      id: muzmur.id,
      label: defaultVersionLabel(0),
      title: muzmur.title,
      length: muzmur.length,
      lineCount: muzmur.lineCount,
      refrain: muzmur.refrain,
      verses: muzmur.verses,
      translation: muzmur.translation,
      melody: muzmur.melody ?? null,
      audio: muzmur.audio,
      syncedLyrics: muzmur.syncedLyrics ?? null,
    },
  ];
}

export function normalizeMuzmur(raw: Muzmur): Muzmur {
  if (raw.versions && raw.versions.length > 0) {
    const versions: MuzmurVersion[] = raw.versions.map((v, i) => ({
      ...v,
      label: v.label?.trim() || defaultVersionLabel(i),
      melody: v.melody ?? null,
      syncedLyrics: v.syncedLyrics ?? null,
    }));
    const first = versions[0];
    return {
      ...raw,
      title: raw.title || first.title,
      length: raw.length ?? first.length,
      lineCount: raw.lineCount ?? first.lineCount,
      refrain: raw.refrain ?? first.refrain,
      verses: raw.verses ?? first.verses,
      translation: raw.translation ?? first.translation,
      melody: raw.melody ?? first.melody ?? null,
      audio: raw.audio ?? first.audio,
      syncedLyrics: raw.syncedLyrics ?? first.syncedLyrics ?? null,
      versions,
    };
  }

  return {
    ...raw,
    melody: raw.melody ?? null,
    syncedLyrics: raw.syncedLyrics ?? null,
    versions: getVersions(raw),
  };
}

export function normalizeCatalogMuzmurs(muzmurs: Muzmur[]): Muzmur[] {
  return muzmurs.map(normalizeMuzmur);
}

export function muzmurMatchesLength(muzmur: Muzmur, filter: LengthFilter): boolean {
  if (filter === "all") return true;
  return getVersions(muzmur).some((v) => v.length === filter);
}

export function getMuzmurLengths(muzmur: Muzmur): ("short" | "long")[] {
  const versions = getVersions(muzmur);
  const hasShort = versions.some((v) => v.length === "short");
  const hasLong = versions.some((v) => v.length === "long");
  const out: ("short" | "long")[] = [];
  if (hasShort) out.push("short");
  if (hasLong) out.push("long");
  return out.length > 0 ? out : [muzmur.length];
}

export function toPlayerTrack(
  muzmur: Muzmur,
  version: MuzmurVersion
): PlayerTrack | null {
  if (!version.audio) return null;
  const versions = getVersions(muzmur);
  return {
    muzmurId: muzmur.id,
    versionId: version.id,
    title: version.title || muzmur.title,
    versionLabel: versions.length > 1 ? version.label : null,
    audio: version.audio,
  };
}

export function getAllPlayableTracks(muzmurs: Muzmur[]): PlayerTrack[] {
  const tracks: PlayerTrack[] = [];
  for (const m of muzmurs) {
    for (const v of getVersions(m)) {
      const track = toPlayerTrack(m, v);
      if (track) tracks.push(track);
    }
  }
  return tracks;
}

export function findVersionById(
  muzmurs: Muzmur[],
  id: string
): { muzmur: Muzmur; version: MuzmurVersion } | null {
  for (const m of muzmurs) {
    const versions = getVersions(m);
    const exact = versions.find((v) => v.id === id);
    if (exact) return { muzmur: m, version: exact };
  }
  // Fallback: if an ID matches a muzmur/group ID, return its first version
  const byMuzmurId = muzmurs.find((m) => m.id === id);
  if (byMuzmurId) {
    const versions = getVersions(byMuzmurId);
    if (versions[0]) return { muzmur: byMuzmurId, version: versions[0] };
  }
  return null;
}
