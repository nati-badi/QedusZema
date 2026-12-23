import type { LocalVersionMove, Muzmur, MuzmurDraft } from "../types";
import type { Strings } from "../i18n";
import { computeDraftVersionStats } from "../utils/autoFormat";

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
  return (
    <main class="page-container add-page">
      <div class="section-header">
        <h2 class="section-title">{t.addTabTitle}</h2>
      </div>

      <p class="add-local-note">{t.publishReadyNote}</p>

      {audioRepoWarning && audioRepoSizeMB !== null && (
        <div class="warning-banner" role="alert">
          {t.audioRepoWarning(audioRepoSizeMB)}
        </div>
      )}

      {/* Primary actions */}
      <div class="add-actions-grid">
        <button
          type="button"
          class="primary-btn add-action-btn"
          onClick={onCreateNewDraft}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>{t.newMuzmur}</span>
        </button>

        <button
          type="button"
          class="secondary-btn add-action-btn"
          onClick={onOpenMoveSheet}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M16 3h5v5" />
            <path d="M4 20L21 3" />
            <path d="M21 16v5h-5" />
            <path d="M15 15l6 6" />
          </svg>
          <span>{t.moveIntoVersion}</span>
        </button>
      </div>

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
                    class="row-icon-btn danger"
                    aria-label={`${t.delete} ${displayTitle}`}
                    onClick={() => {
                      if (window.confirm(t.confirmDeleteDraft(displayTitle))) {
                        onDeleteDraft(draft.id);
                      }
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      <path d="M10 11v6" />
                      <path d="M14 11v6" />
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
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
            {localMoves.map((move) => {
              const targetMuzmur = muzmurs.find((m) => m.id === move.targetMuzmurId);
              return (
                <li key={move.id} class="move-record-row">
                  <div class="move-record-info">
                    <span class="move-record-title">
                      {move.sourceTitle} → {move.targetTitle}
                    </span>
                    <span class="move-record-meta">
                      {move.versionLabel} · {formatDraftTime(move.createdAt)}
                    </span>
                  </div>
                  <div class="move-record-actions">
                    {targetMuzmur && (
                      <button
                        type="button"
                        class="secondary-btn compact"
                        onClick={() => onOpenMuzmur(targetMuzmur)}
                      >
                        {t.openTarget}
                      </button>
                    )}
                    <button
                      type="button"
                      class="danger-link-btn"
                      onClick={() => onUndoMove(move.id)}
                    >
                      {t.undoMove}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
