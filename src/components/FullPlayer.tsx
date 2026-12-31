import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";
import { HoldSkipButton } from "./HoldSkipButton";
import { formatTime } from "./MiniPlayer";
import { useSheetSwipeDismiss } from "../hooks/useSheetSwipeDismiss";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";
import { QueueSheet } from "./QueueSheet";

const WAVE_BAR_COUNT = 36;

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
  queueOpen?: boolean;
  onQueueOpenChange?: (open: boolean) => void;
}

export function FullPlayer({
  t,
  player,
  isOpen,
  onClose,
  onOpenLyrics,
  embedded = false,
  queueOpen: controlledQueueOpen,
  onQueueOpenChange,
}: FullPlayerProps) {
  const [seekBadge, setSeekBadge] = useState<string | null>(null);
  const [draggingSeek, setDraggingSeek] = useState(false);
  const [internalQueueOpen, setInternalQueueOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const waveRef = useRef<HTMLDivElement | null>(null);

  const queueOpen = controlledQueueOpen ?? internalQueueOpen;
  const setQueueOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === "function" ? next(queueOpen) : next;
    if (onQueueOpenChange) {
      onQueueOpenChange(resolved);
    } else {
      setInternalQueueOpen(resolved);
    }
  };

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
    speed,
    queue,
    sleepTimerMode,
    sleepTimerRemainingSec,
  } = player;

  const sleepLabel =
    sleepTimerMode === "end-of-track"
      ? "End"
      : sleepTimerRemainingSec !== null
      ? formatTime(sleepTimerRemainingSec)
      : "Sleep";

  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const headIndex = duration > 0 ? Math.min(WAVE_BAR_COUNT - 1, Math.floor(progressRatio * WAVE_BAR_COUNT)) : -1;

  const seekFromClientX = (clientX: number) => {
    const el = waveRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    player.seekTo(ratio * duration);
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
          class={`full-player-header-pill full-player-close-btn ${player.loopStart !== null ? "active" : ""}`}
          onClick={player.toggleLoopPoint}
          aria-pressed={player.loopStart !== null}
          aria-label={
            player.loopStart === null
              ? "Set A-B loop start"
              : player.loopEnd === null
              ? "Set A-B loop end"
              : "Clear A-B loop"
          }
          title={
            player.loopStart === null
              ? "A–B Loop"
              : player.loopEnd === null
              ? `A ${formatTime(player.loopStart)} → Tap for B`
              : `${formatTime(player.loopStart)} – ${formatTime(player.loopEnd)}`
          }
        >
          {player.loopStart === null
            ? "A–B"
            : player.loopEnd === null
            ? "A →"
            : "A–B"}
        </button>

        <span class="full-player-heading">{t.nowPlaying}</span>

        <button
          type="button"
          class="sheet-icon-btn full-player-more-btn"
          onClick={() => setMoreOpen(true)}
          aria-label={t.playerMoreOptions}
          aria-haspopup="menu"
          aria-expanded={moreOpen}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="12" cy="5" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="12" cy="19" r="1.8" />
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
            {duration > 0 && player.loopStart !== null && (
              <>
                {player.loopEnd !== null && (
                  <div
                    class="waveform-loop-range"
                    aria-hidden="true"
                    style={{
                      left: `${Math.max(0, Math.min(100, (player.loopStart / duration) * 100))}%`,
                      width: `${Math.max(1, ((player.loopEnd - player.loopStart) / duration) * 100)}%`,
                    }}
                  />
                )}
                <div
                  class="waveform-loop-marker"
                  aria-hidden="true"
                  style={{
                    left: `${Math.max(0, Math.min(100, (player.loopStart / duration) * 100))}%`,
                  }}
                />
                {player.loopEnd !== null && (
                  <div
                    class="waveform-loop-marker"
                    aria-hidden="true"
                    style={{
                      left: `${Math.max(0, Math.min(100, (player.loopEnd / duration) * 100))}%`,
                    }}
                  />
                )}
              </>
            )}
            {waveBars.map((height, idx) => {
              const isHead = idx === headIndex;
              const isPlayed = headIndex >= 0 && idx < headIndex;
              const barPct = waveBars.length > 1 ? idx / (waveBars.length - 1) : 0;
              const barTime = duration > 0 ? barPct * duration : -1;
              const inLoop =
                duration > 0 &&
                player.loopStart !== null &&
                player.loopEnd !== null &&
                barTime >= player.loopStart &&
                barTime <= player.loopEnd;
              return (
                <span
                  key={idx}
                  class={`waveform-bar ${isPlayed ? "played" : ""} ${isHead ? "head" : ""} ${inLoop ? "in-loop" : ""}`}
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

        <div class="full-player-bottom-bar">
          <button
            type="button"
            class={`full-player-icon-btn ${repeatMode !== "off" ? "active" : ""}`}
            onClick={player.cycleRepeat}
            aria-label={repeatLabel}
            title={repeatLabel}
          >
            <svg
              width="21"
              height="21"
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
            {repeatMode === "one" && <span class="full-player-badge-mini">1</span>}
          </button>

          <button
            type="button"
            class="full-player-lyrics-pill"
            onClick={() => {
              onOpenLyrics(currentTrack.muzmurId, currentTrack.versionId);
              onClose();
            }}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              <line x1="8" y1="9" x2="16" y2="9" />
              <line x1="8" y1="13" x2="13" y2="13" />
            </svg>
            <span>{t.playerLyricsBtn}</span>
          </button>

          <button
            type="button"
            class={`full-player-icon-btn ${queueOpen ? "active" : ""}`}
            onClick={() => setQueueOpen((prev) => !prev)}
            disabled={queue.length <= 1}
            aria-expanded={queueOpen}
            aria-label="Up Next Queue"
            title="Up Next Queue"
          >
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
          </button>
        </div>

        {!embedded && (
          <QueueSheet
            t={t}
            player={player}
            isOpen={queueOpen}
            onClose={() => setQueueOpen(false)}
          />
        )}

        <ActionSheet
          isOpen={moreOpen}
          title={currentTrack.title}
          subtitle={currentTrack.versionLabel || undefined}
          closeLabel={t.done}
          onClose={() => setMoreOpen(false)}
          items={
            [
              {
                id: "auto-next",
                label: t.autoNext,
                detail: autoNext ? t.toggleOn : t.toggleOff,
                active: autoNext,
                icon: (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="5 4 15 12 5 20 5 4" />
                    <line x1="19" y1="5" x2="19" y2="19" />
                  </svg>
                ),
                onClick: player.toggleAutoNext,
              },
              {
                id: "speed",
                label: t.speedLabel,
                detail: `${speed}x`,
                active: speed !== 1,
                icon: (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                ),
                onClick: player.cycleSpeed,
              },
              {
                id: "sleep",
                label: "Sleep timer",
                detail: sleepTimerMode !== null ? sleepLabel : t.toggleOff,
                active: sleepTimerMode !== null,
                icon: (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                ),
                onClick: player.cycleSleepTimer,
              },
            ] satisfies ActionSheetItem[]
          }
        />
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
