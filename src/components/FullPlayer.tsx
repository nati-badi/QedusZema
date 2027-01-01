import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import { PLAYBACK_SPEEDS, type PlayerState } from "../hooks/usePlayer";
import { HoldSkipButton } from "./HoldSkipButton";
import { formatTime } from "./MiniPlayer";
import { useSheetSwipeDismiss } from "../hooks/useSheetSwipeDismiss";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";
import { QueueSheet } from "./QueueSheet";
import { haptic } from "../utils/haptics";

const SLEEP_PRESETS = [15, 30, 60] as const;
type PlayerModal = null | "more" | "speed" | "sleep";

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
  const [activeModal, setActiveModal] = useState<PlayerModal>(null);
  const [customSleepOpen, setCustomSleepOpen] = useState(false);
  const [customSleepMinutes, setCustomSleepMinutes] = useState("20");
  const waveRef = useRef<HTMLDivElement | null>(null);

  const closeAllModals = () => {
    setActiveModal(null);
    setCustomSleepOpen(false);
  };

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
    if (!isOpen) {
      setActiveModal(null);
      setCustomSleepOpen(false);
      return;
    }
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
    sleepTimerFinishTrack,
  } = player;

  const isCustomSleepActive =
    typeof sleepTimerMode === "number" &&
    !(SLEEP_PRESETS as readonly number[]).includes(sleepTimerMode);

  const sleepLabel =
    sleepTimerMode === "end-of-track"
      ? "End of track"
      : sleepTimerRemainingSec !== null
      ? formatTime(sleepTimerRemainingSec)
      : t.toggleOff;

  const sleepSubtitle =
    sleepTimerMode === "end-of-track"
      ? "Stops when this mezmur ends"
      : sleepTimerRemainingSec !== null
      ? `${formatTime(sleepTimerRemainingSec)} remaining`
      : undefined;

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
          onClick={() => setActiveModal("more")}
          aria-label={t.playerMoreOptions}
          aria-haspopup="menu"
          aria-expanded={activeModal !== null}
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
          isOpen={activeModal === "more"}
          title={currentTrack.title}
          subtitle={currentTrack.versionLabel || undefined}
          closeLabel={t.done}
          onClose={closeAllModals}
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
                onClick: () => setActiveModal("speed"),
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
                onClick: () => {
                  setCustomSleepOpen(false);
                  setActiveModal("sleep");
                },
              },
            ] satisfies ActionSheetItem[]
          }
        />

        <ActionSheet
          isOpen={activeModal === "speed"}
          title={t.speedLabel}
          closeLabel={t.done}
          onClose={closeAllModals}
        >
          <ul class="player-picker-list" role="radiogroup" aria-label={t.speedLabel}>
            {PLAYBACK_SPEEDS.map((opt) => {
              const isSelected = speed === opt;
              const label = Number.isInteger(opt) ? `${opt.toFixed(1)}x` : `${opt}x`;
              return (
                <li key={opt}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    class={`player-picker-row ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      haptic("light");
                      player.setPlaybackSpeed(opt);
                      closeAllModals();
                    }}
                  >
                    <span class="player-picker-label">
                      {label}
                      {opt === 1 && (
                        <span class="player-picker-tag">Default</span>
                      )}
                    </span>
                    {isSelected && (
                      <svg
                        class="player-picker-check"
                        width="19"
                        height="19"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </ActionSheet>

        <ActionSheet
          isOpen={activeModal === "sleep"}
          title="Sleep timer"
          subtitle={sleepSubtitle}
          closeLabel={t.done}
          onClose={closeAllModals}
        >
          <ul class="player-picker-list" role="radiogroup" aria-label="Sleep timer">
            <li>
              <button
                type="button"
                role="radio"
                aria-checked={sleepTimerMode === null}
                class={`player-picker-row ${sleepTimerMode === null ? "active" : ""}`}
                onClick={() => {
                  haptic("light");
                  player.setSleepTimer(null);
                  closeAllModals();
                }}
              >
                <span class="player-picker-label">Turn off</span>
                {sleepTimerMode === null && (
                  <svg
                    class="player-picker-check"
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            </li>

            {SLEEP_PRESETS.map((mins) => {
              const isSelected = sleepTimerMode === mins;
              return (
                <li key={mins}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    class={`player-picker-row ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      haptic("light");
                      player.setSleepTimer(mins);
                      closeAllModals();
                    }}
                  >
                    <span class="player-picker-label">{mins} minutes</span>
                    {isSelected && (
                      <svg
                        class="player-picker-check"
                        width="19"
                        height="19"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                </li>
              );
            })}

            <li>
              <button
                type="button"
                class={`player-picker-row ${isCustomSleepActive ? "active" : ""}`}
                aria-expanded={customSleepOpen}
                onClick={() => {
                  haptic("light");
                  if (isCustomSleepActive && typeof sleepTimerMode === "number") {
                    setCustomSleepMinutes(String(sleepTimerMode));
                  }
                  setCustomSleepOpen((prev) => !prev);
                }}
              >
                <span class="player-picker-label">Custom</span>
                <span class="player-picker-trail">
                  {isCustomSleepActive ? `${sleepTimerMode} min` : "Set"}
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points={customSleepOpen ? "6 9 12 15 18 9" : "9 6 15 12 9 18"} />
                  </svg>
                </span>
              </button>

              {customSleepOpen && (
                <form
                  class="player-picker-custom-panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = Number(customSleepMinutes);
                    if (Number.isFinite(parsed) && parsed >= 1) {
                      haptic("light");
                      player.setSleepTimer(parsed);
                      closeAllModals();
                    }
                  }}
                >
                  <div class="player-picker-custom-input-wrap">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={480}
                      class="player-picker-custom-input"
                      value={customSleepMinutes}
                      onInput={(e) =>
                        setCustomSleepMinutes(
                          (e.currentTarget as HTMLInputElement).value
                        )
                      }
                      aria-label="Custom sleep timer minutes"
                    />
                    <span class="player-picker-custom-unit">min</span>
                  </div>
                  <button
                    type="submit"
                    class="primary-btn player-picker-custom-submit"
                    disabled={
                      !Number.isFinite(Number(customSleepMinutes)) ||
                      Number(customSleepMinutes) < 1
                    }
                  >
                    Set
                  </button>
                </form>
              )}
            </li>
          </ul>

          <hr class="action-menu-divider" />

          <button
            type="button"
            role="switch"
            aria-checked={sleepTimerFinishTrack}
            class="player-picker-toggle-row"
            onClick={() => {
              haptic("light");
              player.toggleSleepTimerFinishTrack();
            }}
          >
            <span class="player-picker-label">Finish current track</span>
            <span
              class={`player-switch ${sleepTimerFinishTrack ? "on" : ""}`}
              aria-hidden="true"
            >
              <span class="player-switch-thumb" />
            </span>
          </button>
        </ActionSheet>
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
