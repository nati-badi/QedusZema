import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Muzmur, PlaybackSpeed, PlayerTrack, RepeatMode } from "../types";
import { getAllPlayableTracks } from "../utils/muzmur";

const STORAGE_REPEAT = "qz_repeat";
const STORAGE_SPEED = "qz_speed";
const STORAGE_AUTO_NEXT = "qz_auto_next";
const STORAGE_VOLUME = "qz_volume";
const STORAGE_SHUFFLE = "qz_shuffle";
const STORAGE_LAST_PLAYBACK = "qz_last_playback";
const DEFAULT_VOLUME = 0.6;
export const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

export type SleepTimerMode = null | "end-of-track" | number;

function readStoredShuffle(): boolean {
  try {
    return localStorage.getItem(STORAGE_SHUFFLE) === "true";
  } catch {
    return false;
  }
}

function readStoredLastPlayback(): { versionId: string; time: number } | null {
  try {
    const raw = localStorage.getItem(STORAGE_LAST_PLAYBACK);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.versionId === "string" &&
      typeof parsed.time === "number" &&
      Number.isFinite(parsed.time) &&
      parsed.time >= 0
    ) {
      return { versionId: parsed.versionId, time: parsed.time };
    }
  } catch {
    // Ignore
  }
  return null;
}

function resolveAudioUrl(url: string): string {
  if (/^(https?:\/\/|blob:)/i.test(url)) return url;
  return `${import.meta.env.BASE_URL}${url.replace(/^\/+/, "")}`;
}

function readStoredRepeat(): RepeatMode {
  try {
    const val = localStorage.getItem(STORAGE_REPEAT) as RepeatMode | null;
    if (val === "off" || val === "all" || val === "one") return val;
  } catch {
    // Ignore
  }
  return "off";
}

function readStoredSpeed(): PlaybackSpeed {
  try {
    const num = Number(localStorage.getItem(STORAGE_SPEED));
    if (PLAYBACK_SPEEDS.includes(num as PlaybackSpeed)) return num as PlaybackSpeed;
  } catch {
    // Ignore
  }
  return 1;
}

function readStoredAutoNext(): boolean {
  try {
    return localStorage.getItem(STORAGE_AUTO_NEXT) === "true";
  } catch {
    return false;
  }
}

function readStoredVolume(): number {
  try {
    const raw = localStorage.getItem(STORAGE_VOLUME);
    if (raw !== null) {
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 0 && num <= 1) {
        return num;
      }
    }
  } catch {
    // Ignore
  }
  return DEFAULT_VOLUME;
}

export interface PlayerState {
  currentTrack: PlayerTrack | null;
  isPlaying: boolean;
  isLoading: boolean;
  error: boolean;
  currentTime: number;
  duration: number;
  repeatMode: RepeatMode;
  autoNext: boolean;
  shuffle: boolean;
  speed: PlaybackSpeed;
  volume: number;
  isMuted: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  queue: PlayerTrack[];
  currentIndex: number;
  sleepTimerMode: SleepTimerMode;
  sleepTimerRemainingSec: number | null;
  sleepTimerFinishTrack: boolean;
  loopStart: number | null;
  loopEnd: number | null;
  playTrack: (track: PlayerTrack) => void;
  playQueue: (tracks: PlayerTrack[], startVersionId?: string, options?: { shuffle?: boolean }) => void;
  playFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (time: number) => void;
  seekBy: (deltaSeconds: number) => void;
  cycleRepeat: () => void;
  setRepeatMode: (mode: RepeatMode) => void;
  toggleAutoNext: () => void;
  toggleShuffle: () => void;
  cycleSleepTimer: () => void;
  setSleepTimer: (mode: SleepTimerMode) => void;
  toggleSleepTimerFinishTrack: () => void;
  cycleSpeed: () => void;
  setPlaybackSpeed: (nextSpeed: PlaybackSpeed) => void;
  toggleLoopPoint: () => void;
  clearLoop: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  retry: () => void;
  dismiss: () => void;
}

export function usePlayer(muzmurs: Muzmur[], appName: string): PlayerState {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  if (!audioRef.current && typeof Audio !== "undefined") {
    const el = new Audio();
    el.preload = "metadata";
    el.volume = readStoredVolume();
    audioRef.current = el;
  }

  const [currentVersionId, setCurrentVersionId] = useState<string | null>(null);
  const [standaloneTrack, setStandaloneTrack] = useState<PlayerTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(readStoredRepeat);
  const [loopStart, setLoopStart] = useState<number | null>(null);
  const [loopEnd, setLoopEnd] = useState<number | null>(null);
  const loopStartRef = useRef<number | null>(null);
  loopStartRef.current = loopStart;
  const loopEndRef = useRef<number | null>(null);
  loopEndRef.current = loopEnd;
  const [autoNext, setAutoNext] = useState<boolean>(readStoredAutoNext);
  const [shuffle, setShuffle] = useState<boolean>(readStoredShuffle);
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>(null);
  const [sleepTimerNonce, setSleepTimerNonce] = useState(0);
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState<number | null>(null);
  const [sleepTimerFinishTrack, setSleepTimerFinishTrack] = useState(false);
  const sleepTimerFinishTrackRef = useRef(sleepTimerFinishTrack);
  sleepTimerFinishTrackRef.current = sleepTimerFinishTrack;
  const [speed, setSpeed] = useState<PlaybackSpeed>(readStoredSpeed);
  const restoredOnceRef = useRef(false);
  const lastSavedTimeRef = useRef<number>(0);
  const [volume, setVolumeState] = useState<number>(readStoredVolume);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const lastNonZeroVolumeRef = useRef<number>(
    volume > 0 ? volume : DEFAULT_VOLUME
  );
  const [customQueueVersionIds, setCustomQueueVersionIds] = useState<string[] | null>(
    null
  );

  const allPlayableTracks = useMemo(
    () => getAllPlayableTracks(muzmurs),
    [muzmurs]
  );

  const playableQueue = useMemo(() => {
    if (customQueueVersionIds) {
      const byVersionId = new Map(
        allPlayableTracks.map((t) => [t.versionId, t])
      );
      const list: PlayerTrack[] = [];
      for (const vid of customQueueVersionIds) {
        const item = byVersionId.get(vid);
        if (item) list.push(item);
      }
      if (list.length > 0) return list;
    }
    return allPlayableTracks;
  }, [allPlayableTracks, customQueueVersionIds]);

  const currentIndex = useMemo(
    () =>
      currentVersionId
        ? playableQueue.findIndex((t) => t.versionId === currentVersionId)
        : -1,
    [playableQueue, currentVersionId]
  );

  const currentTrack =
    standaloneTrack ?? (currentIndex >= 0 ? playableQueue[currentIndex] : null);

  // Keep refs for event listeners and Media Session callbacks
  const repeatRef = useRef(repeatMode);
  repeatRef.current = repeatMode;
  const autoNextRef = useRef(autoNext);
  autoNextRef.current = autoNext;
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;
  const sleepTimerModeRef = useRef(sleepTimerMode);
  sleepTimerModeRef.current = sleepTimerMode;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const queueRef = useRef(playableQueue);
  queueRef.current = playableQueue;
  const indexRef = useRef(currentIndex);
  indexRef.current = currentIndex;
  const currentVersionIdRef = useRef(currentVersionId);
  currentVersionIdRef.current = currentVersionId;

  // Persist shuffle
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SHUFFLE, String(shuffle));
    } catch {
      // Ignore
    }
  }, [shuffle]);

  // Restore last played track & position once when catalog becomes available (paused)
  useEffect(() => {
    if (restoredOnceRef.current || allPlayableTracks.length === 0 || currentVersionId) {
      return;
    }
    restoredOnceRef.current = true;
    const saved = readStoredLastPlayback();
    if (!saved) return;
    const match = allPlayableTracks.find((t) => t.versionId === saved.versionId);
    if (!match || !audioRef.current) return;
    setCurrentVersionId(match.versionId);
    audioRef.current.src = resolveAudioUrl(match.audio.url);
    audioRef.current.playbackRate = speedRef.current;
    const targetTime = saved.time;
    const onMeta = () => {
      const el = audioRef.current;
      if (!el) return;
      if (Number.isFinite(el.duration) && targetTime > 0 && targetTime < el.duration - 1) {
        el.currentTime = targetTime;
        setCurrentTime(targetTime);
      }
      el.removeEventListener("loadedmetadata", onMeta);
    };
    audioRef.current.addEventListener("loadedmetadata", onMeta);
    audioRef.current.load();
  }, [allPlayableTracks, currentVersionId]);

  // Countdown sleep timer
  useEffect(() => {
    if (typeof sleepTimerMode !== "number") {
      setSleepTimerRemainingSec(null);
      return;
    }
    setSleepTimerRemainingSec(Math.max(1, Math.round(sleepTimerMode)) * 60);
    const id = window.setInterval(() => {
      setSleepTimerRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (
            sleepTimerFinishTrackRef.current &&
            audioRef.current &&
            !audioRef.current.paused
          ) {
            setSleepTimerMode("end-of-track");
          } else {
            audioRef.current?.pause();
            setSleepTimerMode(null);
          }
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepTimerMode, sleepTimerNonce]);

  // Persist repeat mode
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REPEAT, repeatMode);
    } catch {
      // Ignore
    }
  }, [repeatMode]);

  // Persist auto-next
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUTO_NEXT, String(autoNext));
    } catch {
      // Ignore
    }
  }, [autoNext]);

  // Persist and apply playback speed
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SPEED, String(speed));
    } catch {
      // Ignore
    }
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  // Persist and apply volume & mute
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VOLUME, String(volume));
    } catch {
      // Ignore
    }
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = isMuted;
    }
  }, [volume, isMuted]);

  const loadAndPlay = useCallback((track: PlayerTrack) => {
    const audio = audioRef.current;
    if (!audio) return;

    const inQueue = queueRef.current.some(
      (t) => t.versionId === track.versionId && t.audio.url === track.audio.url
    );
    setStandaloneTrack(inQueue && !track.audio.url.startsWith("blob:") ? null : track);
    setCurrentVersionId(track.versionId);
    setError(false);
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(0);

    audio.src = resolveAudioUrl(track.audio.url);
    audio.playbackRate = speedRef.current;
    audio.load();

    const playPromise = audio.play();
    if (playPromise) {
      playPromise.catch(() => {
        setIsPlaying(false);
        setIsLoading(false);
      });
    }
  }, []);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (error) {
      loadAndPlay(currentTrack);
      return;
    }

    if (audio.paused) {
      setIsLoading(true);
      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch(() => {
          setIsPlaying(false);
          setIsLoading(false);
          setError(true);
        });
      }
    } else {
      audio.pause();
    }
  }, [currentTrack, error, loadAndPlay]);

  const playTrack = useCallback(
    (track: PlayerTrack) => {
      setCustomQueueVersionIds(null);
      if (
        currentTrack &&
        currentTrack.versionId === track.versionId &&
        currentTrack.audio.url === track.audio.url
      ) {
        togglePlayPause();
      } else {
        loadAndPlay(track);
      }
    },
    [currentTrack, togglePlayPause, loadAndPlay]
  );

  const playQueue = useCallback(
    (tracks: PlayerTrack[], startVersionId?: string, options?: { shuffle?: boolean }) => {
      if (tracks.length === 0) return;
      if (options?.shuffle !== undefined) {
        setShuffle(options.shuffle);
      }
      setCustomQueueVersionIds(tracks.map((t) => t.versionId));
      const first =
        (startVersionId
          ? tracks.find((t) => t.versionId === startVersionId)
          : null) ?? tracks[0];
      const audio = audioRef.current;
      if (
        audio &&
        currentTrack &&
        currentTrack.versionId === first.versionId &&
        currentTrack.audio.url === first.audio.url &&
        !error
      ) {
        if (audio.paused) {
          const playPromise = audio.play();
          if (playPromise) {
            playPromise.catch(() => {
              setIsPlaying(false);
              setIsLoading(false);
              setError(true);
            });
          }
        }
        return;
      }
      loadAndPlay(first);
    },
    [currentTrack, error, loadAndPlay]
  );

  const playFromQueue = useCallback(
    (index: number) => {
      const queue = queueRef.current;
      if (index < 0 || index >= queue.length) return;
      loadAndPlay(queue[index]);
    },
    [loadAndPlay]
  );

  const reorderQueue = useCallback((fromIndex: number, toIndex: number) => {
    const queue = queueRef.current;
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= queue.length ||
      toIndex >= queue.length
    ) {
      return;
    }
    const ids = queue.map((t) => t.versionId);
    const [moved] = ids.splice(fromIndex, 1);
    ids.splice(toIndex, 0, moved);
    setCustomQueueVersionIds(ids);
  }, []);

  const pickShuffledNextIndex = (queueLen: number, currentIdx: number): number => {
    if (queueLen <= 1) return 0;
    let nextIdx = Math.floor(Math.random() * (queueLen - 1));
    if (nextIdx >= currentIdx) nextIdx += 1;
    return nextIdx;
  };

  const nextTrack = useCallback(() => {
    const queue = queueRef.current;
    if (queue.length === 0) return;
    const idx = indexRef.current;
    if (idx < 0) {
      loadAndPlay(queue[0]);
      return;
    }
    if (shuffleRef.current && queue.length > 1) {
      loadAndPlay(queue[pickShuffledNextIndex(queue.length, idx)]);
      return;
    }
    const nextIdx = idx + 1;
    if (nextIdx < queue.length) {
      loadAndPlay(queue[nextIdx]);
    } else if (repeatRef.current === "all") {
      loadAndPlay(queue[0]);
    }
  }, [loadAndPlay]);

  const prevTrack = useCallback(() => {
    const queue = queueRef.current;
    if (queue.length === 0) return;
    const idx = indexRef.current;
    if (idx < 0) {
      loadAndPlay(queue[0]);
      return;
    }
    const prevIdx = idx - 1;
    if (prevIdx >= 0) {
      loadAndPlay(queue[prevIdx]);
    } else if (repeatRef.current === "all") {
      loadAndPlay(queue[queue.length - 1]);
    }
  }, [loadAndPlay]);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
    const clamped = Math.max(0, dur > 0 ? Math.min(time, dur) : time);
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      seekTo(audio.currentTime + deltaSeconds);
    },
    [seekTo]
  );

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) =>
      prev === "off" ? "all" : prev === "all" ? "one" : "off"
    );
  }, []);

  const toggleAutoNext = useCallback(() => {
    setAutoNext((prev) => !prev);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const cycleSleepTimer = useCallback(() => {
    const order: SleepTimerMode[] = [null, 15, 30, 60, "end-of-track"];
    setSleepTimerMode((prev) => {
      const idx = order.indexOf(prev);
      return order[(idx + 1) % order.length];
    });
  }, []);

  const setSleepTimer = useCallback((mode: SleepTimerMode) => {
    if (typeof mode === "number") {
      const clamped = Math.max(1, Math.min(480, Math.round(mode)));
      setSleepTimerMode(clamped);
      setSleepTimerNonce((n) => n + 1);
    } else {
      setSleepTimerMode(mode);
      if (mode === null) {
        setSleepTimerFinishTrack(false);
      }
    }
  }, []);

  const toggleSleepTimerFinishTrack = useCallback(() => {
    setSleepTimerFinishTrack((prev) => {
      const next = !prev;
      setSleepTimerMode((current) => {
        if (next && current === null) return "end-of-track";
        if (!next && current === "end-of-track") return null;
        return current;
      });
      return next;
    });
  }, []);

  const cycleSpeed = useCallback(() => {
    setSpeed((prev) => {
      const idx = PLAYBACK_SPEEDS.indexOf(prev);
      return PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    });
  }, []);

  const setPlaybackSpeed = useCallback((nextSpeed: PlaybackSpeed) => {
    if (PLAYBACK_SPEEDS.includes(nextSpeed)) {
      setSpeed(nextSpeed);
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (clamped > 0) {
      lastNonZeroVolumeRef.current = clamped;
      setIsMuted(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prevMuted) => {
      if (prevMuted) {
        if (volume === 0) {
          setVolumeState(lastNonZeroVolumeRef.current || DEFAULT_VOLUME);
        }
        return false;
      }
      if (volume > 0) {
        lastNonZeroVolumeRef.current = volume;
      }
      return true;
    });
  }, [volume]);

  const retry = useCallback(() => {
    if (currentTrack) {
      loadAndPlay(currentTrack);
    }
  }, [currentTrack, loadAndPlay]);

  const dismiss = useCallback(() => {
    currentVersionIdRef.current = null;
    lastSavedTimeRef.current = 0;
    try {
      localStorage.removeItem(STORAGE_LAST_PLAYBACK);
    } catch {
      // Ignore
    }
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore if media isn't seekable
      }
    }
    setCurrentVersionId(null);
    setStandaloneTrack(null);
    setCustomQueueVersionIds(null);
    setIsPlaying(false);
    setIsLoading(false);
    setError(false);
    setCurrentTime(0);
    setDuration(0);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = "none";
      navigator.mediaSession.metadata = null;
    }
  }, []);

  // Attach HTMLAudioElement event listeners once
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updatePositionState = () => {
      if (
        "mediaSession" in navigator &&
        "setPositionState" in navigator.mediaSession &&
        Number.isFinite(audio.duration) &&
        audio.duration > 0
      ) {
        try {
          navigator.mediaSession.setPositionState({
            duration: audio.duration,
            playbackRate: audio.playbackRate || 1,
            position: Math.min(audio.currentTime, audio.duration),
          });
        } catch {
          // Ignore invalid state errors on some browsers
        }
      }
    };

    const onPlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      setError(false);
      if ("mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "playing";
      }
      updatePositionState();
    };

    const onPause = () => {
      setIsPlaying(false);
      setIsLoading(false);
      if ("mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "paused";
      }
      updatePositionState();
    };

    const onWaiting = () => {
      setIsLoading(true);
    };

    const onCanPlay = () => {
      setIsLoading(false);
      audio.playbackRate = speedRef.current;
    };

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
        updatePositionState();
      }
    };

    const onTimeUpdate = () => {
      if (
        loopStartRef.current !== null &&
        loopEndRef.current !== null &&
        audio.currentTime >= loopEndRef.current
      ) {
        audio.currentTime = loopStartRef.current;
        setCurrentTime(loopStartRef.current);
        return;
      }
      setCurrentTime(audio.currentTime);
      const vid = currentVersionIdRef.current;
      if (vid && Math.abs(audio.currentTime - lastSavedTimeRef.current) >= 3) {
        lastSavedTimeRef.current = audio.currentTime;
        try {
          localStorage.setItem(
            STORAGE_LAST_PLAYBACK,
            JSON.stringify({ versionId: vid, time: Math.floor(audio.currentTime) })
          );
        } catch {
          // Ignore
        }
      }
    };

    const onDurationChange = () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const onEnded = () => {
      if (sleepTimerModeRef.current === "end-of-track") {
        setSleepTimerMode(null);
        setIsPlaying(false);
        if ("mediaSession" in navigator) {
          navigator.mediaSession.playbackState = "paused";
        }
        return;
      }

      if (repeatRef.current === "one") {
        audio.currentTime = 0;
        audio.play().catch(() => {
          setIsPlaying(false);
        });
        return;
      }

      const queue = queueRef.current;
      const idx = indexRef.current;
      if (shuffleRef.current && (repeatRef.current === "all" || autoNextRef.current) && queue.length > 1) {
        loadAndPlay(queue[pickShuffledNextIndex(queue.length, idx)]);
      } else if (repeatRef.current === "all" && queue.length > 0) {
        const nextIdx = idx >= 0 && idx + 1 < queue.length ? idx + 1 : 0;
        loadAndPlay(queue[nextIdx]);
      } else if (autoNextRef.current && idx >= 0 && idx + 1 < queue.length) {
        loadAndPlay(queue[idx + 1]);
      } else {
        setIsPlaying(false);
        if ("mediaSession" in navigator) {
          navigator.mediaSession.playbackState = "paused";
        }
      }
    };

    const onError = () => {
      setIsPlaying(false);
      setIsLoading(false);
      setError(true);
      if ("mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "none";
      }
    };

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("durationchange", onDurationChange);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [loadAndPlay]);

  // Media Session metadata & action handlers (lock screen controls)
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;

    if (currentTrack && typeof MediaMetadata !== "undefined") {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.versionLabel
          ? `${currentTrack.title} (${currentTrack.versionLabel})`
          : currentTrack.title,
        artist: appName,
      });
    } else {
      navigator.mediaSession.metadata = null;
    }

    const setHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Some browsers do not support every action
      }
    };

    setHandler("play", () => {
      const audio = audioRef.current;
      if (audio && audio.paused) {
        audio.play().catch(() => {});
      }
    });
    setHandler("pause", () => {
      audioRef.current?.pause();
    });
    setHandler("previoustrack", () => prevTrack());
    setHandler("nexttrack", () => nextTrack());
    setHandler("seekbackward", (details) => {
      seekBy(-(details.seekOffset ?? 5));
    });
    setHandler("seekforward", (details) => {
      seekBy(details.seekOffset ?? 5);
    });
    setHandler("seekto", (details) => {
      if (typeof details.seekTime === "number") {
        seekTo(details.seekTime);
      }
    });

    return () => {
      setHandler("play", null);
      setHandler("pause", null);
      setHandler("previoustrack", null);
      setHandler("nexttrack", null);
      setHandler("seekbackward", null);
      setHandler("seekforward", null);
      setHandler("seekto", null);
    };
  }, [currentTrack, appName, prevTrack, nextTrack, seekBy, seekTo]);

  useEffect(() => {
    setLoopStart(null);
    setLoopEnd(null);
  }, [currentTrack?.versionId]);

  const toggleLoopPoint = useCallback(() => {
    const audio = audioRef.current;
    const now = audio ? audio.currentTime : 0;
    if (loopStartRef.current === null) {
      setLoopStart(now);
      setLoopEnd(null);
    } else if (loopEndRef.current === null) {
      if (now > loopStartRef.current + 0.5) {
        setLoopEnd(now);
        if (audio) {
          audio.currentTime = loopStartRef.current;
          setCurrentTime(loopStartRef.current);
        }
      } else {
        setLoopStart(null);
        setLoopEnd(null);
      }
    } else {
      setLoopStart(null);
      setLoopEnd(null);
    }
  }, []);

  const clearLoop = useCallback(() => {
    setLoopStart(null);
    setLoopEnd(null);
  }, []);

  const hasPrevious =
    playableQueue.length > 0 && (currentIndex > 0 || repeatMode === "all");
  const hasNext =
    playableQueue.length > 0 &&
    (currentIndex < playableQueue.length - 1 || repeatMode === "all");

  return {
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
    hasPrevious,
    hasNext,
    queue: playableQueue,
    currentIndex,
    sleepTimerMode,
    sleepTimerRemainingSec,
    sleepTimerFinishTrack,
    loopStart,
    loopEnd,
    playTrack,
    playQueue,
    playFromQueue,
    reorderQueue,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    seekBy,
    cycleRepeat,
    setRepeatMode,
    toggleAutoNext,
    toggleShuffle,
    cycleSleepTimer,
    setSleepTimer,
    toggleSleepTimerFinishTrack,
    cycleSpeed,
    setPlaybackSpeed,
    toggleLoopPoint,
    clearLoop,
    setVolume,
    toggleMute,
    retry,
    dismiss,
  };
}
