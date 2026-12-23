import type { LocalVersionMove, Muzmur, MuzmurVersion } from "../types";
import { defaultVersionLabel, getVersions } from "./muzmur";

/**
 * Applies local "move muzmur into another as a version" operations on top of the catalog.
 * Preserves every moved version's original `id` so existing favorites and playlists
 * pointing to that muzmur/version continue to resolve seamlessly.
 */
export function applyLocalVersionMoves(
  catalogMuzmurs: Muzmur[],
  moves: LocalVersionMove[]
): Muzmur[] {
  if (moves.length === 0) return catalogMuzmurs;

  // Work on shallow copies
  const byId = new Map<string, Muzmur>();
  for (const m of catalogMuzmurs) {
    byId.set(m.id, { ...m, versions: [...getVersions(m)] });
  }

  for (const move of moves) {
    if (move.sourceMuzmurId === move.targetMuzmurId) continue;
    const source = byId.get(move.sourceMuzmurId);
    const target = byId.get(move.targetMuzmurId);
    if (!source || !target) continue;

    const targetVersions = [...getVersions(target)];
    const sourceVersions = getVersions(source);
    const existingIds = new Set(targetVersions.map((v) => v.id));

    const movedVersions: MuzmurVersion[] = [];
    for (let i = 0; i < sourceVersions.length; i++) {
      const sv = sourceVersions[i];
      if (existingIds.has(sv.id)) continue;

      const label =
        sourceVersions.length === 1
          ? move.versionLabel.trim() ||
            defaultVersionLabel(targetVersions.length + movedVersions.length)
          : move.versionLabel.trim()
            ? `${move.versionLabel.trim()} (${sv.label})`
            : defaultVersionLabel(targetVersions.length + movedVersions.length);

      movedVersions.push({
        ...sv,
        label,
      });
      existingIds.add(sv.id);
    }

    if (movedVersions.length === 0) continue;

    const combinedVersions = [...targetVersions, ...movedVersions];
    const first = combinedVersions[0];

    byId.set(target.id, {
      ...target,
      length: first.length,
      lineCount: first.lineCount,
      refrain: first.refrain,
      verses: first.verses,
      translation: first.translation,
      melody: first.melody ?? null,
      audio: first.audio,
      versions: combinedVersions,
    });

    // Remove the moved source as a separate top-level entry
    byId.delete(source.id);
  }

  return Array.from(byId.values());
}
