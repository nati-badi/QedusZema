import { useEffect, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";
import { haptic } from "../utils/haptics";

interface MiniPlayerProps {
  t: Strings;
  player: PlayerState;
  onExpand: () => void;
}

const DRAG_DEADZONE_PX = 8;
const DISMISS_X_PX = 84;
const DISMISS_Y_PX = 48;
const EXPAND_Y_PX = 36;
const FLICK_X_VELOCITY = 0.45; // px/ms
const FLICK_Y_VELOCITY = 0.4; // px/ms
const EXPAND_Y_VELOCITY = 0.35; // px/ms
const DISMISS_DURATION_MS = 200;

type DragAxis = "x" | "y" | null;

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

  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dismissing, setDismissing] = useState<"left" | "right" | "down" | null>(
    null
  );

  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    axis: DragAxis;
    captured: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const dismissTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setOffset({ x: 0, y: 0 });
    setDragging(false);
    setDismissing(null);
    gestureRef.current = null;
  }, [currentTrack?.versionId]);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  if (!currentTrack) return null;

  const progress =
    duration > 0
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  const triggerDismiss = (direction: "left" | "right" | "down") => {
    haptic("medium");
    setDragging(false);
    setDismissing(direction);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      player.dismiss();
    }, DISMISS_DURATION_MS);
  };

  const handlePointerDown = (e: PointerEvent) => {
    if (dismissing) return;
    if (!e.isPrimary) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    suppressClickRef.current = false;
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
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
      if (Math.abs(dx) >= Math.abs(dy)) {
        g.axis = "x";
      } else {
        g.axis = "y";
      }
      if (!g.captured) {
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          g.captured = true;
        } catch {
          // Ignore if capture is unavailable
        }
      }
      suppressClickRef.current = true;
      setDragging(true);
    }

    if (g.axis === "x") {
      setOffset({ x: dx, y: 0 });
    } else if (g.axis === "y") {
      const clampedY = dy < 0 ? Math.max(-120, dy * 0.78) : dy;
      setOffset({ x: 0, y: clampedY });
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
    const rawDy = e.clientY - g.startY;
    const dt = Math.max(1, performance.now() - g.startTime);

    if (g.axis === "x") {
      const vx = Math.abs(dx) / dt;
      if (Math.abs(dx) >= DISMISS_X_PX || (Math.abs(dx) >= 36 && vx >= FLICK_X_VELOCITY)) {
        triggerDismiss(dx < 0 ? "left" : "right");
        return;
      }
    } else if (g.axis === "y") {
      if (rawDy > 0) {
        const vy = rawDy / dt;
        if (rawDy >= DISMISS_Y_PX || (rawDy >= 24 && vy >= FLICK_Y_VELOCITY)) {
          triggerDismiss("down");
          return;
        }
      } else if (rawDy < 0) {
        const upDist = -rawDy;
        const vy = upDist / dt;
        if (upDist >= EXPAND_Y_PX || (upDist >= 20 && vy >= EXPAND_Y_VELOCITY)) {
          haptic("light");
          setDragging(false);
          setOffset({ x: 0, y: 0 });
          onExpand();
          return;
        }
      }
    }

    setDragging(false);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerCancel = (e: PointerEvent) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;
    setDragging(false);
    setOffset({ x: 0, y: 0 });
  };

  const handleClickCapture = (e: MouseEvent) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  let cardTransform: string | undefined;
  let cardOpacity: number | undefined;
  if (dismissing === "left") {
    cardTransform = "translate3d(-120%, 0, 0)";
    cardOpacity = 0;
  } else if (dismissing === "right") {
    cardTransform = "translate3d(120%, 0, 0)";
    cardOpacity = 0;
  } else if (dismissing === "down") {
    cardTransform = "translate3d(0, 120%, 0)";
    cardOpacity = 0;
  } else if (offset.x !== 0 || offset.y !== 0) {
    if (offset.y < 0 && offset.x === 0) {
      const upScale = 1 + Math.min(0.04, (-offset.y / 120) * 0.04);
      cardTransform = `translate3d(0, ${offset.y}px, 0) scale(${upScale.toFixed(4)})`;
    } else {
      cardTransform = `translate3d(${offset.x}px, ${offset.y}px, 0)`;
    }
    if (offset.x !== 0 || offset.y > 0) {
      const fadeRatio =
        offset.x !== 0 ? Math.abs(offset.x) / 180 : offset.y / 110;
      cardOpacity = Math.max(0.15, 1 - fadeRatio);
    }
  }

  return (
    <aside
      class="mini-player"
      aria-label={t.nowPlaying}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <div
        class={`mini-player-card ${dragging ? "is-dragging" : ""} ${dismissing ? "is-dismissing" : ""}`}
        style={
          cardTransform !== undefined
            ? { transform: cardTransform, opacity: cardOpacity }
            : undefined
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onClickCapture={handleClickCapture}
      >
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
              onClick={() => {
                haptic("light");
                player.togglePlayPause();
              }}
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
