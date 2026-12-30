import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SyncedLyricCue } from "../types";
import type { Strings } from "../i18n";
import {
  findActiveCueIndex,
  flattenLyricLines,
  formatShortCueTime,
  normalizeSyncedLyrics,
  splitLyricWords,
} from "../utils/syncedLyrics";
import { formatTime } from "./MiniPlayer";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";
import { useBackButton } from "../hooks/useBackButton";
import { confirmAction } from "./ConfirmDialog";

interface SyncLyricsRecorderProps {
  t: Strings;
  title: string;
  audioUrl: string;
  refrain: string[];
  verses: string[][];
  initialCues?: SyncedLyricCue[] | null;
  onSave: (cues: SyncedLyricCue[] | null) => void;
  onClose: () => void;
}

const SPEEDS = [0.75, 1, 1.25] as const;
const WAVE_BAR_COUNT = 36;
const VOLUME_STEPS = 10;
const STORAGE_VOLUME = "qz_volume";
const DEFAULT_VOLUME = 0.6;

function readStoredVolume(): number {
  try {
    const raw = localStorage.getItem(STORAGE_VOLUME);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_VOLUME;
}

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
    const pos = i / (WAVE_BAR_COUNT - 1);
    const envelope = 0.65 + 0.35 * Math.sin(pos * Math.PI);
    const h = Math.round((26 + rand * 74) * envelope);
    bars.push(Math.max(24, Math.min(100, h)));
  }
  return bars;
}

export function SyncLyricsRecorder({
  t,
  title,
  audioUrl,
  refrain,
  verses,
  initialCues,
  onSave,
  onClose,
}: SyncLyricsRecorderProps) {
  const lines = useMemo(() => flattenLyricLines(refrain, verses), [refrain, verses]);

  const [cues, setCues] = useState<SyncedLyricCue[]>(
    () => normalizeSyncedLyrics(initialCues) ?? []
  );
  // Stack of recently stamped cues for Undo
  const [history, setHistory] = useState<
    { cue: SyncedLyricCue; prevPointer: number; prevWordPointer: number }[]
  >([]);
  const [pointer, setPointer] = useState<number>(0);
  const [wordPointer, setWordPointer] = useState<number>(0);
  const [syncMode, setSyncMode] = useState<"line" | "word">(() =>
    (initialCues ?? []).some((c) => c.wordIndex !== undefined) ? "word" : "line"
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const volRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(1); // 1x default
  const [volume, setVolumeState] = useState<number>(readStoredVolume);
  const [isMuted, setIsMuted] = useState(false);
  const lastNonZeroVolRef = useRef<number>(volume > 0 ? volume : DEFAULT_VOLUME);
  const [draggingSeek, setDraggingSeek] = useState(false);
  const [draggingVol, setDraggingVol] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const waveBars = useMemo(() => generateWaveform(title || audioUrl), [title, audioUrl]);
  const lineRowRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  useBackButton(true, onClose, "sync-recorder");

  // Lock body scroll while recorder overlay is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Initialize audio element
  useEffect(() => {
    const audio = new Audio(audioUrl);
    audio.preload = "auto";
    audio.volume = readStoredVolume();
    audioRef.current = audio;

    const onLoaded = () => setDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(audio.duration || 0);
    };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);

    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("durationchange", onLoaded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("timeupdate", onTimeUpdate);

    return () => {
      audio.pause();
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("durationchange", onLoaded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.src = "";
      audioRef.current = null;
    };
  }, [audioUrl]);

  // Persist & apply volume + mute
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VOLUME, String(volume));
    } catch {
      // ignore storage errors
    }
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (clamped > 0) {
      lastNonZeroVolRef.current = clamped;
      setIsMuted(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      if (prev) {
        if (volume === 0) {
          setVolumeState(lastNonZeroVolRef.current || DEFAULT_VOLUME);
        }
        return false;
      }
      if (volume > 0) {
        lastNonZeroVolRef.current = volume;
      }
      return true;
    });
  }, [volume]);

  // Smooth RAF clock while playing so stamped timestamps are accurate
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      if (audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Sync playback speed
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEEDS[speedIdx];
    }
  }, [speedIdx]);

  // Auto-scroll pointer line into view
  useEffect(() => {
    const row = lineRowRefs.current.get(pointer);
    if (row) {
      row.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [pointer]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, []);

  const seekBy = useCallback((delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(0, Math.min(audio.duration || Infinity, audio.currentTime + delta));
    audio.currentTime = next;
    setCurrentTime(next);
  }, []);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(0, Math.min(audio.duration || Infinity, time));
    audio.currentTime = next;
    setCurrentTime(next);
  }, []);

  const stampCue = useCallback(
    (lineIndex: number, advancePointer: boolean, wordIndex?: number) => {
      const rawTime = audioRef.current ? audioRef.current.currentTime : currentTime;
      const time = Math.round(Math.max(0, rawTime) * 100) / 100;
      const newCue: SyncedLyricCue =
        wordIndex !== undefined ? { time, lineIndex, wordIndex } : { time, lineIndex };

      setCues((prev) => {
        // Avoid duplicate cue at virtually the same time for the same line/word
        const filtered = prev.filter(
          (c) =>
            !(
              Math.abs(c.time - time) < 0.12 &&
              c.lineIndex === lineIndex &&
              c.wordIndex === wordIndex
            )
        );
        return [...filtered, newCue].sort((a, b) => a.time - b.time);
      });

      setHistory((prev) => [
        ...prev,
        { cue: newCue, prevPointer: pointer, prevWordPointer: wordPointer },
      ]);

      if (advancePointer) {
        if (wordIndex !== undefined) {
          const words = splitLyricWords(lines[lineIndex]?.text ?? "");
          if (wordIndex + 1 < words.length) {
            setWordPointer(wordIndex + 1);
          } else {
            setPointer((p) => Math.min(lines.length, p + 1));
            setWordPointer(0);
          }
        } else {
          setPointer((p) => Math.min(lines.length, p + 1));
          setWordPointer(0);
        }
      }
    },
    [currentTime, lines, pointer, wordPointer]
  );

  const handleTapNext = useCallback(() => {
    if (pointer >= lines.length) return;
    // Auto-start playback if paused and at 0
    const audio = audioRef.current;
    if (audio && audio.paused) {
      void audio.play().catch(() => {});
    }
    if (syncMode === "word") {
      stampCue(pointer, true, wordPointer);
    } else {
      stampCue(pointer, true);
    }
  }, [pointer, wordPointer, syncMode, lines.length, stampCue]);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setCues((curr) =>
        curr.filter(
          (c) =>
            !(
              c.time === last.cue.time &&
              c.lineIndex === last.cue.lineIndex &&
              c.wordIndex === last.cue.wordIndex
            )
        )
      );
      setPointer(last.prevPointer);
      setWordPointer(last.prevWordPointer);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRemoveCue = useCallback((target: SyncedLyricCue) => {
    setCues((prev) =>
      prev.filter(
        (c) =>
          !(
            c.time === target.time &&
            c.lineIndex === target.lineIndex &&
            c.wordIndex === target.wordIndex
          )
      )
    );
  }, []);

  const handleClearAll = async () => {
    if (cues.length === 0) return;
    if (!(await confirmAction({ message: t.confirmClearSync, confirmLabel: t.delete, danger: true }))) return;
    setCues([]);
    setHistory([]);
    setPointer(0);
    setWordPointer(0);
  };

  // Spacebar stamps next line on desktop while playing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.code === "Space" && isPlaying) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        handleTapNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isPlaying, handleTapNext, onClose]);

  const cuesByLine = useMemo(() => {
    const map = new Map<number, SyncedLyricCue[]>();
    for (const c of cues) {
      const arr = map.get(c.lineIndex) ?? [];
      arr.push(c);
      map.set(c.lineIndex, arr);
    }
    return map;
  }, [cues]);

  const activeCueIdx = useMemo(
    () => findActiveCueIndex(cues, currentTime),
    [cues, currentTime]
  );
  const playingLineIndex = activeCueIdx >= 0 ? cues[activeCueIdx].lineIndex : -1;

  const nextLineObj = pointer < lines.length ? lines[pointer] : null;
  const pauseCues = cuesByLine.get(-1) ?? [];

  const handleSave = () => {
    audioRef.current?.pause();
    onSave(normalizeSyncedLyrics(cues));
  };

  const effectiveVolume = isMuted ? 0 : volume;
  const activeVolSteps = Math.round(effectiveVolume * VOLUME_STEPS);
  const ratio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const headIndex =
    duration > 0 ? Math.min(WAVE_BAR_COUNT - 1, Math.floor(ratio * WAVE_BAR_COUNT)) : -1;

  const seekFromClientX = (clientX: number) => {
    const el = waveRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const r = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    seekTo(r * duration);
  };

  const volumeFromClientX = (clientX: number) => {
    const el = volRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const r = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const stepped = Math.round(r * VOLUME_STEPS) / VOLUME_STEPS;
    setVolume(stepped);
  };

  const dangerMenuItems: ActionSheetItem[] = [
    {
      id: "clear-all",
      label: t.syncClearAll,
      disabled: cues.length === 0,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
        </svg>
      ),
      onClick: () => {
        setMenuOpen(false);
        handleClearAll();
      },
    },
  ];

  return (
    <div class="sync-recorder-overlay" role="dialog" aria-modal="true" aria-label={t.syncRecorderTitle}>
      {/* Top header */}
      <div class="sync-recorder-header">
        <button
          type="button"
          class="sync-header-icon-btn"
          onClick={onClose}
          aria-label={t.cancel}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <div class="sync-header-title-wrap">
          <h2 class="sync-header-title">{t.syncRecorderTitle}</h2>
          <span class="sync-header-sub">
            {title} · {t.syncCuesCount(cues.length)}
          </span>
        </div>
        <button type="button" class="primary-btn compact" onClick={handleSave}>
          {t.save}
        </button>
      </div>

      {/* Waveform Timeline Panel */}
      <div class="sync-wave-panel">
        <div class="sync-wave-scrubber-wrap">
          <div
            ref={waveRef}
            class={`sync-waveform-track ${draggingSeek ? "dragging" : ""}`}
            role="slider"
            tabIndex={0}
            aria-label={t.seekBar}
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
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
                seekBy(3);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                seekBy(-3);
              } else if (e.key === "Home") {
                e.preventDefault();
                seekTo(0);
              } else if (e.key === "End") {
                e.preventDefault();
                seekTo(duration);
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
          <div class="sync-wave-times">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div class="sync-transport-controls">
          <button
            type="button"
            class={`sync-play-btn ${isPlaying ? "playing" : ""}`}
            onClick={togglePlay}
            aria-label={isPlaying ? t.pause : t.play}
          >
            {isPlaying ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5.14v14l11-7-11-7z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            class="sync-ctrl-btn"
            onClick={() => seekBy(-3)}
            aria-label="-3s"
          >
            -3s
          </button>
          <button
            type="button"
            class="sync-ctrl-btn"
            onClick={() => seekBy(3)}
            aria-label="+3s"
          >
            +3s
          </button>
          <button
            type="button"
            class={`sync-ctrl-btn ${speedIdx !== 1 ? "active" : ""}`}
            onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
            aria-label={`${t.speedLabel}: ${SPEEDS[speedIdx]}x`}
          >
            {SPEEDS[speedIdx]}×
          </button>
          <button
            type="button"
            class={`sync-ctrl-btn ${syncMode === "word" ? "active" : ""}`}
            onClick={() => {
              setSyncMode((m) => (m === "line" ? "word" : "line"));
              setWordPointer(0);
            }}
            title="Switch between Line and Word tap-to-sync"
          >
            {syncMode === "word" ? "Word" : "Line"}
          </button>
          <button
            type="button"
            class="sync-more-btn"
            onClick={() => setMenuOpen(true)}
            aria-label={t.moreActions}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </button>
        </div>

        {/* 10-bar Volume Control */}
        <div class="sync-volume-row">
          <button
            type="button"
            class="volume-btn"
            onClick={toggleMute}
            aria-label={isMuted || volume === 0 ? t.unmute : t.mute}
          >
            {isMuted || volume === 0 ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : volume < 0.5 ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
                setVolume(Math.min(1, Math.round((effectiveVolume + 0.1) * 10) / 10));
              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                setVolume(Math.max(0, Math.round((effectiveVolume - 0.1) * 10) / 10));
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
      </div>

      {/* Scrollable lyrics list */}
      <div class="sync-lines-list">

        {lines.map((item, idx) => {
          const prevItem = idx > 0 ? lines[idx - 1] : null;
          const showRefrainHeading = idx === 0 && item.section === "refrain";
          const showVerseHeading =
            item.section === "verse" &&
            (!prevItem ||
              prevItem.section !== "verse" ||
              prevItem.verseIndex !== item.verseIndex);

          const isPointer = pointer === item.lineIndex;
          const isCurrentlyPlaying = playingLineIndex === item.lineIndex;
          const lineCues = cuesByLine.get(item.lineIndex) ?? [];

          return (
            <div key={item.lineIndex}>
              {showRefrainHeading && (
                <div class="sync-section-label">{t.fieldRefrainLabel}</div>
              )}
              {showVerseHeading && (
                <div class="sync-section-label verse">
                  አዝ፡- ({item.verseIndex + 1})
                </div>
              )}

              <div
                ref={(el) => {
                  if (el) lineRowRefs.current.set(item.lineIndex, el);
                  else lineRowRefs.current.delete(item.lineIndex);
                }}
                class={`sync-line-row ${isPointer ? "is-pointer" : ""} ${
                  isCurrentlyPlaying ? "is-playing" : ""
                } ${lineCues.length > 0 ? "has-cues" : ""}`}
                onClick={() => {
                  setPointer(item.lineIndex);
                  setWordPointer(0);
                }}
              >
                <span class="sync-line-num">{item.lineIndex + 1}</span>
                <div class="sync-line-content">
                  <div class="sync-line-text">
                    {syncMode === "word"
                      ? splitLyricWords(item.text).map((word, wi) => {
                          const isWordTarget =
                            isPointer && wordPointer === wi;
                          const isWordStamped = lineCues.some(
                            (c) => c.wordIndex === wi
                          );
                          return (
                            <span
                              key={wi}
                              class={`sync-word-token ${isWordTarget ? "is-target" : ""} ${
                                isWordStamped ? "is-stamped" : ""
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setPointer(item.lineIndex);
                                setWordPointer(wi);
                              }}
                            >
                              {word}{" "}
                            </span>
                          );
                        })
                      : item.text}
                  </div>
                  {lineCues.length > 0 && (
                    <div class="sync-cue-chips">
                      {lineCues.map((c, ci) => (
                        <span key={`${c.time}-${ci}`} class="sync-cue-chip">
                          <button
                            type="button"
                            class="sync-cue-jump"
                            onClick={(e) => {
                              e.stopPropagation();
                              seekTo(Math.max(0, c.time - 0.5));
                            }}
                          >
                            {c.wordIndex !== undefined
                              ? `w${c.wordIndex + 1} · ${formatShortCueTime(c.time)}`
                              : formatShortCueTime(c.time)}
                          </button>
                          <button
                            type="button"
                            class="sync-cue-del"
                            aria-label="Remove timestamp"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCue(c);
                            }}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {pauseCues.length > 0 && (
          <div class="sync-pauses-box">
            <span class="sync-section-label">{t.syncInterlude}</span>
            <div class="sync-cue-chips">
              {pauseCues.map((c, ci) => (
                <span key={`${c.time}-${ci}`} class="sync-cue-chip">
                  <button
                    type="button"
                    class="sync-cue-jump"
                    onClick={() => seekTo(Math.max(0, c.time - 0.5))}
                  >
                    {formatShortCueTime(c.time)}
                  </button>
                  <button
                    type="button"
                    class="sync-cue-del"
                    aria-label="Remove pause"
                    onClick={() => handleRemoveCue(c)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tap-to-Sync Dock */}
      <div class="sync-bottom-dock">
        <div class="sync-dock-secondary">
          <button
            type="button"
            class="sync-aux-btn"
            onClick={() => setPointer(0)}
            disabled={refrain.length === 0}
          >
            ↺ {t.syncTapRefrain}
          </button>
          <button
            type="button"
            class="sync-aux-btn"
            onClick={() => stampCue(-1, false)}
          >
            ⏸ {t.syncInterlude}
          </button>
          <button
            type="button"
            class="sync-aux-btn"
            onClick={handleUndo}
            disabled={history.length === 0}
          >
            ↶ {t.undo}
          </button>
        </div>

        <button
          type="button"
          class="sync-tap-main-btn"
          onClick={handleTapNext}
          disabled={!nextLineObj}
        >
          <span class="sync-tap-main-label">
            {nextLineObj
              ? syncMode === "word"
                ? `Tap next word (#${nextLineObj.lineIndex + 1} · w${wordPointer + 1})`
                : `${t.syncTapNext} (#${nextLineObj.lineIndex + 1})`
              : t.syncAllDone}
          </span>
          {nextLineObj && (
            <span class="sync-tap-main-preview">
              {syncMode === "word"
                ? splitLyricWords(nextLineObj.text)[wordPointer] ?? nextLineObj.text
                : nextLineObj.text}
            </span>
          )}
        </button>
      </div>

      <ActionSheet
        isOpen={menuOpen}
        title={t.syncRecorderTitle}
        subtitle={`${title} · ${t.syncCuesCount(cues.length)}`}
        closeLabel={t.cancel}
        dangerItems={dangerMenuItems}
        onClose={() => setMenuOpen(false)}
      />
    </div>
  );
}
