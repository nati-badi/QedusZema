import type { Muzmur, MuzmurVersion } from "../types";
import type { Strings } from "../i18n";
import { getVersions } from "../utils/muzmur";

interface LyricsViewProps {
  t: Strings;
  muzmur: Muzmur;
  activeVersionId: string | null;
  onSelectVersion: (versionId: string) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  currentPlayingVersionId: string | null;
  isPlaying: boolean;
  onPlayVersion: (muzmur: Muzmur, version: MuzmurVersion) => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenAddToPlaylist: (muzmur: Muzmur, version: MuzmurVersion) => void;
  onEdit?: () => void;
  onDelete?: () => Promise<void>;
  deleting?: boolean;
  deleteError?: string | null;
}

const MIN_FONT = 15;
const MAX_FONT = 28;

/**
 * Renders a lyric line with repeat marks like /2/ or /4/ styled small in the red accent.
 */
function renderLineWithRepeats(line: string) {
  const parts = line.split(/(\/\s*\d+\s*\/)/g);
  return parts.map((part, i) => {
    if (/^\/\s*\d+\s*\/$/.test(part)) {
      return (
        <span key={i} class="repeat-mark">
          {part}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function LyricsView({
  t,
  muzmur,
  activeVersionId,
  onSelectVersion,
  fontSize,
  onFontSizeChange,
  currentPlayingVersionId,
  isPlaying,
  onPlayVersion,
  isFavorite,
  onToggleFavorite,
  onOpenAddToPlaylist,
  onEdit,
  onDelete,
  deleting,
  deleteError,
}: LyricsViewProps) {
  const versions = getVersions(muzmur);
  const activeVersion =
    (activeVersionId ? versions.find((v) => v.id === activeVersionId) : null) ??
    versions[0];
  const hasMultipleVersions = versions.length > 1;
  const thisTrackPlaying =
    currentPlayingVersionId === activeVersion.id && isPlaying;

  return (
    <main class="page-container lyrics-page">
      <div class="lyrics-header">
        <div class="lyrics-header-main">
          <h2 class="lyrics-title">{muzmur.title}</h2>

          {hasMultipleVersions && (
            <div
              class="version-tabs"
              role="tablist"
              aria-label={t.versionsLabel}
            >
              {versions.map((v) => {
                const selected = v.id === activeVersion.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    class={`version-tab ${selected ? "active" : ""}`}
                    onClick={() => onSelectVersion(v.id)}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          )}

          <div class="lyrics-meta">
            <span class={`length-badge ${activeVersion.length}`}>
              {activeVersion.length === "short" ? t.shortLabel : t.longLabel}
            </span>
            {activeVersion.melody && (
              <span class="melody-badge">
                {t.melodyLabel}: {activeVersion.melody}
              </span>
            )}
            {activeVersion.audio ? (
              <button
                type="button"
                class={`lyrics-play-btn ${thisTrackPlaying ? "playing" : ""}`}
                onClick={() => onPlayVersion(muzmur, activeVersion)}
                aria-label={thisTrackPlaying ? t.pause : t.play}
              >
                {thisTrackPlaying ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5.14v14l11-7-11-7z" />
                  </svg>
                )}
                <span>{thisTrackPlaying ? t.pause : t.play}</span>
              </button>
            ) : (
              <span class="meta-note">{t.lyricsOnly}</span>
            )}
          </div>

          <div class="lyrics-user-actions">
            <button
              type="button"
              class={`lyrics-dl-btn ${isFavorite ? "fav-active" : ""}`}
              onClick={onToggleFavorite}
              aria-pressed={isFavorite}
              aria-label={isFavorite ? t.favoriteRemove : t.favoriteAdd}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill={isFavorite ? "currentColor" : "none"}
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              <span>{t.tabFavorites}</span>
            </button>
            <button
              type="button"
              class="lyrics-dl-btn"
              onClick={() => onOpenAddToPlaylist(muzmur, activeVersion)}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>{t.addToPlaylist}</span>
            </button>
            {onEdit && (
              <button
                type="button"
                class="lyrics-dl-btn"
                onClick={onEdit}
                disabled={deleting}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                <span>{t.editMuzmur}</span>
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                class="lyrics-dl-btn danger"
                disabled={deleting}
                onClick={() => {
                  if (window.confirm(t.confirmDeleteMuzmur(muzmur.title))) {
                    void onDelete();
                  }
                }}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                <span>{deleting ? t.deletingMuzmur : t.deleteMuzmur}</span>
              </button>
            )}
          </div>
          {deleteError && (
            <p class="field-error" role="alert">
              {deleteError}
            </p>
          )}
        </div>

        <div class="text-size-controls" aria-label={t.textSize}>
          <button
            type="button"
            class="size-btn"
            disabled={fontSize <= MIN_FONT}
            onClick={() => onFontSizeChange(Math.max(MIN_FONT, fontSize - 2))}
            aria-label={t.decreaseTextSize}
          >
            A−
          </button>
          <button
            type="button"
            class="size-btn"
            disabled={fontSize >= MAX_FONT}
            onClick={() => onFontSizeChange(Math.min(MAX_FONT, fontSize + 2))}
            aria-label={t.increaseTextSize}
          >
            A+
          </button>
        </div>
      </div>

      <div role={hasMultipleVersions ? "tabpanel" : undefined}>
        <article
          class="lyrics-body"
          style={{ fontSize: `${fontSize}px` }}
        >
          {hasMultipleVersions &&
            activeVersion.title &&
            activeVersion.title !== muzmur.title && (
              <p class="lyrics-version-title">{activeVersion.title}</p>
            )}

          {activeVersion.refrain.length > 0 && (
            <section class="stanza refrain">
              {activeVersion.refrain.map((line, i) => (
                <p key={i} class="lyric-line">
                  {renderLineWithRepeats(line)}
                </p>
              ))}
            </section>
          )}

          {activeVersion.verses.map((verse, vIdx) => (
            <section key={vIdx} class="stanza verse">
              <p class="verse-marker">አዝ፡-</p>
              {verse.map((line, lIdx) => (
                <p key={lIdx} class="lyric-line">
                  {renderLineWithRepeats(line)}
                </p>
              ))}
            </section>
          ))}

          {activeVersion.translation && activeVersion.translation.length > 0 && (
            <section class="translation-box">
              <h3 class="translation-heading">{t.translationHeading}</h3>
              {activeVersion.translation.map((line, i) => (
                <p key={i} class="translation-line">
                  {line}
                </p>
              ))}
            </section>
          )}
        </article>
      </div>
    </main>
  );
}
