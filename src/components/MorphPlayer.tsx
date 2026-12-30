import { useEffect, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";
import { FullPlayer } from "./FullPlayer";
import { formatTime } from "./MiniPlayer";
import { haptic } from "../utils/haptics";
import { useBackButton } from "../hooks/useBackButton";

interface MorphPlayerProps {
  t: Strings;
  player: PlayerState;
  isOpen: boolean;
  onExpand: () => void;
  onClose: () => void;
  onOpenLyrics: (muzmurId: string, versionId: string) => void;
}

const MINI_HEIGHT = 58;
const FULL_HEIGHT = 500;
const DRAG_DISTANCE = FULL_HEIGHT - MINI_HEIGHT;
const RING_RADIUS = 16.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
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
    lastY: number;
    lastTime: number;
    velocityY: number;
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

  useBackButton(isOpen && Boolean(currentTrack), onClose, "full-player");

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
    const now = performance.now();
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: now,
      lastY: e.clientY,
      lastTime: now,
      velocityY: 0,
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
      const now = performance.now();
      const dt = now - g.lastTime;
      if (dt > 0) {
        // positive = moving up, negative = moving down
        g.velocityY = -(e.clientY - g.lastY) / dt;
        g.lastY = e.clientY;
        g.lastTime = now;
      }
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
    const avgVy = -dy / dt; // positive = flick up, negative = flick down
    const vy = Math.abs(g.velocityY) > Math.abs(avgVy) ? g.velocityY : avgVy;
    const currentP = Math.max(0, Math.min(1, g.startProgress - dy / DRAG_DISTANCE));
    // Symmetric thresholds: dragging ~30% from either end commits the transition
    let shouldExpand = g.startProgress >= 0.5 ? currentP > 0.72 : currentP >= 0.35;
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
  const shellRadius = Math.round(29 + (28 - 29) * progress);
  const shellMaxWidth = Math.round(420 + (520 - 420) * progress);
  const shellBottomOffset = Math.round(70 - 58 * progress); // 70px (12px above 58px nav) -> 12px

  const miniOpacity = Math.max(0, 1 - progress * 3.2);
  const fullOpacity = Math.max(0, Math.min(1, (progress - 0.18) / 0.55));
  const ringDashOffset = RING_CIRCUMFERENCE * (1 - trackProgressPct / 100);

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
          class={`morph-player-shell ${progress > 0.35 ? "is-expanded" : ""} ${
            dragging ? "is-dragging" : ""
          } ${dismissingX ? "is-dismissing" : ""}`}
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
              <button
                type="button"
                class="morph-mini-track"
                onClick={onExpand}
                aria-label={t.openPlayer}
              >
                <span
                  class={`morph-mini-badge ${isPlaying ? "is-playing" : ""}`}
                  aria-hidden="true"
                >
                  <svg width="15" height="15" viewBox="0 0 14 14" fill="currentColor">
                    <rect class="eq-bar eq-bar-1" x="1.5" y="5" width="2.4" height="5.5" rx="1.2" opacity="0.75" />
                    <rect class="eq-bar eq-bar-2" x="5.8" y="2" width="2.4" height="10" rx="1.2" />
                    <rect class="eq-bar eq-bar-3" x="10.1" y="4" width="2.4" height="7" rx="1.2" opacity="0.88" />
                  </svg>
                </span>

                <span class="morph-mini-meta">
                  <span class="morph-mini-title">{currentTrack.title}</span>
                  {error ? (
                    <span class="morph-mini-sub morph-mini-error">{t.audioError}</span>
                  ) : duration > 0 ? (
                    <span class="morph-mini-sub">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                  ) : null}
                </span>
              </button>

              <div class="morph-mini-controls">
                <button
                  type="button"
                  class="morph-mini-ring-btn"
                  onClick={player.togglePlayPause}
                  aria-label={isPlaying ? t.pause : t.play}
                >
                  <svg
                    class="morph-mini-ring"
                    width="38"
                    height="38"
                    viewBox="0 0 38 38"
                    aria-hidden="true"
                  >
                    <circle
                      class="morph-mini-ring-track"
                      cx="19"
                      cy="19"
                      r={RING_RADIUS}
                      fill="none"
                      stroke-width="2.2"
                    />
                    <circle
                      class="morph-mini-ring-fill"
                      cx="19"
                      cy="19"
                      r={RING_RADIUS}
                      fill="none"
                      stroke-width="2.2"
                      stroke-linecap="round"
                      stroke-dasharray={RING_CIRCUMFERENCE}
                      stroke-dashoffset={ringDashOffset}
                    />
                  </svg>
                  {isLoading ? (
                    <span class="spinner morph-mini-spinner" aria-hidden="true" />
                  ) : isPlaying ? (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="6" y="4" width="4" height="16" rx="1.2" />
                      <rect x="14" y="4" width="4" height="16" rx="1.2" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ marginLeft: "1.5px" }}>
                      <path d="M8 5.14v14l11-7-11-7z" />
                    </svg>
                  )}
                </button>

                {hasNext && (
                  <button
                    type="button"
                    class="morph-mini-next-btn"
                    onClick={player.nextTrack}
                    aria-label={t.next}
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M5 4l10 8-10 8V4zm12 0h2v16h-2V4z" />
                    </svg>
                  </button>
                )}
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
