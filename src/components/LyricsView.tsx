import type { Muzmur } from "../types";
import type { Strings } from "../i18n";
import type { DownloadsState } from "../hooks/useDownloads";
import { formatBytes } from "../utils/db";

interface LyricsViewProps {
  t: Strings;
  muzmur: Muzmur;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  isCurrentTrack: boolean;
  isPlaying: boolean;
  onPlayMuzmur: (m: Muzmur) => void;
  downloads: DownloadsState;
  isOnline: boolean;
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
  downloads,
  isOnline,
}: LyricsViewProps) {
  const thisTrackPlaying = isCurrentTrack && isPlaying;
  const downloaded = downloads.isDownloaded(muzmur);
  const activeDl = downloads.activeDownloads[muzmur.id];
  const dlError = Boolean(downloads.errors[muzmur.id]);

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
              <>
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

                {activeDl ? (
                  <button
                    type="button"
                    class="lyrics-dl-btn downloading"
                    onClick={() => downloads.cancelDownload(muzmur.id)}
                  >
                    <span>{t.downloading(Math.round(activeDl.progress * 100))}</span>
                    <span class="dl-cancel-x" aria-hidden="true">×</span>
                  </button>
                ) : downloaded ? (
                  <button
                    type="button"
                    class="lyrics-dl-btn downloaded"
                    onClick={() => void downloads.deleteDownload(muzmur)}
                    aria-label={t.removeDownload}
                    title={t.removeDownload}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                    <span>{t.downloaded}</span>
                  </button>
                ) : isOnline ? (
                  <button
                    type="button"
                    class={`lyrics-dl-btn ${dlError ? "error" : ""}`}
                    onClick={() => void downloads.downloadMuzmur(muzmur)}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>
                      {dlError
                        ? t.downloadError
                        : `${t.download} (${formatBytes(muzmur.audio.size)})`}
                    </span>
                  </button>
                ) : null}
              </>
            ) : (
              <span class="meta-note">{t.lyricsOnly}</span>
            )}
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
