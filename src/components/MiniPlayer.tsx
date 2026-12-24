import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";

interface MiniPlayerProps {
  t: Strings;
  player: PlayerState;
  onExpand: () => void;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function MiniPlayer({ t, player, onExpand }: MiniPlayerProps) {
  const {
    currentTrack,
    isPlaying,
    isLoading,
    error,
    currentTime,
    duration,
    hasNext,
  } = player;
  if (!currentTrack) return null;

  const progress =
    duration > 0
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  return (
    <aside class="mini-player" aria-label={t.nowPlaying}>
      <div class="mini-player-card">
        <div class="mini-player-inner">
          <button
            type="button"
            class="mini-player-info"
            onClick={onExpand}
            aria-label={t.openPlayer}
          >
            <span class="mini-player-title">
              {currentTrack.title}
              {currentTrack.versionLabel && (
                <span class="version-badge version-badge-inline">
                  {currentTrack.versionLabel}
                </span>
              )}
            </span>
            {error && (
              <span class="mini-player-time mini-player-error">
                {t.audioError}
              </span>
            )}
          </button>

          <div class="mini-player-controls">
            <button
              type="button"
              class="mini-play-btn"
              onClick={player.togglePlayPause}
              aria-label={isPlaying ? t.pause : t.play}
            >
              {isLoading ? (
                <span class="spinner" aria-hidden="true" />
              ) : isPlaying ? (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M8 5.14v14l11-7-11-7z" />
                </svg>
              )}
            </button>

            <button
              type="button"
              class="mini-next-btn"
              onClick={player.nextTrack}
              disabled={!hasNext}
              aria-label={t.next}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M16 6h2v12h-2V6zM6 18l8.5-6L6 6v12z" />
              </svg>
            </button>
          </div>
        </div>
        <div class="mini-player-progress" aria-hidden="true">
          <div
            class="mini-player-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </aside>
  );
}
