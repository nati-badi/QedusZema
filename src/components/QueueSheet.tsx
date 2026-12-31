import { useEffect, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { PlayerState } from "../hooks/usePlayer";
import { formatTime } from "./MiniPlayer";
import { haptic } from "../utils/haptics";

interface QueueSheetProps {
  t: Strings;
  player: PlayerState;
  isOpen: boolean;
  onClose: () => void;
}

export function QueueSheet({ t, player, isOpen, onClose }: QueueSheetProps) {
  const activeItemRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  // Row reorder drag state
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragStateRef = useRef<{
    pointerId: number;
    currentIdx: number;
    anchorY: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const id = window.requestAnimationFrame(() => {
      activeItemRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [isOpen]);

  if (!player.currentTrack) return null;

  const {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    repeatMode,
    shuffle,
    queue,
    currentIndex,
  } = player;

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const scrollToCurrent = () => {
    activeItemRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  const handleDragStart = (idx: number, e: PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      currentIdx: idx,
      anchorY: e.clientY,
    };
    setDraggingIdx(idx);
    setDragOffsetY(0);
    haptic("light");
  };

  const handleDragMove = (e: PointerEvent) => {
    const drag = dragStateRef.current;
    const listEl = listRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !listEl) return;
    e.stopPropagation();

    const rows = Array.from(listEl.children) as HTMLElement[];
    const currentRow = rows[drag.currentIdx];
    const currentRect = currentRow?.getBoundingClientRect();
    let targetIdx = drag.currentIdx;

    for (let i = 0; i < rows.length; i++) {
      const rect = rows[i].getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (e.clientY < midY) {
        targetIdx = i;
        break;
      }
      targetIdx = i;
    }

    if (targetIdx !== drag.currentIdx && currentRect) {
      const targetRect = rows[targetIdx]?.getBoundingClientRect();
      if (targetRect) {
        drag.anchorY += targetRect.top - currentRect.top;
      }
      player.reorderQueue(drag.currentIdx, targetIdx);
      drag.currentIdx = targetIdx;
      setDraggingIdx(targetIdx);
      haptic("light");
    }

    setDragOffsetY(e.clientY - drag.anchorY);
  };

  const handleDragEnd = (e: PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragStateRef.current = null;
    setDraggingIdx(null);
    setDragOffsetY(0);
  };

  return (
    <div class="queue-embedded">
      {/* Top mini now-playing bar */}
      <div class="queue-now-bar">
        <div class="queue-now-emblem" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </div>
        <div class="queue-now-info">
          <span class="queue-now-title">{currentTrack.title}</span>
          <span class="queue-now-sub">
            {currentTrack.versionLabel
              ? `${currentTrack.versionLabel} · ${formatTime(duration)}`
              : formatTime(duration)}
          </span>
        </div>
        <button
          type="button"
          class="queue-now-play-btn"
          onClick={player.togglePlayPause}
          aria-label={isPlaying ? t.pause : t.play}
        >
          {isLoading ? (
            <span class="spinner" aria-hidden="true" />
          ) : isPlaying ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="6" y="4" width="4" height="16" rx="1.2" />
              <rect x="14" y="4" width="4" height="16" rx="1.2" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.14v14l11-7-11-7z" />
            </svg>
          )}
        </button>
        <div class="queue-now-progress" aria-hidden="true">
          <div class="queue-now-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div class="queue-sheet-surface">
        <button
          type="button"
          class="queue-sheet-grabber-btn"
          onClick={onClose}
          aria-label={t.closePlayer}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        <div class="queue-sheet-header">
          <h3 class="queue-sheet-title">Queue</h3>

          <div class="queue-sheet-actions">
            <button
              type="button"
              class="sheet-icon-btn"
              onClick={scrollToCurrent}
              aria-label="Scroll to current track"
              title="Scroll to current track"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                <circle cx="12" cy="12" r="2.5" />
              </svg>
            </button>
          </div>
        </div>

        <ul ref={listRef} class="queue-sheet-list" role="list">
          {queue.map((track, idx) => {
            const isCurrent = idx === currentIndex;
            const isDragging = idx === draggingIdx;
            return (
              <li
                key={track.versionId}
                style={isDragging ? { position: "relative", zIndex: 20 } : undefined}
              >
                <div
                  ref={isCurrent ? activeItemRef : undefined}
                  class={`queue-sheet-row ${isCurrent ? "active" : ""} ${isDragging ? "dragging" : ""}`}
                  style={
                    isDragging
                      ? {
                          transform: `translate3d(0, ${dragOffsetY.toFixed(1)}px, 0) scale(1.025)`,
                        }
                      : undefined
                  }
                >
                  <button
                    type="button"
                    class="queue-sheet-row-main"
                    onClick={() => player.playFromQueue(idx)}
                    aria-current={isCurrent ? "true" : undefined}
                  >
                    <span class="queue-sheet-row-indicator" aria-hidden="true">
                      {isCurrent && isPlaying ? (
                        <svg width="16" height="16" viewBox="0 0 14 14" fill="currentColor">
                          <rect class="eq-bar eq-bar-1" x="1.5" y="5" width="2.4" height="5.5" rx="1.2" />
                          <rect class="eq-bar eq-bar-2" x="5.8" y="2" width="2.4" height="10" rx="1.2" />
                          <rect class="eq-bar eq-bar-3" x="10.1" y="4" width="2.4" height="7" rx="1.2" />
                        </svg>
                      ) : (
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M9 18V5l12-2v13" />
                          <circle cx="6" cy="18" r="3" />
                          <circle cx="18" cy="16" r="3" />
                        </svg>
                      )}
                    </span>
                    <span class="queue-sheet-row-text">
                      <span class="queue-sheet-row-title">{track.title}</span>
                      {track.versionLabel && (
                        <span class="queue-sheet-row-sub">{track.versionLabel}</span>
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    class="queue-drag-handle"
                    aria-label={`Reorder ${track.title}`}
                    onPointerDown={(e) => handleDragStart(idx, e)}
                    onPointerMove={handleDragMove}
                    onPointerUp={handleDragEnd}
                    onPointerCancel={handleDragEnd}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                      <line x1="5" y1="9" x2="19" y2="9" />
                      <line x1="5" y1="15" x2="19" y2="15" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Bottom 3-pill mode bar: Repeat 1 | Repeat All | Shuffle */}
        <div class="queue-sheet-modes" role="group" aria-label="Playback modes">
          <button
            type="button"
            class={`queue-mode-pill ${repeatMode === "one" ? "active" : ""}`}
            onClick={() =>
              player.setRepeatMode(repeatMode === "one" ? "off" : "one")
            }
            aria-pressed={repeatMode === "one"}
            aria-label={t.repeatOne}
            title={t.repeatOne}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M17 2l4 4-4 4" />
              <path d="M3 11V9a4 4 0 0 1 4-4h14" />
              <path d="M7 22l-4-4 4-4" />
              <path d="M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
            <span class="queue-mode-one">1</span>
          </button>

          <button
            type="button"
            class={`queue-mode-pill ${repeatMode === "all" ? "active" : ""}`}
            onClick={() =>
              player.setRepeatMode(repeatMode === "all" ? "off" : "all")
            }
            aria-pressed={repeatMode === "all"}
            aria-label={t.repeatAll}
            title={t.repeatAll}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M17 2l4 4-4 4" />
              <path d="M3 11V9a4 4 0 0 1 4-4h14" />
              <path d="M7 22l-4-4 4-4" />
              <path d="M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
          </button>

          <button
            type="button"
            class={`queue-mode-pill ${shuffle ? "active" : ""}`}
            onClick={player.toggleShuffle}
            aria-pressed={shuffle}
            aria-label="Shuffle"
            title="Shuffle"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="16 3 21 3 21 8" />
              <line x1="4" y1="20" x2="21" y2="3" />
              <polyline points="21 16 21 21 16 21" />
              <line x1="15" y1="15" x2="21" y2="21" />
              <line x1="4" y1="4" x2="9" y2="9" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
