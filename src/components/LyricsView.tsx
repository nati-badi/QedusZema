import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Muzmur, MuzmurVersion, SyncedLyricCue } from "../types";
import type { Strings } from "../i18n";
import type { DownloadsState } from "../hooks/useDownloads";
import { getVersions } from "../utils/muzmur";
import { findActiveCueIndex, splitLyricWords } from "../utils/syncedLyrics";
import { buildSyncShareUrl } from "../utils/syncShare";
import { TopBar } from "./TopBar";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";
import { SyncLyricsRecorder } from "./SyncLyricsRecorder";
import { TextSizeControl } from "./TextSizeControl";
import { normalizeAmharicForSearch } from "../utils/amharic";
import { confirmAction } from "./ConfirmDialog";

interface LyricsViewProps {
  t: Strings;
  muzmur: Muzmur;
  activeVersionId: string | null;
  onSelectVersion: (versionId: string) => void;
  onBack?: () => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  currentPlayingVersionId: string | null;
  isPlaying: boolean;
  currentTime?: number;
  onSeekTo?: (time: number) => void;
  onPlayVersion: (muzmur: Muzmur, version: MuzmurVersion) => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenAddToPlaylist: (muzmur: Muzmur, version: MuzmurVersion) => void;
  downloads?: DownloadsState;
  onEdit?: () => void;
  onDeleteVersion?: (versionId: string) => void;
  onDelete?: () => Promise<void>;
  deleting?: boolean;
  deleteError?: string | null;
  onPrevMuzmur?: () => void;
  onNextMuzmur?: () => void;
  onSaveSyncedLyrics?: (versionId: string, cues: SyncedLyricCue[] | null) => void;
}

const MIN_FONT = 15;
const MAX_FONT = 28;

/**
 * Renders a lyric line with repeat marks like /2/ or /4/ styled small in the red accent.
 */
function renderLineWithRepeats(line: string) {
  const parts = line.split(/(\/\s*\d+\s*\/)/g);
  return parts.map((part, i) => {
    if (/^\/\s*\d+\s*\/$/.test(part)) {
      return (
        <span key={i} class="repeat-mark">
          {part}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function renderLineWithWordSync(line: string, activeWordIndex: number) {
  const words = splitLyricWords(line);
  return words.map((word, wi) => {
    const isRepeat = /^\/\s*\d+\s*\/$/.test(word);
    const cls = isRepeat
      ? "repeat-mark"
      : wi <= activeWordIndex
      ? "lyric-char-sung"
      : "lyric-char-upcoming";
    return (
      <span key={wi} class={cls}>
        {word}
        {wi < words.length - 1 ? " " : ""}
      </span>
    );
  });
}

export function LyricsView({
  t,
  muzmur,
  activeVersionId,
  onSelectVersion,
  onBack,
  fontSize,
  onFontSizeChange,
  currentPlayingVersionId,
  isPlaying,
  currentTime = 0,
  onSeekTo,
  onPlayVersion,
  isFavorite,
  onToggleFavorite,
  onOpenAddToPlaylist,
  downloads,
  onEdit,
  onDeleteVersion,
  onDelete,
  deleting,
  deleteError,
  onPrevMuzmur,
  onNextMuzmur,
  onSaveSyncedLyrics,
}: LyricsViewProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [syncCopied, setSyncCopied] = useState(false);
  const [syncRecorderOpen, setSyncRecorderOpen] = useState(false);
  const [autoScrollPaused, setAutoScrollPaused] = useState(false);
  const [pinchFontBadge, setPinchFontBadge] = useState<number | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lineRefs = useRef<Map<number, HTMLParagraphElement>>(new Map());
  const programmaticScrollUntilRef = useRef<number>(0);
  const pinchActiveRef = useRef(false);
  const fontSizeRef = useRef(fontSize);
  fontSizeRef.current = fontSize;
  const onFontSizeChangeRef = useRef(onFontSizeChange);
  onFontSizeChangeRef.current = onFontSizeChange;
  const badgeTimerRef = useRef<number | null>(null);

  // Pinch-to-zoom font size on lyrics page
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;

    let startDist = 0;
    let startSize = fontSizeRef.current;
    let lastAppliedSize = fontSizeRef.current;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        touchStartRef.current = null;
        pinchActiveRef.current = true;
        startDist = Math.max(10, getTouchDist(e.touches[0], e.touches[1]));
        startSize = fontSizeRef.current;
        lastAppliedSize = startSize;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinchActiveRef.current || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const scale = dist / startDist;
      const nextSize = Math.round(
        Math.min(MAX_FONT, Math.max(MIN_FONT, startSize * scale))
      );
      if (nextSize !== lastAppliedSize) {
        lastAppliedSize = nextSize;
        onFontSizeChangeRef.current(nextSize);
        setPinchFontBadge(nextSize);
        if (badgeTimerRef.current !== null) {
          window.clearTimeout(badgeTimerRef.current);
        }
        badgeTimerRef.current = window.setTimeout(() => {
          badgeTimerRef.current = null;
          setPinchFontBadge(null);
        }, 900);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        pinchActiveRef.current = false;
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      if (badgeTimerRef.current !== null) {
        window.clearTimeout(badgeTimerRef.current);
      }
    };
  }, []);

  // Keep screen awake while viewing lyrics (Wake Lock API)
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };

    const requestLock = async () => {
      if (!nav.wakeLock || document.visibilityState !== "visible") return;
      try {
        const lock = await nav.wakeLock.request("screen");
        if (cancelled) {
          void lock.release();
        } else {
          sentinel = lock;
        }
      } catch {
        // Ignore unsupported or battery-saver denials
      }
    };

    void requestLock();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void requestLock();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (sentinel) void sentinel.release().catch(() => {});
    };
  }, []);

  const versions = getVersions(muzmur);
  const activeVersion =
    (activeVersionId ? versions.find((v) => v.id === activeVersionId) : null) ??
    versions[0];
  const hasMultipleVersions = versions.length > 1;
  const isThisTrackCurrent = currentPlayingVersionId === activeVersion.id;
  const thisTrackPlaying = isThisTrackCurrent && isPlaying;

  const syncedCues = useMemo(() => {
    const raw = activeVersion.syncedLyrics;
    return raw && raw.length > 0 ? raw : null;
  }, [activeVersion.syncedLyrics]);

  const lineFirstCueTime = useMemo(() => {
    const map = new Map<number, number>();
    if (!syncedCues) return map;
    for (const cue of syncedCues) {
      if (cue.lineIndex >= 0 && !map.has(cue.lineIndex)) {
        map.set(cue.lineIndex, cue.time);
      }
    }
    return map;
  }, [syncedCues]);

  const isSyncHighlightActive = Boolean(syncedCues && isThisTrackCurrent);
  const activeCueIndex = useMemo(() => {
    if (!isSyncHighlightActive || !syncedCues) return -1;
    return findActiveCueIndex(syncedCues, currentTime);
  }, [isSyncHighlightActive, syncedCues, currentTime]);

  const activeCue =
    activeCueIndex >= 0 && syncedCues ? syncedCues[activeCueIndex] : null;
  const activeLineIndex = activeCue ? activeCue.lineIndex : -1;
  const activeWordIndex = activeCue?.wordIndex;

  // Reset auto-scroll pause when switching version or song
  useEffect(() => {
    setAutoScrollPaused(false);
  }, [muzmur.id, activeVersion.id]);

  // Detect manual user scroll to temporarily pause auto-scroll
  useEffect(() => {
    if (!isSyncHighlightActive || !isPlaying) return;
    const markManualScroll = () => {
      if (performance.now() < programmaticScrollUntilRef.current) return;
      setAutoScrollPaused(true);
    };
    window.addEventListener("wheel", markManualScroll, { passive: true });
    window.addEventListener("touchmove", markManualScroll, { passive: true });
    return () => {
      window.removeEventListener("wheel", markManualScroll);
      window.removeEventListener("touchmove", markManualScroll);
    };
  }, [isSyncHighlightActive, isPlaying]);

  // Smoothly auto-scroll active lyric line into center of viewport
  useEffect(() => {
    if (!isSyncHighlightActive || !isPlaying || autoScrollPaused) return;
    if (activeLineIndex < 0) return;
    const el = lineRefs.current.get(activeLineIndex);
    if (!el) return;
    programmaticScrollUntilRef.current = performance.now() + 700;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeLineIndex, isSyncHighlightActive, isPlaying, autoScrollPaused]);

  const handleFollowLyrics = () => {
    setAutoScrollPaused(false);
    if (activeLineIndex >= 0) {
      const el = lineRefs.current.get(activeLineIndex);
      if (el) {
        programmaticScrollUntilRef.current = performance.now() + 700;
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  };

  const handleTapSyncedLine = (lineIndex: number) => {
    if (!syncedCues || !activeVersion.audio) return;
    const targetTime = lineFirstCueTime.get(lineIndex);
    if (targetTime === undefined) return;
    setAutoScrollPaused(false);
    if (isThisTrackCurrent && onSeekTo) {
      onSeekTo(targetTime);
      if (!isPlaying) {
        onPlayVersion(muzmur, activeVersion);
      }
    } else {
      onPlayVersion(muzmur, activeVersion);
      if (onSeekTo) {
        window.setTimeout(() => onSeekTo(targetTime), 180);
      }
    }
  };

  const getLineSyncClass = (lineIndex: number): string => {
    if (!isSyncHighlightActive) {
      return syncedCues && lineFirstCueTime.has(lineIndex) ? "sync-tappable" : "";
    }
    const base = lineFirstCueTime.has(lineIndex) ? "sync-tappable " : "";
    if (activeLineIndex < 0) return `${base}sync-upcoming`;
    if (lineIndex === activeLineIndex) return `${base}sync-active`;
    const dist = Math.abs(lineIndex - activeLineIndex);
    const proximity = dist === 1 ? "sync-near" : "sync-far";
    if (lineIndex < activeLineIndex) return `${base}sync-past ${proximity}`;
    return `${base}sync-upcoming ${proximity}`;
  };

  const dlItem = { id: activeVersion.id, audio: activeVersion.audio };
  const isDl = downloads ? downloads.isDownloaded(dlItem) : false;
  const activeDl = downloads ? downloads.activeDownloads[activeVersion.id] : undefined;

  const handleShareLyrics = async () => {
    const parts: string[] = [muzmur.title];
    if (activeVersion.refrain.length > 0) {
      parts.push("", ...activeVersion.refrain);
    }
    for (const verse of activeVersion.verses) {
      parts.push("", "አዝ፡-", ...verse);
    }
    if (activeVersion.translation && activeVersion.translation.length > 0) {
      parts.push("", "--- ትርጉም ---", ...activeVersion.translation);
    }
    const text = parts.join("\n");

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: muzmur.title, text });
        setMenuOpen(false);
        return;
      } catch {
        // Fall through to clipboard if user cancelled or share unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleShareSync = async () => {
    if (!syncedCues || syncedCues.length === 0) return;
    const url = buildSyncShareUrl({
      muzmurId: muzmur.id,
      versionId: activeVersion.id,
      cues: syncedCues,
    });
    if (!url) return;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${muzmur.title} — ${t.syncedLyricsBadge}`,
          url,
        });
        setMenuOpen(false);
        return;
      } catch {
        // Fall through to clipboard if cancelled or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setSyncCopied(true);
      window.setTimeout(() => setSyncCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const menuItems: ActionSheetItem[] = [
    {
      id: "share",
      label: copied ? t.copiedLyrics : t.shareLyrics,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
      ),
      onClick: () => {
        void handleShareLyrics();
      },
    },
    {
      id: "playlist",
      label: t.addToPlaylist,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      ),
      onClick: () => {
        setMenuOpen(false);
        onOpenAddToPlaylist(muzmur, activeVersion);
      },
    },
  ];

  const hasSyncedCues = Boolean(syncedCues && syncedCues.length > 0);

  if (activeVersion.audio && onSaveSyncedLyrics) {
    menuItems.push({
      id: "sync-lyrics",
      label: t.syncLyricsAction,
      detail: hasSyncedCues ? t.syncedLyricsBadge : undefined,
      active: hasSyncedCues,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15 14" />
        </svg>
      ),
      onClick: () => {
        setMenuOpen(false);
        setSyncRecorderOpen(true);
      },
    });
  }

  if (hasSyncedCues) {
    menuItems.push({
      id: "share-sync",
      label: syncCopied ? t.copiedSyncLink : t.shareSync,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      ),
      onClick: () => {
        void handleShareSync();
      },
    });
  }

  if (downloads && activeVersion.audio) {
    menuItems.push({
      id: "download",
      label: activeDl
        ? t.downloading(Math.round(activeDl.progress * 100))
        : isDl
        ? t.removeDownload
        : t.download,
      detail: isDl ? t.downloaded : undefined,
      active: isDl,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      ),
      onClick: () => {
        if (activeDl) {
          downloads.cancelDownload(activeVersion.id);
        } else if (isDl) {
          void downloads.deleteDownload(dlItem);
        } else {
          void downloads.downloadItem(dlItem);
        }
      },
    });
  }

  if (onEdit) {
    menuItems.push({
      id: "edit",
      label: t.editMuzmur,
      disabled: deleting,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      ),
      onClick: () => {
        setMenuOpen(false);
        onEdit();
      },
    });
  }

  const dangerItems: ActionSheetItem[] = [];
  if (hasMultipleVersions && onDeleteVersion) {
    dangerItems.push({
      id: "delete-version",
      label: t.deleteThisVersion,
      disabled: deleting,
      danger: true,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
        </svg>
      ),
      onClick: () => {
        setMenuOpen(false);
        const verLabel = activeVersion.label || activeVersion.title || muzmur.title;
        void confirmAction({
          message: t.confirmDeleteVersion(verLabel, muzmur.title),
          confirmLabel: t.delete,
          danger: true,
        }).then((ok) => {
          if (ok) onDeleteVersion(activeVersion.id);
        });
      },
    });
  }
  if (onDelete) {
    dangerItems.push({
      id: "delete",
      label: deleting ? t.deletingMuzmur : t.deleteMuzmur,
      disabled: deleting,
      danger: true,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
        </svg>
      ),
      onClick: () => {
        setMenuOpen(false);
        void confirmAction({
          message: t.confirmDeleteMuzmur(muzmur.title),
          confirmLabel: t.delete,
          danger: true,
        }).then((ok) => {
          if (ok) void onDelete();
        });
      },
    });
  }

  return (
    <>
      {onBack && (
        <TopBar
          t={t}
          showBack={true}
          onBack={onBack}
          rightActions={
            <>
              <button
                type="button"
                class={`top-bar-icon-btn ${isFavorite ? "fav-active" : ""}`}
                onClick={onToggleFavorite}
                aria-pressed={isFavorite}
                aria-label={isFavorite ? t.favoriteRemove : t.favoriteAdd}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill={isFavorite ? "currentColor" : "none"}
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </button>
              <button
                type="button"
                class="top-bar-icon-btn"
                onClick={() => setMenuOpen(true)}
                aria-label={t.moreActions}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="5" cy="12" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="19" cy="12" r="2" />
                </svg>
              </button>
            </>
          }
        />
      )}

      <main
        ref={mainRef}
        class="page-container lyrics-page"
        onTouchStart={(e) => {
          if (e.touches.length === 1 && !pinchActiveRef.current) {
            touchStartRef.current = {
              x: e.touches[0].clientX,
              y: e.touches[0].clientY,
            };
          } else {
            touchStartRef.current = null;
          }
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          if (pinchActiveRef.current || !start || e.changedTouches.length !== 1) {
            return;
          }
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            if (dx < 0 && onNextMuzmur) {
              onNextMuzmur();
            } else if (dx > 0 && onPrevMuzmur) {
              onPrevMuzmur();
            }
          }
        }}
      >
        {pinchFontBadge !== null && (
          <div class="pinch-font-badge" role="status" aria-live="polite">
            {pinchFontBadge}px
          </div>
        )}
        <div class="lyrics-header compact">
          <div class="lyrics-header-main">
            <h2 class="lyrics-title">{muzmur.title}</h2>

            {hasMultipleVersions && (
              <div
                class="version-tabs"
                role="tablist"
                aria-label={t.versionsLabel}
              >
                {versions.map((v) => {
                  const selected = v.id === activeVersion.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      class={`version-tab ${selected ? "active" : ""}`}
                      onClick={() => onSelectVersion(v.id)}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div class="lyrics-meta">
              {activeVersion.melody && (
                <span class="melody-badge">
                  {t.melodyLabel}: {activeVersion.melody}
                </span>
              )}
              {activeVersion.audio && (
                <button
                  type="button"
                  class={`lyrics-play-btn ${thisTrackPlaying ? "playing" : ""}`}
                  onClick={() => onPlayVersion(muzmur, activeVersion)}
                  aria-label={thisTrackPlaying ? t.pause : t.play}
                >
                  {thisTrackPlaying ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M8 5.14v14l11-7-11-7z" />
                    </svg>
                  )}
                  <span>{thisTrackPlaying ? t.pause : t.play}</span>
                </button>
              )}
              {syncedCues && activeVersion.audio && (
                <span class={`synced-badge ${isSyncHighlightActive ? "active" : ""}`}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M4 12h2" />
                    <path d="M10 8v8" />
                    <path d="M14 5v14" />
                    <path d="M18 9v6" />
                  </svg>
                  <span>{t.syncedLyricsBadge}</span>
                </span>
              )}
            </div>

            {deleteError && (
              <p class="field-error" role="alert">
                {deleteError}
              </p>
            )}
          </div>
        </div>

        <div role={hasMultipleVersions ? "tabpanel" : undefined}>
          <article
            class={`lyrics-body ${isSyncHighlightActive ? "lyrics-synced-active" : ""} ${isSyncHighlightActive && autoScrollPaused ? "lyrics-sync-browsing" : ""}`}
            style={{ fontSize: `${fontSize}px` }}
          >
            {hasMultipleVersions &&
              activeVersion.title &&
              normalizeAmharicForSearch(activeVersion.title) !==
                normalizeAmharicForSearch(muzmur.title) && (
                <p class="lyrics-version-title">{activeVersion.title}</p>
              )}

            {activeVersion.refrain.length > 0 && (
              <section class="stanza refrain">
                {activeVersion.refrain.map((line, i) => {
                  const flatIndex = i;
                  const canSeek = Boolean(syncedCues && activeVersion.audio && lineFirstCueTime.has(flatIndex));
                  return (
                    <p
                      key={i}
                      ref={(el) => {
                        if (el) lineRefs.current.set(flatIndex, el);
                        else lineRefs.current.delete(flatIndex);
                      }}
                      class={`lyric-line ${getLineSyncClass(flatIndex)}`}
                      onClick={canSeek ? () => handleTapSyncedLine(flatIndex) : undefined}
                    >
                      {isSyncHighlightActive &&
                      activeLineIndex === flatIndex &&
                      activeWordIndex !== undefined
                        ? renderLineWithWordSync(line, activeWordIndex)
                        : renderLineWithRepeats(line)}
                    </p>
                  );
                })}
              </section>
            )}

            {(() => {
              let runningIndex = activeVersion.refrain.length;
              return activeVersion.verses.map((verse, vIdx) => {
                const startIdx = runningIndex;
                runningIndex += verse.length;
                return (
                  <section key={vIdx} class="stanza verse">
                    <p class="verse-marker">አዝ፡-</p>
                    {verse.map((line, lIdx) => {
                      const flatIndex = startIdx + lIdx;
                      const canSeek = Boolean(syncedCues && activeVersion.audio && lineFirstCueTime.has(flatIndex));
                      return (
                        <p
                          key={lIdx}
                          ref={(el) => {
                            if (el) lineRefs.current.set(flatIndex, el);
                            else lineRefs.current.delete(flatIndex);
                          }}
                          class={`lyric-line ${getLineSyncClass(flatIndex)}`}
                          onClick={canSeek ? () => handleTapSyncedLine(flatIndex) : undefined}
                        >
                          {isSyncHighlightActive &&
                          activeLineIndex === flatIndex &&
                          activeWordIndex !== undefined
                            ? renderLineWithWordSync(line, activeWordIndex)
                            : renderLineWithRepeats(line)}
                        </p>
                      );
                    })}
                  </section>
                );
              });
            })()}

            {activeVersion.translation && activeVersion.translation.length > 0 && (
              <section class="translation-box">
                <h3 class="translation-heading">{t.translationHeading}</h3>
                {activeVersion.translation.map((line, i) => (
                  <p key={i} class="translation-line">
                    {line}
                  </p>
                ))}
              </section>
            )}
          </article>
        </div>

        {isSyncHighlightActive && isPlaying && autoScrollPaused && activeLineIndex >= 0 && (
          <button
            type="button"
            class="sync-follow-pill"
            onClick={handleFollowLyrics}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
            <span>{t.syncFollowLyrics}</span>
          </button>
        )}

        <ActionSheet
          isOpen={menuOpen}
          title={muzmur.title}
          closeLabel={t.done}
          onClose={() => setMenuOpen(false)}
          items={menuItems}
          dangerItems={dangerItems}
        >
          <TextSizeControl
            label={t.textSize}
            fontSize={fontSize}
            showPreview={false}
            onChange={onFontSizeChange}
          />
        </ActionSheet>

        {syncRecorderOpen && activeVersion.audio && onSaveSyncedLyrics && (
          <SyncLyricsRecorder
            t={t}
            title={muzmur.title}
            audioUrl={activeVersion.audio.url}
            refrain={activeVersion.refrain}
            verses={activeVersion.verses}
            initialCues={syncedCues}
            onSave={(cues) => {
              onSaveSyncedLyrics(activeVersion.id, cues);
              setSyncRecorderOpen(false);
            }}
            onClose={() => setSyncRecorderOpen(false)}
          />
        )}
      </main>
    </>
  );
}
