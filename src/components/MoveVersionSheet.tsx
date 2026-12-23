import { useEffect, useMemo, useState } from "preact/hooks";
import type { Muzmur } from "../types";
import type { Strings } from "../i18n";
import { normalizeAmharicForSearch } from "../utils/amharic";
import { defaultVersionLabel, getVersions } from "../utils/muzmur";

interface MoveVersionSheetProps {
  t: Strings;
  isOpen: boolean;
  muzmurs: Muzmur[];
  initialSourceId?: string | null;
  initialTargetId?: string | null;
  onClose: () => void;
  onConfirmMove: (
    source: Muzmur,
    target: Muzmur,
    versionLabel: string
  ) => Promise<void>;
}

export function MoveVersionSheet({
  t,
  isOpen,
  muzmurs,
  initialSourceId = null,
  initialTargetId = null,
  onClose,
  onConfirmMove,
}: MoveVersionSheetProps) {
  const [sourceId, setSourceId] = useState<string>(initialSourceId ?? "");
  const [targetId, setTargetId] = useState<string>(initialTargetId ?? "");
  const [sourceQuery, setSourceQuery] = useState("");
  const [targetQuery, setTargetQuery] = useState("");
  const [versionLabel, setVersionLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSourceId(initialSourceId ?? "");
    setTargetId(initialTargetId ?? "");
    setSourceQuery("");
    setTargetQuery("");
    setSubmitting(false);
  }, [isOpen, initialSourceId, initialTargetId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const selectedSource = useMemo(
    () => muzmurs.find((m) => m.id === sourceId) ?? null,
    [muzmurs, sourceId]
  );

  const selectedTarget = useMemo(
    () => muzmurs.find((m) => m.id === targetId) ?? null,
    [muzmurs, targetId]
  );

  // Suggest default version label when target changes
  useEffect(() => {
    if (selectedTarget) {
      const nextIdx = getVersions(selectedTarget).length;
      setVersionLabel(defaultVersionLabel(nextIdx));
    } else {
      setVersionLabel("");
    }
  }, [selectedTarget]);

  const filteredSources = useMemo(() => {
    const q = normalizeAmharicForSearch(sourceQuery);
    return muzmurs
      .filter((m) => m.id !== targetId)
      .filter((m) => !q || normalizeAmharicForSearch(m.title).includes(q))
      .slice(0, 30);
  }, [muzmurs, targetId, sourceQuery]);

  const filteredTargets = useMemo(() => {
    const q = normalizeAmharicForSearch(targetQuery);
    return muzmurs
      .filter((m) => m.id !== sourceId)
      .filter((m) => !q || normalizeAmharicForSearch(m.title).includes(q))
      .slice(0, 30);
  }, [muzmurs, sourceId, targetQuery]);

  if (!isOpen) return null;

  const canConfirm =
    Boolean(selectedSource) &&
    Boolean(selectedTarget) &&
    selectedSource!.id !== selectedTarget!.id &&
    !submitting;

  const handleConfirm = async (e: Event) => {
    e.preventDefault();
    if (!canConfirm || !selectedSource || !selectedTarget) return;
    setSubmitting(true);
    try {
      await onConfirmMove(selectedSource, selectedTarget, versionLabel);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      class="player-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.moveSheetTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="modal-sheet move-version-sheet">
        <div class="sheet-grabber" aria-hidden="true" />
        <div class="modal-sheet-header">
          <h3 class="modal-sheet-title">{t.moveSheetTitle}</h3>
          <button
            type="button"
            class="sheet-icon-btn"
            onClick={onClose}
            aria-label={t.cancel}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <p class="modal-sheet-subtitle">{t.moveSheetSubtitle}</p>

        <form class="move-form" onSubmit={handleConfirm}>
          {/* Source picker */}
          <div class="move-picker-group">
            <label class="field-label" for="move-source-search">
              {t.moveSourceLabel}
            </label>
            {selectedSource ? (
              <div class="move-selected-pill">
                <span class="move-selected-title">{selectedSource.title}</span>
                <button
                  type="button"
                  class="text-link-btn"
                  onClick={() => setSourceId("")}
                >
                  {t.clearSearch}
                </button>
              </div>
            ) : (
              <>
                <input
                  id="move-source-search"
                  type="search"
                  class="text-input"
                  value={sourceQuery}
                  onInput={(e) => setSourceQuery(e.currentTarget.value)}
                  placeholder={t.moveSearchPlaceholder}
                />
                <ul class="move-picker-list" role="list">
                  {filteredSources.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        class="move-picker-item"
                        onClick={() => setSourceId(m.id)}
                      >
                        <span class="move-picker-title">{m.title}</span>
                        <span class="move-picker-meta">
                          {getVersions(m).length > 1
                            ? t.versionsCount(getVersions(m).length)
                            : m.length === "short"
                              ? t.shortLabel
                              : t.longLabel}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {/* Target picker */}
          <div class="move-picker-group">
            <label class="field-label" for="move-target-search">
              {t.moveTargetLabel}
            </label>
            {selectedTarget ? (
              <div class="move-selected-pill">
                <span class="move-selected-title">{selectedTarget.title}</span>
                <button
                  type="button"
                  class="text-link-btn"
                  onClick={() => setTargetId("")}
                >
                  {t.clearSearch}
                </button>
              </div>
            ) : (
              <>
                <input
                  id="move-target-search"
                  type="search"
                  class="text-input"
                  value={targetQuery}
                  onInput={(e) => setTargetQuery(e.currentTarget.value)}
                  placeholder={t.moveSearchPlaceholder}
                />
                <ul class="move-picker-list" role="list">
                  {filteredTargets.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        class="move-picker-item"
                        onClick={() => setTargetId(m.id)}
                      >
                        <span class="move-picker-title">{m.title}</span>
                        <span class="move-picker-meta">
                          {getVersions(m).length > 1
                            ? t.versionsCount(getVersions(m).length)
                            : m.length === "short"
                              ? t.shortLabel
                              : t.longLabel}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {/* Version label */}
          {selectedSource && selectedTarget && (
            <div class="move-picker-group">
              <label class="field-label" for="move-version-label">
                {t.moveVersionLabelInput}
              </label>
              <input
                id="move-version-label"
                type="text"
                class="text-input"
                value={versionLabel}
                onInput={(e) => setVersionLabel(e.currentTarget.value)}
                placeholder={t.fieldVersionLabelPlaceholder}
              />
            </div>
          )}

          <p class="move-preserve-note">{t.movePreserveNote}</p>

          <div class="move-sheet-actions">
            <button
              type="button"
              class="secondary-btn"
              onClick={onClose}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              class="primary-btn"
              disabled={!canConfirm}
            >
              {t.moveConfirmButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
