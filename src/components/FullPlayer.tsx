import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";
import { HoldSkipButton } from "./HoldSkipButton";
import { formatTime } from "./MiniPlayer";
import { useSheetSwipeDismiss } from "../hooks/useSheetSwipeDismiss";

const WAVE_BAR_COUNT = 36;
const VOLUME_STEPS = 10;

function generateWaveform(seed: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < WAVE_BAR_COUNT; i++) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const rand = ((hash >>> 0) % 1000) / 1000;
    // Gentle arch envelope so ends taper subtly like a real track
    const pos = i / (WAVE_BAR_COUNT - 1);
    const envelope = 0.65 + 0.35 * Math.sin(pos * Math.PI);
    const h = Math.round((26 + rand * 74) * envelope);
    bars.push(Math.max(24, Math.min(100, h)));
  }
  return bars;
}

interface FullPlayerProps {
  t: Strings;
  player: PlayerState;
  isOpen: boolean;
  onClose: () => void;
  onOpenLyrics: (muzmurId: string, versionId: string) => void;
  embedded?: boolean;
}

export function FullPlayer({
  t,
  player,
  isOpen,
  onClose,
  embedded = false,
}: FullPlayerProps) {
  const [seekBadge, setSeekBadge] = useState<string | null>(null);
  const [draggingSeek, setDraggingSeek] = useState(false);
  const [draggingVol, setDraggingVol] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const volRef = useRef<HTMLDivElement | null>(null);

  const trackId = player.currentTrack?.versionId ?? "";
  const waveBars = useMemo(() => generateWaveform(trackId), [trackId]);
  const sheetSwipe = useSheetSwipeDismiss(
    isOpen && Boolean(player.currentTrack),
    onClose
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if ((!embedded && !isOpen) || !player.currentTrack) return null;

  const {
    currentTrack,
    isPlaying,
    isLoading,
    error,
    currentTime,
    duration,
    repeatMode,
    autoNext,
    shuffle,
    speed,
    volume,
    isMuted,
    queue,
    currentIndex,
    sleepTimerMode,
    sleepTimerRemainingSec,
  } = player;

  const sleepLabel =
    sleepTimerMode === "end-of-track"
      ? "End"
      : sleepTimerRemainingSec !== null
      ? formatTime(sleepTimerRemainingSec)
      : "Sleep";

  const effectiveVolume = isMuted ? 0 : volume;
  const activeVolSteps = Math.round(effectiveVolume * VOLUME_STEPS);
  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const headIndex = duration > 0 ? Math.min(WAVE_BAR_COUNT - 1, Math.floor(progressRatio * WAVE_BAR_COUNT)) : -1;

  const seekFromClientX = (clientX: number) => {
    const el = waveRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    player.seekTo(ratio * duration);
  };

  const volumeFromClientX = (clientX: number) => {
    const el = volRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const stepped = Math.round(ratio * VOLUME_STEPS) / VOLUME_STEPS;
    player.setVolume(stepped);
  };

  const repeatLabel =
    repeatMode === "one"
      ? t.repeatOne
      : repeatMode === "all"
      ? t.repeatAll
      : t.repeatOff;

  const innerContent = (
    <>
      <div class="sheet-grabber" aria-hidden="true" />
      <div class="full-player-header">
        <button
          type="button"
          class="sheet-icon-btn full-player-close-btn"
          onClick={embedded ? onClose : sheetSwipe.dismiss}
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
          class={`full-player-header-pill ${autoNext ? "active" : ""}`}
          onClick={player.toggleAutoNext}
          aria-pressed={autoNext}
          aria-label={t.autoNext}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="5 4 15 12 5 20 5 4" />
            <line x1="19" y1="5" x2="19" y2="19" />
          </svg>
          <span>{t.autoNext}</span>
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
          <div
            ref={waveRef}
            class={`waveform-slider ${duration <= 0 ? "disabled" : ""} ${draggingSeek ? "dragging" : ""}`}
            role="slider"
            tabIndex={duration > 0 ? 0 : -1}
            aria-label={t.seekBar}
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-disabled={duration <= 0}
            onPointerDown={(e) => {
              if (duration <= 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingSeek(true);
              seekFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingSeek) return;
              seekFromClientX(e.clientX);
            }}
            onPointerUp={() => setDraggingSeek(false)}
            onPointerCancel={() => setDraggingSeek(false)}
            onKeyDown={(e) => {
              if (duration <= 0) return;
              if (e.key === "ArrowRight") {
                e.preventDefault();
                player.seekBy(5);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                player.seekBy(-5);
              } else if (e.key === "Home") {
                e.preventDefault();
                player.seekTo(0);
              } else if (e.key === "End") {
                e.preventDefault();
                player.seekTo(duration);
              }
            }}
          >
            {waveBars.map((height, idx) => {
              const isHead = idx === headIndex;
              const isPlayed = headIndex >= 0 && idx < headIndex;
              return (
                <span
                  key={idx}
                  class={`waveform-bar ${isPlayed ? "played" : ""} ${isHead ? "head" : ""}`}
                  style={{ height: `${isHead ? 100 : height}%` }}
                  aria-hidden="true"
                />
              );
            })}
          </div>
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
            class={`secondary-pill quiet ${shuffle ? "active" : ""}`}
            onClick={player.toggleShuffle}
            aria-pressed={shuffle}
            aria-label="Shuffle"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="16 3 21 3 21 8" />
              <line x1="4" y1="20" x2="21" y2="3" />
              <polyline points="21 16 21 21 16 21" />
              <line x1="15" y1="15" x2="21" y2="21" />
              <line x1="4" y1="4" x2="9" y2="9" />
            </svg>
            <span>Shuffle</span>
          </button>

          <button
            type="button"
            class={`secondary-pill quiet ${speed !== 1 ? "active" : ""}`}
            onClick={player.cycleSpeed}
            aria-label={`${t.speedLabel}: ${speed}x`}
          >
            <span>{speed}x</span>
          </button>

          <button
            type="button"
            class={`secondary-pill quiet ${sleepTimerMode !== null ? "active" : ""}`}
            onClick={player.cycleSleepTimer}
            aria-label={`Sleep timer: ${sleepLabel}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
            <span>{sleepLabel}</span>
          </button>

          {queue.length > 1 && (
            <button
              type="button"
              class={`secondary-pill quiet ${queueOpen ? "active" : ""}`}
              onClick={() => setQueueOpen((prev) => !prev)}
              aria-expanded={queueOpen}
              aria-label="Up Next Queue"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
              <span>{queue.length}</span>
            </button>
          )}
        </div>

        {queueOpen && queue.length > 1 && (
          <div class="player-queue-panel" role="region" aria-label="Up Next">
            <div class="player-queue-header">
              <span>Up Next</span>
              <span class="player-queue-count">
                {currentIndex >= 0 ? `${currentIndex + 1} / ${queue.length}` : queue.length}
              </span>
            </div>
            <ul class="player-queue-list" role="list">
              {queue.map((track, idx) => {
                const isCurrent = idx === currentIndex;
                return (
                  <li key={`${track.versionId}-${idx}`}>
                    <button
                      type="button"
                      class={`player-queue-item ${isCurrent ? "active" : ""}`}
                      onClick={() => player.playFromQueue(idx)}
                      aria-current={isCurrent ? "true" : undefined}
                    >
                      <span class="player-queue-idx">{idx + 1}</span>
                      <span class="player-queue-title">
                        {track.title}
                        {track.versionLabel ? ` (${track.versionLabel})` : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div class="volume-row">
          <button
            type="button"
            class="volume-btn"
            onClick={player.toggleMute}
            aria-label={isMuted || volume === 0 ? t.unmute : t.mute}
          >
            {isMuted || volume === 0 ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : volume < 0.5 ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <div
            ref={volRef}
            class={`volume-steps ${draggingVol ? "dragging" : ""}`}
            role="slider"
            tabIndex={0}
            aria-label={t.volumeLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(effectiveVolume * 100)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingVol(true);
              volumeFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingVol) return;
              volumeFromClientX(e.clientX);
            }}
            onPointerUp={() => setDraggingVol(false)}
            onPointerCancel={() => setDraggingVol(false)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                e.preventDefault();
                player.setVolume(Math.min(1, Math.round((effectiveVolume + 0.1) * 10) / 10));
              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                player.setVolume(Math.max(0, Math.round((effectiveVolume - 0.1) * 10) / 10));
              }
            }}
          >
            {Array.from({ length: VOLUME_STEPS }, (_, i) => (
              <span
                key={i}
                class={`volume-step ${i < activeVolSteps ? "active" : ""}`}
                aria-hidden="true"
              />
            ))}
          </div>

          <span class="volume-pct" aria-hidden="true">
            {Math.round(effectiveVolume * 100)}%
          </span>
        </div>
    </>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <div
      class="player-backdrop full-player-backdrop"
      style={sheetSwipe.backdropStyle}
      role="dialog"
      aria-modal="true"
      aria-label={t.nowPlaying}
      onClick={(e) => {
        if (e.target === e.currentTarget) sheetSwipe.dismiss();
      }}
    >
      <div
        ref={sheetSwipe.sheetRef}
        class={`full-player-sheet ${sheetSwipe.sheetClassName}`}
        style={sheetSwipe.sheetStyle}
        onClickCapture={sheetSwipe.onClickCapture}
      >
        {innerContent}
      </div>
    </div>
  );
}
