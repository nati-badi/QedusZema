import { useEffect, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";
import { HoldSkipButton } from "./HoldSkipButton";
import { formatTime } from "./MiniPlayer";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";

interface FullPlayerProps {
  t: Strings;
  player: PlayerState;
  isOpen: boolean;
  onClose: () => void;
  onOpenLyrics: (muzmurId: string, versionId: string) => void;
}

export function FullPlayer({
  t,
  player,
  isOpen,
  onClose,
  onOpenLyrics,
}: FullPlayerProps) {
  const [seekBadge, setSeekBadge] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setMenuOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (menuOpen) setMenuOpen(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, menuOpen, onClose]);

  if (!isOpen || !player.currentTrack) return null;

  const {
    currentTrack,
    isPlaying,
    isLoading,
    error,
    currentTime,
    duration,
    repeatMode,
    autoNext,
    speed,
  } = player;

  const repeatLabel =
    repeatMode === "one"
      ? t.repeatOne
      : repeatMode === "all"
      ? t.repeatAll
      : t.repeatOff;

  const moreItems: ActionSheetItem[] = [
    {
      id: "view-lyrics",
      label: t.viewLyrics,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      ),
      onClick: () => {
        setMenuOpen(false);
        onOpenLyrics(currentTrack.muzmurId, currentTrack.versionId);
        onClose();
      },
    },
    {
      id: "auto-next",
      label: t.autoNext,
      detail: autoNext ? "ON" : "OFF",
      active: autoNext,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="5 4 15 12 5 20 5 4" />
          <line x1="19" y1="5" x2="19" y2="19" />
        </svg>
      ),
      onClick: () => {
        player.toggleAutoNext();
      },
    },
  ];

  return (
    <div
      class="player-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.nowPlaying}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="full-player-sheet">
        <div class="sheet-grabber" aria-hidden="true" />
        <div class="full-player-header">
          <button
            type="button"
            class="sheet-icon-btn"
            onClick={onClose}
            aria-label={t.closePlayer}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          <span class="full-player-heading">{t.nowPlaying}</span>

          <button
            type="button"
            class="sheet-icon-btn"
            onClick={() => setMenuOpen(true)}
            aria-label={t.moreActions}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </button>
        </div>

        <div class="full-player-track">
          <h2 class="full-player-title">{currentTrack.title}</h2>
          {currentTrack.versionLabel && (
            <span class="version-badge">{currentTrack.versionLabel}</span>
          )}
          {seekBadge && (
            <span class="seek-badge" role="status" aria-live="polite">
              {seekBadge}
            </span>
          )}
        </div>

        {error && (
          <div class="player-error-box" role="alert">
            <p class="player-error-text">{t.audioError}</p>
            <button type="button" class="primary-btn" onClick={player.retry}>
              {t.retry}
            </button>
          </div>
        )}

        <div class="seek-section">
          <input
            type="range"
            class="seek-slider"
            min={0}
            max={duration > 0 ? duration : 100}
            step={0.5}
            value={Math.min(currentTime, duration || 100)}
            disabled={duration <= 0}
            aria-label={t.seekBar}
            onInput={(e) => {
              const val = Number(e.currentTarget.value);
              if (Number.isFinite(val)) player.seekTo(val);
            }}
          />
          <div class="seek-times">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div class="transport-row">
          <HoldSkipButton
            className="transport-btn"
            ariaLabel={t.previous}
            onTap={player.prevTrack}
            onHoldStep={() => player.seekBy(-5)}
            onHoldStateChange={(holding) =>
              setSeekBadge(holding ? t.seekBack5 : null)
            }
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M6 6h2v12H6V6zm3.5 6l8.5 6V6l-8.5 6z" />
            </svg>
          </HoldSkipButton>

          <button
            type="button"
            class="play-pause-primary"
            onClick={player.togglePlayPause}
            aria-label={isPlaying ? t.pause : t.play}
          >
            {isLoading ? (
              <span class="spinner spinner-lg" aria-hidden="true" />
            ) : isPlaying ? (
              <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5.14v14l11-7-11-7z" />
              </svg>
            )}
          </button>

          <HoldSkipButton
            className="transport-btn"
            ariaLabel={t.next}
            onTap={player.nextTrack}
            onHoldStep={() => player.seekBy(5)}
            onHoldStateChange={(holding) =>
              setSeekBadge(holding ? t.seekForward5 : null)
            }
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M16 6h2v12h-2V6zM6 18l8.5-6L6 6v12z" />
            </svg>
          </HoldSkipButton>
        </div>

        <div class="secondary-controls quieter-row">
          <button
            type="button"
            class={`secondary-pill quiet ${repeatMode !== "off" ? "active" : ""}`}
            onClick={player.cycleRepeat}
            aria-label={repeatLabel}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M17 2l4 4-4 4" />
              <path d="M3 11V9a4 4 0 0 1 4-4h14" />
              <path d="M7 22l-4-4 4-4" />
              <path d="M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
            <span>{repeatLabel}</span>
          </button>

          <button
            type="button"
            class={`secondary-pill quiet ${speed !== 1 ? "active" : ""}`}
            onClick={player.cycleSpeed}
            aria-label={`${t.speedLabel}: ${speed}x`}
          >
            <span>{speed}x</span>
          </button>
        </div>
      </div>

      <ActionSheet
        isOpen={menuOpen}
        title={t.moreActions}
        subtitle={currentTrack.title}
        closeLabel={t.cancel}
        onClose={() => setMenuOpen(false)}
        items={moreItems}
      />
    </div>
  );
}
