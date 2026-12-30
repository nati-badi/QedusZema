import { useState } from "preact/hooks";
import type {
  LocalVersionMove,
  Muzmur,
  MuzmurDraft,
  PublishProgress,
} from "../types";
import type { Strings } from "../i18n";
import { computeDraftVersionStats } from "../utils/autoFormat";
import { ActionSheet } from "./ActionSheet";
import { confirmAction } from "./ConfirmDialog";
import { useBackButton } from "../hooks/useBackButton";

interface AddViewProps {
  t: Strings;
  drafts: MuzmurDraft[];
  localMoves: LocalVersionMove[];
  muzmurs: Muzmur[];
  isOnline: boolean;
  audioRepoSizeMB: number | null;
  audioRepoWarning: boolean;
  onCreateNewDraft: () => void;
  onOpenDraft: (draft: MuzmurDraft) => void;
  onDeleteDraft: (draftId: string) => void;
  onPublishDrafts: (
    drafts: MuzmurDraft[],
    onProgress: (p: PublishProgress) => void
  ) => Promise<void>;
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
  isOnline,
  audioRepoSizeMB,
  audioRepoWarning,
  onCreateNewDraft,
  onOpenDraft,
  onDeleteDraft,
  onPublishDrafts,
  onOpenMoveSheet,
  onUndoMove,
  onOpenMuzmur,
}: AddViewProps) {
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [draftMenuTarget, setDraftMenuTarget] = useState<MuzmurDraft | null>(null);
  const [moveMenuTarget, setMoveMenuTarget] = useState<LocalVersionMove | null>(null);

  // Batch selection & publishing state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [publishing, setPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState<PublishProgress | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [lastAttemptedDrafts, setLastAttemptedDrafts] = useState<MuzmurDraft[]>([]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  useBackButton(selectMode, exitSelectMode, "drafts-select");

  const allSelected = drafts.length > 0 && selectedIds.size === drafts.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(drafts.map((d) => d.id)));
    }
  };

  const runPublish = async (targets: MuzmurDraft[]) => {
    if (publishing || targets.length === 0) return;
    setPublishError(null);
    setLastAttemptedDrafts(targets);
    setPublishing(true);
    setPublishProgress({ stage: "checking", percent: 5 });
    try {
      await onPublishDrafts(targets, (p) => setPublishProgress(p));
      setSelectMode(false);
      setSelectedIds(new Set());
      setLastAttemptedDrafts([]);
    } catch (err) {
      setPublishError(
        err instanceof Error ? err.message : "Could not publish drafts."
      );
    } finally {
      setPublishing(false);
      setPublishProgress(null);
    }
  };

  const publishStageLabel = (p: PublishProgress): string => {
    switch (p.stage) {
      case "checking":
        return t.publishStageChecking;
      case "loading-ffmpeg":
        return t.publishStageLoadingFfmpeg;
      case "compressing":
        return t.publishStageCompressing(p.percent, p.detail);
      case "uploading":
        return t.publishStageUploading;
      case "done":
        return t.publishStageDone;
    }
  };

  const selectedDrafts = drafts.filter((d) => selectedIds.has(d.id));

  return (
    <main class="page-container add-page">
      <div class="section-header">
        <h2 class="section-title">{t.addTabTitle}</h2>
        <div class="section-header-actions">
          <button
            type="button"
            class="primary-btn compact"
            disabled={publishing}
            onClick={onCreateNewDraft}
          >
            {t.newMuzmur}
          </button>
          <button
            type="button"
            class="row-more-btn"
            disabled={publishing}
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

      {/* Live publish progress */}
      {publishing && publishProgress && (
        <section class="publish-progress-card" role="status" aria-live="polite">
          <div class="publish-progress-row">
            <span class="publish-progress-label">
              {publishStageLabel(publishProgress)}
            </span>
            <span class="publish-progress-pct">{publishProgress.percent}%</span>
          </div>
          <div class="publish-progress-track">
            <div
              class="publish-progress-fill"
              style={{ width: `${Math.max(4, publishProgress.percent)}%` }}
            />
          </div>
        </section>
      )}

      {publishError && !publishing && (
        <section class="publish-error-card" role="alert">
          <p class="publish-error-message">{publishError}</p>
          <p class="publish-error-hint">{t.publishErrorHint}</p>
          <div class="publish-error-actions">
            {lastAttemptedDrafts.length > 0 && (
              <button
                type="button"
                class="primary-btn compact"
                disabled={!isOnline}
                onClick={() => void runPublish(lastAttemptedDrafts)}
              >
                {t.retry}
              </button>
            )}
            <button
              type="button"
              class="ghost-btn compact"
              onClick={() => setPublishError(null)}
            >
              {t.cancel}
            </button>
          </div>
        </section>
      )}

      {/* Drafts list */}
      <section class="add-section">
        <div class="drafts-section-header">
          <h3 class="add-section-heading">{t.draftsHeading}</h3>
          {drafts.length > 0 && (
            <button
              type="button"
              class="text-link-btn"
              disabled={publishing}
              onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
            >
              {selectMode ? t.cancel : t.selectDrafts}
            </button>
          )}
        </div>

        {selectMode && drafts.length > 0 && (
          <div class="draft-batch-bar">
            <button
              type="button"
              class="ghost-btn compact"
              disabled={publishing}
              onClick={toggleSelectAll}
            >
              {allSelected ? t.deselectAll : t.selectAll}
            </button>
            <div class="draft-batch-actions">
              <button
                type="button"
                class="ghost-btn compact danger"
                disabled={publishing || selectedDrafts.length === 0}
                onClick={() => {
                  if (selectedDrafts.length === 0) return;
                  void confirmAction({
                    message: t.confirmDiscardSelected(selectedDrafts.length),
                    confirmLabel: t.delete,
                    danger: true,
                  }).then((ok) => {
                    if (!ok) return;
                    for (const d of selectedDrafts) {
                      onDeleteDraft(d.id);
                    }
                    exitSelectMode();
                  });
                }}
              >
                {t.discardSelected(selectedDrafts.length)}
              </button>
              <button
                type="button"
                class="primary-btn compact"
                disabled={publishing || !isOnline || selectedDrafts.length === 0}
                onClick={() => void runPublish(selectedDrafts)}
              >
                {publishing
                  ? t.publishing
                  : t.publishSelected(selectedDrafts.length)}
              </button>
            </div>
          </div>
        )}

        {drafts.length === 0 ? (
          <div class="empty-state">
            <p class="empty-title">{t.draftsEmptyTitle}</p>
            <p class="empty-hint">{t.draftsEmptyHint}</p>
          </div>
        ) : (
          <ul class="draft-list" role="list">
            {drafts.map((draft) => {
              const displayTitle = draft.title.trim() || t.untitledDraft;
              const isDelete = draft.kind === "delete";
              const firstVersion = draft.versions[0];
              const stats = firstVersion
                ? computeDraftVersionStats(firstVersion)
                : { length: "short" as const, lineCount: 0 };
              const hasAudio = draft.versions.some((v) => v.audio !== null);
              const kindLabel = isDelete
                ? t.draftKindDelete
                : draft.mergedFromIds && draft.mergedFromIds.length > 0
                ? t.draftKindMerged
                : draft.kind === "edit"
                ? t.draftKindEdit
                : t.draftKindNew;
              const isChecked = selectedIds.has(draft.id);

              return (
                <li
                  key={draft.id}
                  class={`draft-row ${selectMode && isChecked ? "is-selected" : ""}`}
                >
                  {selectMode && (
                    <input
                      type="checkbox"
                      class="draft-select-checkbox"
                      checked={isChecked}
                      disabled={publishing}
                      aria-label={displayTitle}
                      onChange={() => toggleSelect(draft.id)}
                    />
                  )}
                  <button
                    type="button"
                    class="draft-row-main"
                    disabled={publishing}
                    onClick={() => {
                      if (selectMode) {
                        toggleSelect(draft.id);
                      } else if (isDelete) {
                        setDraftMenuTarget(draft);
                      } else {
                        onOpenDraft(draft);
                      }
                    }}
                  >
                    <div class="draft-row-top">
                      <span class="draft-row-title">{displayTitle}</span>
                      <span class={`draft-kind-badge ${isDelete ? "is-delete" : ""}`}>
                        {kindLabel}
                      </span>
                    </div>
                    <div class="draft-row-meta">
                      {[
                        !isDelete
                          ? stats.length === "short"
                            ? t.shortLabel
                            : t.longLabel
                          : null,
                        draft.versions.length > 1
                          ? t.versionsCount(draft.versions.length)
                          : null,
                        hasAudio ? t.hasAudio : null,
                        formatDraftTime(draft.updatedAt),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </button>

                  {!selectMode && (
                    <button
                      type="button"
                      class="row-more-btn"
                      disabled={publishing}
                      aria-label={`${t.moreActions}: ${displayTitle}`}
                      onClick={() => setDraftMenuTarget(draft)}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <circle cx="5" cy="12" r="2" />
                        <circle cx="12" cy="12" r="2" />
                        <circle cx="19" cy="12" r="2" />
                      </svg>
                    </button>
                  )}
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
        items={
          draftMenuTarget
            ? [
                {
                  id: "publish-draft",
                  label: t.publishToGitHub,
                  disabled: publishing || !isOnline,
                  icon: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  ),
                  onClick: () => {
                    const target = draftMenuTarget;
                    setDraftMenuTarget(null);
                    void runPublish([target]);
                  },
                },
              ]
            : []
        }
        dangerItems={
          draftMenuTarget
            ? [
                {
                  id: "delete-draft",
                  label:
                    draftMenuTarget.kind === "delete"
                      ? t.undoDelete
                      : draftMenuTarget.kind === "edit"
                        ? t.discardDraftChanges
                        : t.deleteDraft,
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
                    if (target.kind === "delete") {
                      onDeleteDraft(target.id);
                      return;
                    }
                    void confirmAction({
                      message: t.confirmDeleteDraft(name),
                      confirmLabel: t.delete,
                      danger: true,
                    }).then((ok) => {
                      if (ok) onDeleteDraft(target.id);
                    });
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
