import { useCallback, useEffect, useState } from "preact/hooks";
import type { LocalVersionMove, Muzmur, MuzmurDraft } from "../types";
import {
  deleteAllDraftAudioForDraft,
  deleteDraftAudio,
  deleteDraftRecord,
  getAllDrafts,
  getDraftAudio,
  getMeta,
  makeDraftAudioKey,
  putDraft,
  putDraftAudio,
  setMeta,
} from "../utils/db";
import { defaultVersionLabel, getVersions } from "../utils/muzmur";
import { muzmurToDraft, muzmurVersionToDraftVersion } from "../utils/autoFormat";
import { buildMuzmurBaseSnapshot } from "../utils/serializeMuzmur";

const META_LOCAL_VERSION_MOVES = "localVersionMoves";
const LOCAL_MOVE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function pruneExpiredMoves(
  moves: LocalVersionMove[],
  now = Date.now()
): LocalVersionMove[] {
  return moves.filter(
    (m) => typeof m.createdAt === "number" && now - m.createdAt < LOCAL_MOVE_TTL_MS
  );
}

export interface DraftsState {
  ready: boolean;
  drafts: MuzmurDraft[];
  localMoves: LocalVersionMove[];
  saveDraft: (draft: MuzmurDraft) => Promise<void>;
  deleteDraft: (draftId: string) => Promise<void>;
  saveDraftAudioBlob: (
    draftId: string,
    versionId: string,
    blob: Blob,
    name: string,
    mimeType: string
  ) => Promise<void>;
  removeDraftAudioBlob: (draftId: string, versionId: string) => Promise<void>;
  loadDraftAudioBlob: (draftId: string, versionId: string) => Promise<Blob | null>;
  moveMuzmurAsVersion: (
    source: Muzmur,
    target: Muzmur,
    versionLabel: string
  ) => Promise<{ move: LocalVersionMove; draft: MuzmurDraft }>;
  undoVersionMove: (moveId: string) => Promise<void>;
  clearMovesForTarget: (targetMuzmurId: string) => Promise<void>;
  pruneStaleMoves: (validMuzmurIds: Set<string>) => void;
}

export function useDrafts(): DraftsState {
  const [ready, setReady] = useState(false);
  const [drafts, setDrafts] = useState<MuzmurDraft[]>([]);
  const [localMoves, setLocalMoves] = useState<LocalVersionMove[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [savedDrafts, savedMoves] = await Promise.all([
        getAllDrafts(),
        getMeta<LocalVersionMove[]>(META_LOCAL_VERSION_MOVES),
      ]);
      if (cancelled) return;
      savedDrafts.sort((a, b) => b.updatedAt - a.updatedAt);
      setDrafts(savedDrafts);
      const rawMoves = Array.isArray(savedMoves) ? savedMoves : [];
      const activeMoves = pruneExpiredMoves(rawMoves);
      if (activeMoves.length !== rawMoves.length) {
        void setMeta(META_LOCAL_VERSION_MOVES, activeMoves);
      }
      setLocalMoves(activeMoves);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatically remove moved-version records once their TTL expires
  useEffect(() => {
    if (localMoves.length === 0) return;
    const now = Date.now();
    const earliestExpiry = Math.min(
      ...localMoves.map((m) => m.createdAt + LOCAL_MOVE_TTL_MS)
    );
    const delay = Math.max(0, earliestExpiry - now);
    const timer = window.setTimeout(() => {
      setLocalMoves((prev) => {
        const next = pruneExpiredMoves(prev);
        if (next.length !== prev.length) {
          void setMeta(META_LOCAL_VERSION_MOVES, next);
        }
        return next;
      });
    }, delay + 50);
    return () => window.clearTimeout(timer);
  }, [localMoves]);

  const saveDraft = useCallback(async (draft: MuzmurDraft) => {
    const stamped: MuzmurDraft = {
      ...draft,
      updatedAt: Date.now(),
    };
    await putDraft(stamped);
    setDrafts((prev) => {
      const without = prev.filter((d) => d.id !== stamped.id);
      return [stamped, ...without];
    });
  }, []);

  const deleteDraft = useCallback(async (draftId: string) => {
    await Promise.all([
      deleteDraftRecord(draftId),
      deleteAllDraftAudioForDraft(draftId),
    ]);
    setDrafts((prev) => prev.filter((d) => d.id !== draftId));
  }, []);

  const saveDraftAudioBlob = useCallback(
    async (
      draftId: string,
      versionId: string,
      blob: Blob,
      name: string,
      mimeType: string
    ) => {
      await putDraftAudio({
        key: makeDraftAudioKey(draftId, versionId),
        draftId,
        versionId,
        blob,
        name,
        mimeType: mimeType || blob.type || "audio/mp4",
        size: blob.size,
        updatedAt: Date.now(),
      });
    },
    []
  );

  const removeDraftAudioBlob = useCallback(
    async (draftId: string, versionId: string) => {
      await deleteDraftAudio(draftId, versionId);
    },
    []
  );

  const loadDraftAudioBlob = useCallback(
    async (draftId: string, versionId: string): Promise<Blob | null> => {
      const rec = await getDraftAudio(draftId, versionId);
      return rec?.blob ?? null;
    },
    []
  );

  const moveMuzmurAsVersion = useCallback(
    async (
      source: Muzmur,
      target: Muzmur,
      versionLabel: string
    ): Promise<{ move: LocalVersionMove; draft: MuzmurDraft }> => {
      const sourceVersions = getVersions(source);
      const targetVersions = getVersions(target);
      const cleanedLabel =
        versionLabel.trim() || defaultVersionLabel(targetVersions.length);

      const move: LocalVersionMove = {
        id: `move_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        sourceMuzmurId: source.id,
        sourceTitle: source.title,
        targetMuzmurId: target.id,
        targetTitle: target.title,
        versionLabel: cleanedLabel,
        movedVersionIds: sourceVersions.map((v) => v.id),
        createdAt: Date.now(),
      };

      setLocalMoves((prev) => {
        const next = [...prev, move];
        void setMeta(META_LOCAL_VERSION_MOVES, next);
        return next;
      });

      // Also create or update a local draft for the target muzmur so it appears in Drafts
      const existingDraft = drafts.find(
        (d) => d.kind === "edit" && d.sourceMuzmurId === target.id
      );
      const baseDraft = existingDraft ? { ...existingDraft } : muzmurToDraft(target);
      const existingIds = new Set(baseDraft.versions.map((v) => v.id));

      const appendedDraftVersions = sourceVersions
        .filter((sv) => !existingIds.has(sv.id))
        .map((sv, idx) => {
          const dv = muzmurVersionToDraftVersion(
            sv,
            baseDraft.versions.length + idx,
            target.title
          );
          return {
            ...dv,
            label:
              sourceVersions.length === 1
                ? cleanedLabel
                : `${cleanedLabel} (${dv.label})`,
          };
        });

      const mergedFromIds = Array.from(
        new Set([...(baseDraft.mergedFromIds ?? []), source.id])
      );
      const sourceSnapshot = buildMuzmurBaseSnapshot(source);
      const combinedSnapshot = {
        ...(baseDraft.baseSnapshot ?? {}),
        ...sourceSnapshot,
      };
      const combinedOriginalIds = Array.from(
        new Set([
          ...(baseDraft.originalVersionIds ?? []),
          ...sourceVersions.map((sv) => sv.id),
        ])
      );

      const updatedDraft: MuzmurDraft = {
        ...baseDraft,
        mergedFromIds,
        originalVersionIds: combinedOriginalIds,
        baseSnapshot: combinedSnapshot,
        versions: [...baseDraft.versions, ...appendedDraftVersions],
        updatedAt: Date.now(),
      };

      await saveDraft(updatedDraft);
      return { move, draft: updatedDraft };
    },
    [drafts, saveDraft]
  );

  const undoVersionMove = useCallback(async (moveId: string) => {
    setLocalMoves((prev) => {
      const next = prev.filter((m) => m.id !== moveId);
      void setMeta(META_LOCAL_VERSION_MOVES, next);
      return next;
    });
  }, []);

  const clearMovesForTarget = useCallback(async (targetMuzmurId: string) => {
    setLocalMoves((prev) => {
      const next = prev.filter((m) => m.targetMuzmurId !== targetMuzmurId);
      void setMeta(META_LOCAL_VERSION_MOVES, next);
      return next;
    });
  }, []);

  const pruneStaleMoves = useCallback((validMuzmurIds: Set<string>) => {
    setLocalMoves((prev) => {
      if (prev.length === 0) return prev;
      const next = prev.filter(
        (m) =>
          validMuzmurIds.has(m.sourceMuzmurId) &&
          validMuzmurIds.has(m.targetMuzmurId)
      );
      if (next.length === prev.length) return prev;
      void setMeta(META_LOCAL_VERSION_MOVES, next);
      return next;
    });
  }, []);

  return {
    ready,
    drafts,
    localMoves,
    saveDraft,
    deleteDraft,
    saveDraftAudioBlob,
    removeDraftAudioBlob,
    loadDraftAudioBlob,
    moveMuzmurAsVersion,
    undoVersionMove,
    clearMovesForTarget,
    pruneStaleMoves,
  };
}
