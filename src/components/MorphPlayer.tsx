import { useEffect, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";
import { FullPlayer } from "./FullPlayer";
import { haptic } from "../utils/haptics";

interface MorphPlayerProps {
  t: Strings;
  player: PlayerState;
  isOpen: boolean;
  onExpand: () => void;
  onClose: () => void;
  onOpenLyrics: (muzmurId: string, versionId: string) => void;
}

const MINI_HEIGHT = 64;
const FULL_HEIGHT = 500;
const DRAG_DISTANCE = FULL_HEIGHT - MINI_HEIGHT;
const DRAG_DEADZONE_PX = 8;
const DISMISS_X_PX = 84;
const FLICK_VELOCITY = 0.38;

function isInteractiveSlider(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest('[role="slider"], input, textarea, select, [contenteditable="true"]')
  );
}

export function MorphPlayer({
  t,
  player,
  isOpen,
  onExpand,
  onClose,
  onOpenLyrics,
}: MorphPlayerProps) {
  const { currentTrack, isPlaying, isLoading, error, currentTime, duration, hasNext } =
    player;

  // 0 = mini player bar, 1 = full player sheet
  const [progress, setProgress] = useState(isOpen ? 1 : 0);
  const [dragging, setDragging] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const [dismissingX, setDismissingX] = useState<"left" | "right" | null>(null);

  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    startProgress: number;
    axis: "x" | "y" | null;
    captured: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  // Sync progress when isOpen changes programmatically (tap, back button, chevron)
  useEffect(() => {
    if (!dragging) {
      setProgress(isOpen ? 1 : 0);
    }
  }, [isOpen, dragging]);

  useEffect(() => {
    setOffsetX(0);
    setDismissingX(null);
    setDragging(false);
    gestureRef.current = null;
  }, [currentTrack?.versionId]);

  if (!currentTrack) return null;

  const trackProgressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const handlePointerDown = (e: PointerEvent) => {
    if (dismissingX) return;
    if (!e.isPrimary) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (isInteractiveSlider(e.target)) return;

    suppressClickRef.current = false;
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      startProgress: progress,
      axis: null,
      captured: false,
    };
  };

  const handlePointerMove = (e: PointerEvent) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.axis) {
      if (Math.hypot(dx, dy) < DRAG_DEADZONE_PX) return;
      // Horizontal dismiss only when collapsed in mini mode
      if (g.startProgress < 0.05 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        g.axis = "x";
      } else if (Math.abs(dy) >= Math.abs(dx)) {
        g.axis = "y";
      } else {
        return;
      }
      if (!g.captured) {
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          g.captured = true;
        } catch {
          // Ignore
        }
      }
      suppressClickRef.current = true;
      setDragging(true);
    }

    if (g.axis === "x") {
      setOffsetX(dx);
    } else if (g.axis === "y") {
      // Dragging up (dy < 0) increases progress; dragging down (dy > 0) decreases progress
      const next = Math.max(0, Math.min(1, g.startProgress - dy / DRAG_DISTANCE));
      setProgress(next);
    }
  };

  const handlePointerUp = (e: PointerEvent) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;

    if (g.captured) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    if (!g.axis) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    const dt = Math.max(1, performance.now() - g.startTime);

    if (g.axis === "x") {
      const vx = Math.abs(dx) / dt;
      if (Math.abs(dx) >= DISMISS_X_PX || (Math.abs(dx) >= 36 && vx >= FLICK_VELOCITY)) {
        haptic("medium");
        setDragging(false);
        setDismissingX(dx < 0 ? "left" : "right");
        window.setTimeout(() => {
          player.dismiss();
        }, 200);
        return;
      }
      setDragging(false);
      setOffsetX(0);
      return;
    }

    // Vertical morph release
    const vy = -dy / dt; // positive = flick up, negative = flick down
    const currentP = Math.max(0, Math.min(1, g.startProgress - dy / DRAG_DISTANCE));
    let shouldExpand = currentP >= 0.4;
    if (vy >= FLICK_VELOCITY) shouldExpand = true;
    else if (vy <= -FLICK_VELOCITY) shouldExpand = false;

    setDragging(false);
    setProgress(shouldExpand ? 1 : 0);
    if (shouldExpand && !isOpen) {
      haptic("light");
      onExpand();
    } else if (!shouldExpand && isOpen) {
      haptic("light");
      onClose();
    }
  };

  const handlePointerCancel = (e: PointerEvent) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;
    setDragging(false);
    setOffsetX(0);
    setProgress(isOpen ? 1 : 0);
  };

  const handleClickCapture = (e: MouseEvent) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Continuous geometry interpolation between Mini (0) and Full (1)
  const shellHeight = Math.round(MINI_HEIGHT + (FULL_HEIGHT - MINI_HEIGHT) * progress);
  const shellRadius = Math.round(14 + (28 - 14) * progress);
  const shellMaxWidth = Math.round(420 + (520 - 420) * progress);
  const shellBottomOffset = Math.round(80 - 68 * progress); // 80px -> 12px

  const miniOpacity = Math.max(0, 1 - progress * 3.2);
  const fullOpacity = Math.max(0, Math.min(1, (progress - 0.18) / 0.55));

  const xTransform =
    dismissingX === "left"
      ? "translate3d(-120%, 0, 0)"
      : dismissingX === "right"
      ? "translate3d(120%, 0, 0)"
      : offsetX !== 0
      ? `translate3d(${offsetX}px, 0, 0)`
      : undefined;

  return (
    <>
      {progress > 0.01 && (
        <div
          class={`morph-player-backdrop ${dragging ? "is-dragging" : ""}`}
          style={{
            opacity: progress,
            pointerEvents: progress > 0.5 ? "auto" : "none",
          }}
          onClick={() => onClose()}
          aria-hidden="true"
        />
      )}

      <aside
        class={`morph-player-wrap ${dragging ? "is-dragging" : ""}`}
        style={{
          bottom: `calc(${shellBottomOffset}px + env(safe-area-inset-bottom))`,
          zIndex: progress > 0.05 ? 52 : 30,
        }}
        aria-label={t.nowPlaying}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        <div
          class={`morph-player-shell ${dragging ? "is-dragging" : ""} ${
            dismissingX ? "is-dismissing" : ""
          }`}
          style={{
            height: `${shellHeight}px`,
            maxHeight: "calc(100dvh - 28px)",
            maxWidth: `${shellMaxWidth}px`,
            borderRadius: `${shellRadius}px`,
            transform: xTransform,
            opacity: dismissingX ? 0 : offsetX !== 0 ? Math.max(0.2, 1 - Math.abs(offsetX) / 180) : 1,
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onClickCapture={handleClickCapture}
        >
          {/* Mini bar layer (visible at progress ~ 0) */}
          {progress < 0.55 && (
            <div
              class="morph-mini-layer"
              style={{
                opacity: miniOpacity,
                pointerEvents: progress < 0.25 ? "auto" : "none",
              }}
            >
              <div class="mini-player-inner">
                <button
                  type="button"
                  class="mini-track-btn"
                  onClick={onExpand}
                  aria-label={t.openPlayer}
                >
                  <span class="mini-title">{currentTrack.title}</span>
                  {error && <span class="mini-sub mini-error">{t.audioError}</span>}
                </button>

                <div class="mini-controls">
                  <button
                    type="button"
                    class="mini-play-btn"
                    onClick={player.togglePlayPause}
                    aria-label={isPlaying ? t.pause : t.play}
                  >
                    {isLoading ? (
                      <span class="spinner" aria-hidden="true" />
                    ) : isPlaying ? (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <rect x="6" y="4" width="4" height="16" rx="1" />
                        <rect x="14" y="4" width="4" height="16" rx="1" />
                      </svg>
                    ) : (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M8 5.14v14l11-7-11-7z" />
                      </svg>
                    )}
                  </button>

                  {hasNext && (
                    <button
                      type="button"
                      class="mini-next-btn"
                      onClick={player.nextTrack}
                      aria-label={t.next}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M5 4l10 8-10 8V4zm12 0h2v16h-2V4z" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              <div class="mini-progress-track" aria-hidden="true">
                <div
                  class="mini-progress-fill"
                  style={{ width: `${trackProgressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Full player layer (morphs inside the exact same surface as it expands) */}
          {progress > 0.08 && (
            <div
              class="morph-full-layer"
              style={{
                opacity: fullOpacity,
                pointerEvents: progress > 0.5 ? "auto" : "none",
              }}
            >
              <FullPlayer
                t={t}
                player={player}
                isOpen={isOpen}
                onClose={onClose}
                onOpenLyrics={onOpenLyrics}
                embedded={true}
              />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
