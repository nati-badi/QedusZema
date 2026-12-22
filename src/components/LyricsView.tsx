import type { Muzmur } from "../types";
import type { Strings } from "../i18n";

interface LyricsViewProps {
  t: Strings;
  muzmur: Muzmur;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  isCurrentTrack: boolean;
  isPlaying: boolean;
  onPlayMuzmur: (m: Muzmur) => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenAddToPlaylist: () => void;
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
  fontSize,
  onFontSizeChange,
  isCurrentTrack,
  isPlaying,
  onPlayMuzmur,
  isFavorite,
  onToggleFavorite,
  onOpenAddToPlaylist,
}: LyricsViewProps) {
  const thisTrackPlaying = isCurrentTrack && isPlaying;

  return (
    <main class="page-container lyrics-page">
      <div class="lyrics-header">
        <div>
          <h2 class="lyrics-title">{muzmur.title}</h2>
          <div class="lyrics-meta">
            <span class={`length-badge ${muzmur.length}`}>
              {muzmur.length === "short" ? t.shortLabel : t.longLabel}
            </span>
            {muzmur.audio ? (
              <button
                type="button"
                class={`lyrics-play-btn ${thisTrackPlaying ? "playing" : ""}`}
                onClick={() => onPlayMuzmur(muzmur)}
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
              onClick={onOpenAddToPlaylist}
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
          </div>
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

      <article
        class="lyrics-body"
        style={{ fontSize: `${fontSize}px` }}
      >
        {muzmur.refrain.length > 0 && (
          <section class="stanza refrain">
            {muzmur.refrain.map((line, i) => (
              <p key={i} class="lyric-line">
                {renderLineWithRepeats(line)}
              </p>
            ))}
          </section>
        )}

        {muzmur.verses.map((verse, vIdx) => (
          <section key={vIdx} class="stanza verse">
            <p class="verse-marker">አዝ፡-</p>
            {verse.map((line, lIdx) => (
              <p key={lIdx} class="lyric-line">
                {renderLineWithRepeats(line)}
              </p>
            ))}
          </section>
        ))}

        {muzmur.translation && muzmur.translation.length > 0 && (
          <section class="translation-box">
            <h3 class="translation-heading">{t.translationHeading}</h3>
            {muzmur.translation.map((line, i) => (
              <p key={i} class="translation-line">
                {line}
              </p>
            ))}
          </section>
        )}
      </article>
    </main>
  );
}
