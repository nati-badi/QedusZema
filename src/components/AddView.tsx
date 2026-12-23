import { useState } from "preact/hooks";
import type { LocalVersionMove, Muzmur, MuzmurDraft } from "../types";
import type { Strings } from "../i18n";
import { computeDraftVersionStats } from "../utils/autoFormat";
import { ActionSheet } from "./ActionSheet";

interface AddViewProps {
  t: Strings;
  drafts: MuzmurDraft[];
  localMoves: LocalVersionMove[];
  muzmurs: Muzmur[];
  audioRepoSizeMB: number | null;
  audioRepoWarning: boolean;
  onCreateNewDraft: () => void;
  onOpenDraft: (draft: MuzmurDraft) => void;
  onDeleteDraft: (draftId: string) => void;
  onOpenMoveSheet: () => void;
  onUndoMove: (moveId: string) => void;
  onOpenMuzmur: (muzmur: Muzmur) => void;
}

function formatDraftTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function AddView({
  t,
  drafts,
  localMoves,
  muzmurs,
  audioRepoSizeMB,
  audioRepoWarning,
  onCreateNewDraft,
  onOpenDraft,
  onDeleteDraft,
  onOpenMoveSheet,
  onUndoMove,
  onOpenMuzmur,
}: AddViewProps) {
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [draftMenuTarget, setDraftMenuTarget] = useState<MuzmurDraft | null>(null);
  const [moveMenuTarget, setMoveMenuTarget] = useState<LocalVersionMove | null>(null);

  return (
    <main class="page-container add-page">
      <div class="section-header">
        <h2 class="section-title">{t.addTabTitle}</h2>
        <div class="section-header-actions">
          <button
            type="button"
            class="primary-btn compact"
            onClick={onCreateNewDraft}
          >
            + {t.newMuzmur}
          </button>
          <button
            type="button"
            class="row-more-btn"
            onClick={() => setHeaderMenuOpen(true)}
            aria-label={t.moreActions}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </button>
        </div>
      </div>

      {audioRepoWarning && audioRepoSizeMB !== null && (
        <div class="warning-banner" role="alert">
          {t.audioRepoWarning(audioRepoSizeMB)}
        </div>
      )}

      {/* Drafts list */}
      <section class="add-section">
        <h3 class="add-section-heading">{t.draftsHeading}</h3>

        {drafts.length === 0 ? (
          <div class="empty-state">
            <p class="empty-title">{t.draftsEmptyTitle}</p>
            <p class="empty-hint">{t.draftsEmptyHint}</p>
          </div>
        ) : (
          <ul class="draft-list" role="list">
            {drafts.map((draft) => {
              const displayTitle = draft.title.trim() || t.untitledDraft;
              const firstVersion = draft.versions[0];
              const stats = firstVersion
                ? computeDraftVersionStats(firstVersion)
                : { length: "short" as const, lineCount: 0 };
              const hasAudio = draft.versions.some((v) => v.audio !== null);
              const kindLabel =
                draft.mergedFromIds && draft.mergedFromIds.length > 0
                  ? t.draftKindMerged
                  : draft.kind === "edit"
                  ? t.draftKindEdit
                  : t.draftKindNew;

              return (
                <li key={draft.id} class="draft-row">
                  <button
                    type="button"
                    class="draft-row-main"
                    onClick={() => onOpenDraft(draft)}
                  >
                    <div class="draft-row-top">
                      <span class="draft-row-title">{displayTitle}</span>
                      <span class="draft-kind-badge">{kindLabel}</span>
                    </div>
                    <div class="draft-row-meta">
                      <span class={`length-badge ${stats.length}`}>
                        {stats.length === "short" ? t.shortLabel : t.longLabel}
                      </span>
                      {draft.versions.length > 1 && (
                        <span class="meta-chip">
                          {t.versionsCount(draft.versions.length)}
                        </span>
                      )}
                      {hasAudio && (
                        <span class="meta-chip">{t.hasAudio}</span>
                      )}
                      <span class="draft-row-time">
                        {formatDraftTime(draft.updatedAt)}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    class="row-more-btn"
                    aria-label={`${t.moreActions}: ${displayTitle}`}
                    onClick={() => setDraftMenuTarget(draft)}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <circle cx="5" cy="12" r="2" />
                      <circle cx="12" cy="12" r="2" />
                      <circle cx="19" cy="12" r="2" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Local version moves */}
      {localMoves.length > 0 && (
        <section class="add-section">
          <h3 class="add-section-heading">{t.localMovesHeading}</h3>
          <ul class="draft-list" role="list">
            {localMoves.map((move) => (
              <li key={move.id} class="move-record-row">
                <div class="move-record-info">
                  <span class="move-record-title">
                    {move.sourceTitle} → {move.targetTitle}
                  </span>
                  <span class="move-record-meta">
                    {move.versionLabel} · {formatDraftTime(move.createdAt)}
                  </span>
                </div>
                <button
                  type="button"
                  class="row-more-btn"
                  aria-label={t.moreActions}
                  onClick={() => setMoveMenuTarget(move)}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="5" cy="12" r="2" />
                    <circle cx="12" cy="12" r="2" />
                    <circle cx="19" cy="12" r="2" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Header ⋯ menu */}
      <ActionSheet
        isOpen={headerMenuOpen}
        title={t.moreActions}
        closeLabel={t.cancel}
        onClose={() => setHeaderMenuOpen(false)}
        items={[
          {
            id: "move-version",
            label: t.moveIntoVersion,
            icon: (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M16 3h5v5" />
                <path d="M4 20L21 3" />
                <path d="M21 16v5h-5" />
                <path d="M15 15l6 6" />
              </svg>
            ),
            onClick: () => {
              setHeaderMenuOpen(false);
              onOpenMoveSheet();
            },
          },
        ]}
      />

      {/* Draft row ⋯ menu */}
      <ActionSheet
        isOpen={Boolean(draftMenuTarget)}
        title={draftMenuTarget?.title.trim() || t.untitledDraft}
        closeLabel={t.cancel}
        onClose={() => setDraftMenuTarget(null)}
        dangerItems={
          draftMenuTarget
            ? [
                {
                  id: "delete-draft",
                  label: t.delete,
                  danger: true,
                  icon: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    </svg>
                  ),
                  onClick: () => {
                    const target = draftMenuTarget;
                    const name = target.title.trim() || t.untitledDraft;
                    setDraftMenuTarget(null);
                    if (window.confirm(t.confirmDeleteDraft(name))) {
                      onDeleteDraft(target.id);
                    }
                  },
                },
              ]
            : []
        }
      />

      {/* Local move row ⋯ menu */}
      <ActionSheet
        isOpen={Boolean(moveMenuTarget)}
        title={
          moveMenuTarget
            ? `${moveMenuTarget.sourceTitle} → ${moveMenuTarget.targetTitle}`
            : ""
        }
        closeLabel={t.cancel}
        onClose={() => setMoveMenuTarget(null)}
        items={
          moveMenuTarget &&
          muzmurs.some((m) => m.id === moveMenuTarget.targetMuzmurId)
            ? [
                {
                  id: "open-target",
                  label: t.openTarget,
                  icon: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  ),
                  onClick: () => {
                    const found = muzmurs.find(
                      (m) => m.id === moveMenuTarget.targetMuzmurId
                    );
                    setMoveMenuTarget(null);
                    if (found) onOpenMuzmur(found);
                  },
                },
              ]
            : []
        }
        dangerItems={
          moveMenuTarget
            ? [
                {
                  id: "undo-move",
                  label: t.undoMove,
                  danger: true,
                  icon: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="1 4 1 10 7 10" />
                      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                    </svg>
                  ),
                  onClick: () => {
                    const id = moveMenuTarget.id;
                    setMoveMenuTarget(null);
                    onUndoMove(id);
                  },
                },
              ]
            : []
        }
      />
    </main>
  );
}
