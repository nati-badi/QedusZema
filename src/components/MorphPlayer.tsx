import { useEffect, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";
import { FullPlayer } from "./FullPlayer";
import { QueueSheet } from "./QueueSheet";
import { formatTime } from "./MiniPlayer";
import { haptic } from "../utils/haptics";
import { useBackButton } from "../hooks/useBackButton";

interface MorphPlayerProps {
  t: Strings;
  player: PlayerState;
  isOpen: boolean;
  bottomNavVisible?: boolean;
  onExpand: () => void;
  onClose: () => void;
  onOpenLyrics: (muzmurId: string, versionId: string) => void;
}

const MINI_HEIGHT = 58;
const FULL_HEIGHT = 424;
const DRAG_DISTANCE = FULL_HEIGHT - MINI_HEIGHT;
const RING_RADIUS = 16.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const DRAG_DEADZONE_PX = 8;
const DISMISS_X_PX = 64;
const FLICK_VELOCITY = 0.28;

function isInteractiveSlider(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      '[role="slider"], input, textarea, select, [contenteditable="true"], .queue-drag-handle'
    )
  );
}

function isScrolledQueueList(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const list = target.closest(".queue-sheet-list");
  return Boolean(list && list.scrollTop > 0);
}

export function MorphPlayer({
  t,
  player,
  isOpen,
  bottomNavVisible = true,
  onExpand,
  onClose,
  onOpenLyrics,
}: MorphPlayerProps) {
  const { currentTrack, isPlaying, isLoading, error, currentTime, duration, hasNext } =
    player;

  // 0 = mini player bar, 1 = medium player sheet, 2 = full-screen queue
  const [progress, setProgress] = useState(isOpen ? 1 : 0);
  const [queueOpen, setQueueOpen] = useState(false);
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

  // Sync progress when isOpen or queueOpen changes programmatically
  useEffect(() => {
    if (!dragging) {
      setProgress(isOpen ? (queueOpen ? 2 : 1) : 0);
    }
  }, [isOpen, queueOpen, dragging]);

  useEffect(() => {
    if (!isOpen && queueOpen) {
      setQueueOpen(false);
    }
  }, [isOpen, queueOpen]);

  useBackButton(
    isOpen && Boolean(currentTrack),
    () => {
      if (queueOpen) {
        setQueueOpen(false);
      } else {
        onClose();
      }
    },
    "full-player"
  );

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
    if (progress > 1.5 && isScrolledQueueList(e.target)) return;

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
      if (g.startProgress < 0.05 && Math.abs(dx) > Math.abs(dy)) {
        g.axis = "x";
      } else {
        // When in full-screen Queue (progress ~2) and dragging UP inside the list, let list scroll natively
        if (g.startProgress > 1.5 && dy < 0) {
          gestureRef.current = null;
          return;
        }
        g.axis = "y";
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
      const maxStage = player.queue.length > 1 ? 2 : 1;
      const queueSpan = Math.max(220, window.innerHeight - FULL_HEIGHT);
      const span = g.startProgress >= 1 && (g.startProgress > 1 || dy < 0) ? queueSpan : DRAG_DISTANCE;
      const next = Math.max(0, Math.min(maxStage, g.startProgress - dy / span));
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
      if (Math.abs(dx) >= DISMISS_X_PX || (Math.abs(dx) >= 24 && vx >= FLICK_VELOCITY)) {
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

    // Vertical 3-stage morph release: 0 (Mini) <-> 1 (Medium) <-> 2 (Queue)
    const avgVy = -dy / dt; // positive = flick up, negative = flick down
    const vy = Math.abs(g.velocityY) > Math.abs(avgVy) ? g.velocityY : avgVy;
    const maxStage = player.queue.length > 1 ? 2 : 1;
    const queueSpan = Math.max(220, window.innerHeight - FULL_HEIGHT);
    const span = g.startProgress >= 1 && (g.startProgress > 1 || dy < 0) ? queueSpan : DRAG_DISTANCE;
    const currentP = Math.max(0, Math.min(maxStage, g.startProgress - dy / span));

    let targetStage: 0 | 1 | 2;
    if (g.startProgress >= 1.5) {
      // Started in Queue (2)
      targetStage = currentP < 1.72 || vy <= -FLICK_VELOCITY ? 1 : 2;
    } else if (g.startProgress >= 0.5) {
      // Started in Medium (1)
      if (maxStage === 2 && (currentP > 1.24 || vy >= FLICK_VELOCITY)) {
        targetStage = 2;
      } else if (currentP < 0.72 || vy <= -FLICK_VELOCITY) {
        targetStage = 0;
      } else {
        targetStage = 1;
      }
    } else {
      // Started in Mini (0)
      targetStage = currentP >= 0.35 || vy >= FLICK_VELOCITY ? 1 : 0;
    }

    setDragging(false);
    setProgress(targetStage);

    if (targetStage === 2) {
      if (!queueOpen) haptic("light");
      if (!isOpen) onExpand();
      setQueueOpen(true);
    } else if (targetStage === 1) {
      if (!isOpen || queueOpen) haptic("light");
      setQueueOpen(false);
      if (!isOpen) onExpand();
    } else {
      if (isOpen) haptic("light");
      setQueueOpen(false);
      if (isOpen) onClose();
    }
  };

  const handlePointerCancel = (e: PointerEvent) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;
    setDragging(false);
    setOffsetX(0);
    setProgress(isOpen ? (queueOpen ? 2 : 1) : 0);
  };

  const handleClickCapture = (e: MouseEvent) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Continuous 3-stage geometry interpolation: Mini (0) -> Medium (1) -> Queue (2)
  const p1 = Math.min(1, progress);
  const p2 = Math.max(0, progress - 1);
  const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;

  const shellHeight =
    p2 > 0
      ? Math.round(FULL_HEIGHT + (viewportH - FULL_HEIGHT) * p2)
      : Math.round(MINI_HEIGHT + (FULL_HEIGHT - MINI_HEIGHT) * p1);
  const shellRadius = Math.round(29 - 1 * p1 - 28 * p2);
  const shellBottomOffset = bottomNavVisible
    ? Math.round(70 - 58 * p1 - 12 * p2)
    : Math.round(12 * (1 - p2));
  const shellSidePad = Math.round(12 * (1 - p2));

  const miniOpacity = Math.max(0, 1 - p1 * 3.2);
  const fullOpacity =
    Math.max(0, Math.min(1, (p1 - 0.18) / 0.55)) * Math.max(0, 1 - p2 * 2.2);
  const queueOpacity = Math.max(0, Math.min(1, (p2 - 0.12) / 0.55));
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
            opacity: Math.min(1, progress),
            pointerEvents: progress > 0.5 ? "auto" : "none",
          }}
          onClick={() => {
            if (queueOpen) setQueueOpen(false);
            else onClose();
          }}
          aria-hidden="true"
        />
      )}

      <aside
        class={`morph-player-wrap ${dragging ? "is-dragging" : ""}`}
        style={{
          bottom:
            p2 > 0.98
              ? "0px"
              : `calc(${shellBottomOffset}px + env(safe-area-inset-bottom) * ${(1 - p2).toFixed(3)})`,
          paddingLeft: `${shellSidePad}px`,
          paddingRight: `${shellSidePad}px`,
          zIndex: progress > 0.05 ? 52 : 30,
        }}
        aria-label={t.nowPlaying}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        <div
          class={`morph-player-shell ${progress > 0.35 ? "is-expanded" : ""} ${
            p2 > 0.5 ? "is-queue" : ""
          } ${dragging ? "is-dragging" : ""} ${dismissingX ? "is-dismissing" : ""}`}
          style={{
            height: `${shellHeight}px`,
            maxHeight: p2 > 0.01 ? "100dvh" : "calc(100dvh - 28px)",
            maxWidth: p2 > 0.01 ? "100%" : `${Math.round(420 + 100 * p1)}px`,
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
          {progress > 0.08 && progress < 1.88 && (
            <div
              class="morph-full-layer"
              style={{
                opacity: fullOpacity,
                pointerEvents: progress > 0.5 && progress < 1.45 ? "auto" : "none",
              }}
            >
              <FullPlayer
                t={t}
                player={player}
                isOpen={isOpen}
                onClose={onClose}
                onOpenLyrics={onOpenLyrics}
                embedded={true}
                queueOpen={queueOpen}
                onQueueOpenChange={setQueueOpen}
              />
            </div>
          )}

          {/* Full-screen Queue layer (morphs inside the exact same surface at progress 1 -> 2) */}
          {progress > 1.05 && (
            <div
              class="morph-queue-layer"
              style={{
                opacity: queueOpacity,
                pointerEvents: progress > 1.55 ? "auto" : "none",
              }}
            >
              <QueueSheet
                t={t}
                player={player}
                isOpen={queueOpen}
                onClose={() => setQueueOpen(false)}
              />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
