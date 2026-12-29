import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type {
  DraftVersion,
  Muzmur,
  MuzmurDraft,
  MuzmurVersion,
  Playlist,
  PublishProgress,
} from "../types";
import type { Strings } from "../i18n";
import {
  computeDraftVersionStats,
  createEmptyDraftVersion,
  draftToMuzmur,
  isDraftMeaningful,
  lightAutoFormatVersion,
  type AutoFormatSummary,
} from "../utils/autoFormat";
import { formatBytes, resolveAudioAbsoluteUrl } from "../utils/db";
import { defaultVersionLabel } from "../utils/muzmur";
import { LyricsView } from "./LyricsView";
import { ScanPhotoPanel, type ApplyTarget } from "./ScanPhotoPanel";
import { SyncLyricsRecorder } from "./SyncLyricsRecorder";
import { TopBar } from "./TopBar";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";

interface MuzmurEditorProps {
  t: Strings;
  initialDraft: MuzmurDraft;
  initialVersionId?: string | null;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  onSaveDraft: (draft: MuzmurDraft) => Promise<void>;
  onSaveAudioBlob: (
    draftId: string,
    versionId: string,
    blob: Blob,
    name: string,
    mimeType: string
  ) => Promise<void>;
  onRemoveAudioBlob: (draftId: string, versionId: string) => Promise<void>;
  onLoadAudioBlob: (draftId: string, versionId: string) => Promise<Blob | null>;
  onPublishDraft: (
    draft: MuzmurDraft,
    onProgress: (p: PublishProgress) => void
  ) => Promise<void>;
  audioRepoSizeMB: number | null;
  audioRepoWarning: boolean;
  playlists?: Playlist[];
  onClose: () => void;
  onOpenMoveSheet?: (opts: { sourceId?: string; targetId?: string }) => void;
}

interface FormatFeedback {
  versionId: string;
  changed: boolean;
  summary: AutoFormatSummary;
  previousVersion: DraftVersion;
}

export function MuzmurEditor({
  t,
  initialDraft,
  initialVersionId,
  fontSize,
  onFontSizeChange,
  onSaveDraft,
  onSaveAudioBlob,
  onRemoveAudioBlob,
  onLoadAudioBlob,
  onPublishDraft,
  audioRepoSizeMB,
  audioRepoWarning,
  playlists = [],
  onClose,
  onOpenMoveSheet,
}: MuzmurEditorProps) {
  const [draft, setDraft] = useState<MuzmurDraft>(initialDraft);
  const [activeVersionId, setActiveVersionId] = useState<string>(() => {
    if (
      initialVersionId &&
      initialDraft.versions.some((v) => v.id === initialVersionId)
    ) {
      return initialVersionId;
    }
    return initialDraft.versions[0]?.id ?? "";
  });
  const [previewMode, setPreviewMode] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [formatFeedback, setFormatFeedback] = useState<FormatFeedback | null>(null);

  // Group 6: Optional Scan photo (OCR) & Paste from another app panels (draft-only)
  const [showScanPanel, setShowScanPanel] = useState(false);
  const [showPastePanel, setShowPastePanel] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const pasteTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Full-screen distraction-free lyrics edit mode (tracks visualViewport to avoid keyboard overlap)
  const [fullscreenField, setFullscreenField] = useState<
    | { kind: "refrain" }
    | { kind: "verse"; index: number }
    | { kind: "translation" }
    | null
  >(null);
  const [editingVerseIdx, setEditingVerseIdx] = useState<number | null>(null);
  const [draggingVerseIdx, setDraggingVerseIdx] = useState<number | null>(null);
  const draggingVerseIdxRef = useRef<number | null>(null);
  const verseRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [viewportStyle, setViewportStyle] = useState<{
    top: number;
    height: number;
  } | null>(null);
  const fullscreenTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!fullscreenField) {
      setViewportStyle(null);
      return;
    }
    const updateViewport = () => {
      const vv = window.visualViewport;
      if (vv) {
        setViewportStyle({ top: vv.offsetTop, height: vv.height });
      } else {
        setViewportStyle({ top: 0, height: window.innerHeight });
      }
    };
    updateViewport();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", updateViewport);
    vv?.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      fullscreenTextareaRef.current?.focus();
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      vv?.removeEventListener("resize", updateViewport);
      vv?.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
      document.body.style.overflow = prevOverflow;
    };
  }, [fullscreenField]);

  // Publish state (keeps draft on failure and allows retry)
  const [publishing, setPublishing] = useState(false);
  const [publishCountdown, setPublishCountdown] = useState<number | null>(null);
  const publishCountdownTimerRef = useRef<number | null>(null);
  const [publishProgress, setPublishProgress] = useState<PublishProgress | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Local audio object URLs keyed by versionId
  const [localAudioUrls, setLocalAudioUrls] = useState<Record<string, string>>({});
  const audioUrlsRef = useRef<Record<string, string>>({});

  // Microphone recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // Preview audio player state (so Play button inside LyricsView preview works!)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [previewPlayingVersionId, setPreviewPlayingVersionId] = useState<string | null>(null);
  const [previewIsPlaying, setPreviewIsPlaying] = useState(false);
  const [previewCurrentTime, setPreviewCurrentTime] = useState(0);
  const [previewFavorite, setPreviewFavorite] = useState(false);
  const [syncRecorderOpen, setSyncRecorderOpen] = useState(false);

  // Element refs for manual focus buttons
  const refrainRef = useRef<HTMLTextAreaElement | null>(null);
  const translationRef = useRef<HTMLTextAreaElement | null>(null);
  const verseRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync if user opens a different draft
  useEffect(() => {
    setDraft(initialDraft);
    setActiveVersionId(initialDraft.versions[0]?.id ?? "");
    setPreviewMode(false);
    setFormatFeedback(null);
    setSaveStatus("idle");
    setShowScanPanel(false);
    setShowPastePanel(false);
    setPasteText("");
    setPasteNotice(null);
  }, [initialDraft.id]);

  // Load any saved local audio blobs for this draft's versions
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const nextUrls: Record<string, string> = {};
      for (const v of initialDraft.versions) {
        if (v.audio?.source === "local") {
          const blob = await onLoadAudioBlob(initialDraft.id, v.id);
          if (blob && !cancelled) {
            nextUrls[v.id] = URL.createObjectURL(blob);
          }
        }
      }
      if (!cancelled) {
        // Revoke previous
        for (const url of Object.values(audioUrlsRef.current)) {
          URL.revokeObjectURL(url);
        }
        audioUrlsRef.current = nextUrls;
        setLocalAudioUrls(nextUrls);
      } else {
        for (const url of Object.values(nextUrls)) {
          URL.revokeObjectURL(url);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialDraft.id, onLoadAudioBlob]);

  // Cleanup object URLs & recorder on unmount
  useEffect(() => {
    return () => {
      for (const url of Object.values(audioUrlsRef.current)) {
        URL.revokeObjectURL(url);
      }
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
      }
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
    };
  }, []);

  // Auto-save draft on phone only (debounced) when content actually changed
  const initialFingerprintRef = useRef(
    JSON.stringify({ title: initialDraft.title, versions: initialDraft.versions })
  );
  const hasDraftChanges = (d: MuzmurDraft) =>
    JSON.stringify({ title: d.title, versions: d.versions }) !==
    initialFingerprintRef.current;

  const isFirstRenderRef = useRef(true);
  const latestDraftRef = useRef(draft);
  latestDraftRef.current = draft;

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (!isDraftMeaningful(draft) || !hasDraftChanges(draft)) return;

    setSaveStatus("saving");
    const timer = window.setTimeout(() => {
      void onSaveDraft(latestDraftRef.current).then(() => {
        setSaveStatus("saved");
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [draft, onSaveDraft]);

  // Ensure activeVersionId always points to a valid version
  const activeVersionIndex = useMemo(() => {
    const idx = draft.versions.findIndex((v) => v.id === activeVersionId);
    return idx >= 0 ? idx : 0;
  }, [draft.versions, activeVersionId]);

  const activeVersion = draft.versions[activeVersionIndex] ?? draft.versions[0];

  const updateActiveVersion = (updater: (v: DraftVersion) => DraftVersion) => {
    setDraft((prev) => {
      const nextVersions = prev.versions.map((v, i) =>
        i === activeVersionIndex ? updater(v) : v
      );
      return { ...prev, versions: nextVersions };
    });
  };

  // Manual buttons
  const handleManualRefrain = () => {
    setPreviewMode(false);
    window.requestAnimationFrame(() => {
      refrainRef.current?.focus();
      refrainRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const handleManualAddVerse = () => {
    setPreviewMode(false);
    const nextIdx = activeVersion.verses.length;
    updateActiveVersion((v) => ({
      ...v,
      verses: [...v.verses, ""],
    }));
    setEditingVerseIdx(nextIdx);
    window.requestAnimationFrame(() => {
      const el = verseRefs.current[nextIdx];
      el?.focus();
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const handleVerseDragStart = (vIdx: number, e: PointerEvent) => {
    if (activeVersion.verses.length < 2) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setEditingVerseIdx(null);
    draggingVerseIdxRef.current = vIdx;
    setDraggingVerseIdx(vIdx);
  };

  const handleVerseDragMove = (e: PointerEvent) => {
    const currentIdx = draggingVerseIdxRef.current;
    if (currentIdx === null) return;
    const pointerY = e.clientY;
    for (let i = 0; i < activeVersion.verses.length; i++) {
      if (i === currentIdx) continue;
      const row = verseRowRefs.current[i];
      if (!row) continue;
      const rect = row.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (
        (i < currentIdx && pointerY < midY) ||
        (i > currentIdx && pointerY > midY)
      ) {
        const targetIdx = i;
        updateActiveVersion((v) => {
          const next = [...v.verses];
          const [moved] = next.splice(currentIdx, 1);
          next.splice(targetIdx, 0, moved);
          return { ...v, verses: next };
        });
        draggingVerseIdxRef.current = targetIdx;
        setDraggingVerseIdx(targetIdx);
        break;
      }
    }
  };

  const handleVerseDragEnd = () => {
    draggingVerseIdxRef.current = null;
    setDraggingVerseIdx(null);
  };

  const handleManualTranslation = () => {
    setPreviewMode(false);
    if (activeVersion.translationText === null) {
      updateActiveVersion((v) => ({ ...v, translationText: "" }));
    }
    window.requestAnimationFrame(() => {
      translationRef.current?.focus();
      translationRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const handleManualAddVersion = () => {
    setPreviewMode(false);
    const newVer = createEmptyDraftVersion(draft.versions.length);
    setDraft((prev) => ({
      ...prev,
      versions: [...prev.versions, newVer],
    }));
    setActiveVersionId(newVer.id);
    setFormatFeedback(null);
  };

  const handleSplitVersion = async (versionId: string) => {
    if (draft.versions.length <= 1) return;
    const target = draft.versions.find((v) => v.id === versionId);
    if (!target) return;
    if (!window.confirm(t.confirmSplitVersion(target.label || defaultVersionLabel(0)))) {
      return;
    }
    const now = Date.now();
    const newDraftId = `draft_${now}_${Math.random().toString(36).slice(2, 7)}`;
    const firstLine = target.refrainText.split("\n").map((s) => s.trim()).find(Boolean) ?? "";
    const splitTitle =
      target.title && target.title !== draft.title
        ? target.title
        : firstLine || target.title || draft.title;
    const newVersionId = "v_1";
    const splitDraft: MuzmurDraft = {
      id: newDraftId,
      kind: "new",
      title: splitTitle,
      versions: [
        {
          ...target,
          id: newVersionId,
          label: defaultVersionLabel(0),
          title: splitTitle,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    if (target.audio?.source === "local") {
      const blob = await onLoadAudioBlob(draft.id, versionId);
      if (blob) {
        await onSaveAudioBlob(
          newDraftId,
          newVersionId,
          blob,
          target.audio.name,
          target.audio.mimeType
        );
      }
    }
    await onSaveDraft(splitDraft);
    void onRemoveAudioBlob(draft.id, versionId);
    if (audioUrlsRef.current[versionId]) {
      URL.revokeObjectURL(audioUrlsRef.current[versionId]);
      const copy = { ...audioUrlsRef.current };
      delete copy[versionId];
      audioUrlsRef.current = copy;
      setLocalAudioUrls(copy);
    }
    setDraft((prev) => {
      const remaining = prev.versions.filter((v) => v.id !== versionId);
      setActiveVersionId(remaining[0]?.id ?? "");
      return { ...prev, versions: remaining };
    });
    setFormatFeedback(null);
  };

  const handleRemoveVersion = (versionId: string) => {
    if (draft.versions.length <= 1) return;
    const target = draft.versions.find((v) => v.id === versionId);
    if (!target) return;
    if (!window.confirm(t.confirmRemoveVersion(target.label || defaultVersionLabel(0)))) {
      return;
    }
    void onRemoveAudioBlob(draft.id, versionId);
    if (audioUrlsRef.current[versionId]) {
      URL.revokeObjectURL(audioUrlsRef.current[versionId]);
      const copy = { ...audioUrlsRef.current };
      delete copy[versionId];
      audioUrlsRef.current = copy;
      setLocalAudioUrls(copy);
    }
    setDraft((prev) => {
      const remaining = prev.versions.filter((v) => v.id !== versionId);
      setActiveVersionId(remaining[0]?.id ?? "");
      return { ...prev, versions: remaining };
    });
    setFormatFeedback(null);
  };

  // Light auto format + undo
  const handleLightAutoFormat = () => {
    const previousSnapshot: DraftVersion = {
      ...activeVersion,
      verses: [...activeVersion.verses],
    };
    const result = lightAutoFormatVersion(activeVersion);
    if (result.changed) {
      updateActiveVersion(() => result.formatted);
    }
    setFormatFeedback({
      versionId: activeVersion.id,
      changed: result.changed,
      summary: result.summary,
      previousVersion: previousSnapshot,
    });
  };

  const handleUndoAutoFormat = () => {
    if (!formatFeedback) return;
    const { versionId, previousVersion } = formatFeedback;
    setDraft((prev) => ({
      ...prev,
      versions: prev.versions.map((v) => (v.id === versionId ? previousVersion : v)),
    }));
    setFormatFeedback(null);
  };

  // Apply scanned or pasted text into the local draft ONLY (never publishes)
  const handleApplyImportedText = (text: string, target: ApplyTarget) => {
    const cleaned = text.trim();
    if (!cleaned) return;

    if (target === "replace-refrain-format") {
      const previousSnapshot: DraftVersion = {
        ...activeVersion,
        verses: [...activeVersion.verses],
      };
      const updatedVersion: DraftVersion = {
        ...activeVersion,
        refrainText: cleaned,
      };
      const result = lightAutoFormatVersion(updatedVersion);
      updateActiveVersion(() => result.formatted);
      setFormatFeedback({
        versionId: activeVersion.id,
        changed: true,
        summary: result.summary,
        previousVersion: previousSnapshot,
      });
      return;
    }

    if (target === "replace-refrain") {
      updateActiveVersion((v) => ({ ...v, refrainText: cleaned }));
      return;
    }

    if (target === "append-refrain") {
      updateActiveVersion((v) => ({
        ...v,
        refrainText: v.refrainText.trim()
          ? `${v.refrainText.trim()}\n${cleaned}`
          : cleaned,
      }));
      return;
    }

    if (target === "add-verse") {
      updateActiveVersion((v) => ({
        ...v,
        verses: [...v.verses, cleaned],
      }));
      return;
    }

    if (target === "translation") {
      updateActiveVersion((v) => ({
        ...v,
        translationText:
          v.translationText && v.translationText.trim()
            ? `${v.translationText.trim()}\n${cleaned}`
            : cleaned,
      }));
    }
  };

  const handleOpenPastePanel = async () => {
    const nextOpen = !showPastePanel;
    setShowPastePanel(nextOpen);
    setPasteNotice(null);
    if (nextOpen) {
      setShowScanPanel(false);
      window.requestAnimationFrame(() => {
        pasteTextareaRef.current?.focus();
      });
    }
  };

  const handleReadClipboard = async () => {
    setPasteNotice(null);
    if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
      try {
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) {
          setPasteText(clip);
          return;
        }
      } catch {
        // Browsers often require a manual paste gesture (e.g., iOS Safari)
      }
    }
    setPasteNotice(t.pasteClipboardBlocked);
    pasteTextareaRef.current?.focus();
  };

  // Recording from phone: attach file or recorded blob
  const attachAudioBlob = async (blob: Blob, name: string, mimeType: string) => {
    const versionId = activeVersion.id;
    await onSaveAudioBlob(draft.id, versionId, blob, name, mimeType);
    const url = URL.createObjectURL(blob);
    if (audioUrlsRef.current[versionId]) {
      URL.revokeObjectURL(audioUrlsRef.current[versionId]);
    }
    const nextMap = { ...audioUrlsRef.current, [versionId]: url };
    audioUrlsRef.current = nextMap;
    setLocalAudioUrls(nextMap);

    updateActiveVersion((v) => ({
      ...v,
      audio: {
        source: "local",
        name,
        mimeType: mimeType || blob.type || "audio/mp4",
        size: blob.size,
      },
    }));
  };

  const handleFileChange = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setRecordingError(null);
    await attachAudioBlob(file, file.name, file.type || "audio/mp4");
    input.value = "";
  };

  const stopMicRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setIsRecording(false);
  };

  const startMicRecording = async () => {
    setRecordingError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setRecordingError(t.micUnsupportedError);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : MediaRecorder.isTypeSupported("audio/webm")
            ? "audio/webm"
            : "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const finalType = recorder.mimeType || mimeType || "audio/webm";
        const ext = finalType.includes("mp4")
          ? "m4a"
          : finalType.includes("ogg")
            ? "ogg"
            : "webm";
        const blob = new Blob(recordedChunksRef.current, { type: finalType });
        stream.getTracks().forEach((tr) => tr.stop());
        mediaStreamRef.current = null;
        if (blob.size > 0) {
          const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, "-");
          void attachAudioBlob(blob, `recording-${stamp}.${ext}`, finalType);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setRecordingError(t.micPermissionError);
    }
  };

  const handleRemoveRecording = async () => {
    const versionId = activeVersion.id;
    await onRemoveAudioBlob(draft.id, versionId);
    if (audioUrlsRef.current[versionId]) {
      URL.revokeObjectURL(audioUrlsRef.current[versionId]);
      const copy = { ...audioUrlsRef.current };
      delete copy[versionId];
      audioUrlsRef.current = copy;
      setLocalAudioUrls(copy);
    }
    updateActiveVersion((v) => ({ ...v, audio: null }));
  };

  // Preview mode: build exact Muzmur for LyricsView
  const previewMuzmur: Muzmur = useMemo(
    () => draftToMuzmur(draft, localAudioUrls),
    [draft, localAudioUrls]
  );

  const handlePreviewPlay = (_m: Muzmur, version: MuzmurVersion) => {
    if (!version.audio) return;
    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio();
      previewAudioRef.current.addEventListener("ended", () => {
        setPreviewIsPlaying(false);
      });
      previewAudioRef.current.addEventListener("pause", () => {
        setPreviewIsPlaying(false);
      });
      previewAudioRef.current.addEventListener("play", () => {
        setPreviewIsPlaying(true);
      });
      previewAudioRef.current.addEventListener("timeupdate", () => {
        setPreviewCurrentTime(previewAudioRef.current?.currentTime ?? 0);
      });
    }
    const audioEl = previewAudioRef.current;
    const src = version.audio.url.startsWith("blob:")
      ? version.audio.url
      : resolveAudioAbsoluteUrl(version.audio.url);

    if (previewPlayingVersionId === version.id && previewIsPlaying) {
      audioEl.pause();
      return;
    }

    if (audioEl.src !== src) {
      audioEl.src = src;
      setPreviewCurrentTime(0);
    }
    setPreviewPlayingVersionId(version.id);
    void audioEl.play().catch(() => {
      setPreviewIsPlaying(false);
    });
  };

  const handlePreviewSeek = (time: number) => {
    if (!previewAudioRef.current) return;
    const clamped = Math.max(0, Math.min(previewAudioRef.current.duration || Infinity, time));
    previewAudioRef.current.currentTime = clamped;
    setPreviewCurrentTime(clamped);
  };

  // Stop preview audio when leaving preview
  useEffect(() => {
    if (!previewMode && previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewIsPlaying(false);
    }
  }, [previewMode]);

  const handleClose = async () => {
    if (publishing) return;
    if (isRecording) stopMicRecording();
    if (
      isDraftMeaningful(latestDraftRef.current) &&
      hasDraftChanges(latestDraftRef.current)
    ) {
      await onSaveDraft(latestDraftRef.current);
    }
    onClose();
  };

  const cancelPublishCountdown = () => {
    if (publishCountdownTimerRef.current !== null) {
      window.clearInterval(publishCountdownTimerRef.current);
      publishCountdownTimerRef.current = null;
    }
    setPublishCountdown(null);
  };

  useEffect(() => {
    return () => {
      if (publishCountdownTimerRef.current !== null) {
        window.clearInterval(publishCountdownTimerRef.current);
      }
    };
  }, []);

  const startPublishCountdown = () => {
    if (publishing || publishCountdown !== null) return;
    setPublishError(null);
    let remaining = 3;
    setPublishCountdown(remaining);
    publishCountdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        cancelPublishCountdown();
        void handlePublish();
      } else {
        setPublishCountdown(remaining);
      }
    }, 1000);
  };

  const handleSaveDraftAndClose = async () => {
    if (publishing) return;
    cancelPublishCountdown();
    if (isRecording) stopMicRecording();
    if (isDraftMeaningful(latestDraftRef.current)) {
      await onSaveDraft(latestDraftRef.current);
      setSaveStatus("saved");
    }
    onClose();
  };

  const toggleTargetPlaylist = (playlistId: string) => {
    setDraft((prev) => {
      const current = prev.targetPlaylistIds ?? [];
      const exists = current.includes(playlistId);
      return {
        ...prev,
        targetPlaylistIds: exists
          ? current.filter((id) => id !== playlistId)
          : [...current, playlistId],
      };
    });
  };

  const handlePublish = async () => {
    if (publishing) return;
    if (isRecording) stopMicRecording();
    setPublishError(null);
    setPublishing(true);
    setPublishProgress({ stage: "checking", percent: 5 });

    // Always save draft to phone first so it is preserved if anything fails
    const currentDraft = latestDraftRef.current;
    if (isDraftMeaningful(currentDraft)) {
      await onSaveDraft(currentDraft);
    }

    try {
      await onPublishDraft(currentDraft, (p) => setPublishProgress(p));
    } catch (err) {
      setPublishError(
        err instanceof Error ? err.message : "Publishing failed. Please try again."
      );
      setPublishProgress(null);
    } finally {
      setPublishing(false);
    }
  };

  const publishStageLabel = (p: PublishProgress): string => {
    switch (p.stage) {
      case "checking":
        return t.publishStageChecking;
      case "loading-ffmpeg":
        return t.publishStageLoadingFfmpeg;
      case "compressing":
        return t.publishStageCompressing(p.percent, p.detail);
      case "uploading":
        return t.publishStageUploading;
      case "done":
        return t.publishStageDone;
    }
  };

  const activeAudioPreviewUrl = useMemo(() => {
    if (!activeVersion.audio) return null;
    if (activeVersion.audio.source === "local") {
      return localAudioUrls[activeVersion.id] ?? null;
    }
    if (activeVersion.audio.existingAudio) {
      return resolveAudioAbsoluteUrl(activeVersion.audio.existingAudio.url);
    }
    return null;
  }, [activeVersion, localAudioUrls]);

  const stats = computeDraftVersionStats(activeVersion);
  const autoLengthText = t.lengthAuto(
    stats.lineCount <= 4 ? t.shortLabel : t.longLabel,
    stats.lineCount
  );

  // ===== STUDENT PREVIEW MODE =====
  if (previewMode) {
    return (
      <div class="editor-preview-wrapper">
        <div class="editor-preview-bar" role="status">
          <span class="editor-preview-banner-text">{t.previewBanner}</span>
          <button
            type="button"
            class="primary-btn compact"
            onClick={() => setPreviewMode(false)}
          >
            {t.backToEditor}
          </button>
        </div>

        <LyricsView
          t={t}
          muzmur={previewMuzmur}
          activeVersionId={activeVersion.id}
          onSelectVersion={(vid) => setActiveVersionId(vid)}
          fontSize={fontSize}
          onFontSizeChange={onFontSizeChange}
          currentPlayingVersionId={previewPlayingVersionId}
          isPlaying={previewIsPlaying}
          currentTime={previewCurrentTime}
          onSeekTo={handlePreviewSeek}
          onPlayVersion={handlePreviewPlay}
          isFavorite={previewFavorite}
          onToggleFavorite={() => setPreviewFavorite((f) => !f)}
          onOpenAddToPlaylist={() => {}}
        />
      </div>
    );
  }

  // ===== EDITOR MODE =====
  const editorToolItems: ActionSheetItem[] = [
    {
      id: "fullscreen",
      label: t.fullscreenEdit,
      disabled: publishing,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 3 21 3 21 9" />
          <polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        setFullscreenField({ kind: "refrain" });
      },
    },
    {
      id: "preview",
      label: t.previewAsStudent,
      disabled: publishing,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        setPreviewMode(true);
      },
    },
    ...(activeAudioPreviewUrl && stats.lineCount > 0
      ? [
          {
            id: "sync-lyrics",
            label: t.syncOpenRecorder,
            detail:
              activeVersion.syncedLyrics && activeVersion.syncedLyrics.length > 0
                ? t.syncCuesCount(activeVersion.syncedLyrics.length)
                : undefined,
            active: Boolean(
              activeVersion.syncedLyrics && activeVersion.syncedLyrics.length > 0
            ),
            disabled: publishing,
            icon: (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 12h2" />
                <path d="M10 8v8" />
                <path d="M14 5v14" />
                <path d="M18 9v6" />
              </svg>
            ),
            onClick: () => {
              setToolsMenuOpen(false);
              setSyncRecorderOpen(true);
            },
          } as ActionSheetItem,
        ]
      : []),
    {
      id: "scan",
      label: t.scanPhoto,
      disabled: publishing,
      active: showScanPanel,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        setShowScanPanel((open) => !open);
        setShowPastePanel(false);
      },
    },
    {
      id: "paste",
      label: t.pasteFromApp,
      disabled: publishing,
      active: showPastePanel,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        void handleOpenPastePanel();
      },
    },
    {
      id: "autoformat",
      label: t.lightAutoFormat,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        handleLightAutoFormat();
      },
    },
    {
      id: "add-verse",
      label: t.manualVerse,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        handleManualAddVerse();
      },
    },
    {
      id: "translation",
      label: t.manualTranslation,
      active: activeVersion.translationText !== null,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 8l6 6" />
          <path d="M4 14l6-6 2-3" />
          <path d="M2 5h12" />
          <path d="M7 2h1" />
          <path d="M22 22l-5-10-5 10" />
          <path d="M14 18h6" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        handleManualTranslation();
      },
    },
    {
      id: "add-version",
      label: t.manualAddVersion,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        handleManualAddVersion();
      },
    },
    {
      id: "refrain",
      label: t.manualRefrain,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="14" y2="12" />
          <line x1="4" y1="18" x2="18" y2="18" />
        </svg>
      ),
      onClick: () => {
        setToolsMenuOpen(false);
        handleManualRefrain();
      },
    },
  ];

  if (draft.sourceMuzmurId && onOpenMoveSheet) {
    editorToolItems.push(
      {
        id: "pull-version",
        label: t.pullExistingAsVersion,
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16 3h5v5" />
            <path d="M4 20L21 3" />
          </svg>
        ),
        onClick: () => {
          setToolsMenuOpen(false);
          onOpenMoveSheet({ targetId: draft.sourceMuzmurId });
        },
      },
      {
        id: "move-into",
        label: t.moveThisIntoAnother,
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 16v5h-5" />
            <path d="M15 15l6 6" />
          </svg>
        ),
        onClick: () => {
          setToolsMenuOpen(false);
          onOpenMoveSheet({ sourceId: draft.sourceMuzmurId });
        },
      }
    );
  }

  const editorDangerItems: ActionSheetItem[] =
    draft.versions.length > 1
      ? [
          {
            id: "remove-version",
            label: t.removeVersion,
            danger: true,
            icon: (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              </svg>
            ),
            onClick: () => {
              setToolsMenuOpen(false);
              handleRemoveVersion(activeVersion.id);
            },
          },
        ]
      : [];

  return (
    <>
      <TopBar
        t={t}
        showBack={true}
        title={draft.kind === "edit" ? t.editorEditTitle : t.editorNewTitle}
        onBack={() => void handleClose()}
        rightActions={
          <>
            <button
              type="button"
              class="top-bar-icon-btn"
              disabled={publishing || publishCountdown !== null}
              onClick={() => void handleSaveDraftAndClose()}
              aria-label={t.saveDraftBtn}
              title={t.saveDraftBtn}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
            </button>
            <button
              type="button"
              class="primary-btn compact"
              disabled={publishing || publishCountdown !== null}
              onClick={startPublishCountdown}
            >
              {publishing ? t.publishing : t.publishToGitHub}
            </button>
            <button
              type="button"
              class="top-bar-icon-btn"
              disabled={publishing}
              onClick={() => setToolsMenuOpen(true)}
              aria-label={t.editorToolsTitle}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="12" cy="19" r="2" />
              </svg>
            </button>
          </>
        }
      />

      <main class="page-container editor-page">
        <p class="editor-save-status" role="status" aria-live="polite">
          {saveStatus === "saving"
            ? t.draftSaving
            : saveStatus === "saved" || isDraftMeaningful(draft)
              ? t.draftSavedOnPhone
              : t.addLocalOnlyNote}
        </p>

      {/* 850 MB audio repository warning */}
      {audioRepoWarning && audioRepoSizeMB !== null && (
        <div class="warning-banner" role="alert">
          {t.audioRepoWarning(audioRepoSizeMB)}
        </div>
      )}

      {/* Cancelable publish countdown */}
      {publishCountdown !== null && !publishing && (
        <section class="publish-progress-card" role="status" aria-live="polite">
          <div class="publish-progress-row">
            <span class="publish-progress-label">
              {t.publishingInSeconds(publishCountdown)}
            </span>
            <button
              type="button"
              class="ghost-btn compact danger"
              onClick={cancelPublishCountdown}
            >
              {t.cancel}
            </button>
          </div>
        </section>
      )}

      {/* Live publish progress */}
      {publishing && publishProgress && (
        <section class="publish-progress-card" role="status" aria-live="polite">
          <div class="publish-progress-row">
            <span class="publish-progress-label">
              {publishStageLabel(publishProgress)}
            </span>
            <span class="publish-progress-pct">{publishProgress.percent}%</span>
          </div>
          <div class="publish-progress-track">
            <div
              class="publish-progress-fill"
              style={{ width: `${Math.max(4, publishProgress.percent)}%` }}
            />
          </div>
        </section>
      )}

      {/* Publish error — draft is kept safely and can be retried */}
      {publishError && !publishing && (
        <section class="publish-error-card" role="alert">
          <p class="publish-error-message">{publishError}</p>
          <p class="publish-error-hint">{t.publishErrorHint}</p>
          <div class="publish-error-actions">
            <button
              type="button"
              class="primary-btn compact"
              onClick={() => void handlePublish()}
            >
              {t.retry}
            </button>
            <button
              type="button"
              class="secondary-btn compact"
              onClick={() => setPublishError(null)}
            >
              {t.dismiss}
            </button>
          </div>
        </section>
      )}

      {/* Main Title */}
      <section class="editor-card">
        <label class="field-label" for="editor-title-input">
          {t.fieldTitleLabel}
        </label>
        <input
          id="editor-title-input"
          type="text"
          class="text-input"
          value={draft.title}
          onInput={(e) => {
            const val = e.currentTarget.value;
            setDraft((prev) => ({ ...prev, title: val }));
          }}
          placeholder={t.fieldTitlePlaceholder}
        />
      </section>

      {/* Version tabs (when 2+ versions) */}
      {draft.versions.length > 1 && (
        <section class="editor-versions-bar" aria-label={t.versionsLabel}>
          <div class="version-tabs" role="tablist">
            {draft.versions.map((v, idx) => {
              const selected = v.id === activeVersion.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  class={`version-tab ${selected ? "active" : ""}`}
                  onClick={() => {
                    setActiveVersionId(v.id);
                    setFormatFeedback(null);
                  }}
                >
                  {v.label.trim() || defaultVersionLabel(idx)}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Optional Scan Photo (Tesseract.js OCR, admin-only, draft-only) */}
      {showScanPanel && (
        <ScanPhotoPanel
          t={t}
          hasExistingRefrain={activeVersion.refrainText.trim().length > 0}
          onApplyText={handleApplyImportedText}
          onClose={() => setShowScanPanel(false)}
        />
      )}

      {/* Optional Paste Text from another app (draft-only) */}
      {showPastePanel && (
        <section class="editor-card paste-panel" aria-label={t.pastePanelTitle}>
          <div class="scan-panel-header">
            <div>
              <h3 class="scan-panel-title">{t.pastePanelTitle}</h3>
              <p class="scan-draft-note">{t.pastePanelHint}</p>
            </div>
            <button
              type="button"
              class="secondary-btn compact"
              onClick={() => setShowPastePanel(false)}
            >
              {t.dismiss}
            </button>
          </div>

          <div class="scan-source-bar">
            <button
              type="button"
              class="secondary-btn compact"
              onClick={() => void handleReadClipboard()}
            >
              {t.pasteReadClipboard}
            </button>
          </div>

          {pasteNotice && (
            <p class="scan-hint-small" role="status">
              {pasteNotice}
            </p>
          )}

          <textarea
            ref={pasteTextareaRef}
            class="text-area"
            rows={6}
            value={pasteText}
            onInput={(e) => {
              setPasteText(e.currentTarget.value);
              setPasteNotice(null);
            }}
            placeholder={t.pasteTextareaPlaceholder}
          />

          <div class="scan-apply-actions">
            <button
              type="button"
              class="primary-btn compact"
              disabled={!pasteText.trim()}
              onClick={() => {
                handleApplyImportedText(pasteText, "replace-refrain-format");
                setPasteNotice(t.scanAppliedNotice);
              }}
            >
              {t.pasteApplyAutoFormat}
            </button>
            <button
              type="button"
              class="secondary-btn compact"
              disabled={!pasteText.trim()}
              onClick={() => {
                handleApplyImportedText(
                  pasteText,
                  activeVersion.refrainText.trim()
                    ? "append-refrain"
                    : "replace-refrain"
                );
                setPasteNotice(t.scanAppliedNotice);
              }}
            >
              {activeVersion.refrainText.trim()
                ? t.scanAppendRefrain
                : t.scanApplyRefrain}
            </button>
            <button
              type="button"
              class="secondary-btn compact"
              disabled={!pasteText.trim()}
              onClick={() => {
                handleApplyImportedText(pasteText, "add-verse");
                setPasteNotice(t.scanAppliedNotice);
              }}
            >
              {t.scanApplyVerse}
            </button>
            <button
              type="button"
              class="secondary-btn compact"
              disabled={!pasteText.trim()}
              onClick={() => {
                handleApplyImportedText(pasteText, "translation");
                setPasteNotice(t.scanAppliedNotice);
              }}
            >
              {t.scanApplyTranslation}
            </button>
          </div>
        </section>
      )}

      {/* Auto-format result & undo banner */}
      {formatFeedback && formatFeedback.versionId === activeVersion.id && (
        <section class="autoformat-banner" role="status" aria-live="polite">
          <div class="autoformat-banner-body">
            <strong class="autoformat-title">
              {formatFeedback.changed
                ? t.autoFormatDoneTitle
                : t.autoFormatNoChanges}
            </strong>
            {formatFeedback.changed && (
              <ul class="autoformat-summary-list">
                {formatFeedback.summary.trimmedSpacesOrLines > 0 && (
                  <li>
                    {t.autoFormatTrimmed(formatFeedback.summary.trimmedSpacesOrLines)}
                  </li>
                )}
                {formatFeedback.summary.repeatMarksTidied > 0 && (
                  <li>
                    {t.autoFormatRepeats(formatFeedback.summary.repeatMarksTidied)}
                  </li>
                )}
                {formatFeedback.summary.azDetected > 0 && (
                  <li>{t.autoFormatAz(formatFeedback.summary.azDetected)}</li>
                )}
                {formatFeedback.summary.translationDetected && (
                  <li>{t.autoFormatTranslation}</li>
                )}
              </ul>
            )}
          </div>
          <div class="autoformat-banner-actions">
            {formatFeedback.changed && (
              <button
                type="button"
                class="primary-btn compact"
                onClick={handleUndoAutoFormat}
              >
                {t.undo}
              </button>
            )}
            <button
              type="button"
              class="secondary-btn compact"
              onClick={() => setFormatFeedback(null)}
            >
              {t.dismiss}
            </button>
          </div>
        </section>
      )}

      {/* Version metadata (shown prominently when 2+ versions, or compact optional fields) */}
      <section class="editor-card">
        {draft.versions.length > 1 && (
          <div class="editor-grid-two">
            <div class="form-field">
              <label class="field-label" for="editor-version-label">
                {t.fieldVersionLabel}
              </label>
              <input
                id="editor-version-label"
                type="text"
                class="text-input"
                value={activeVersion.label}
                onInput={(e) => {
                  const val = e.currentTarget.value;
                  updateActiveVersion((v) => ({ ...v, label: val }));
                }}
                placeholder={t.fieldVersionLabelPlaceholder}
              />
            </div>

            <div class="form-field">
              <label class="field-label" for="editor-version-title">
                {t.fieldVersionTitleLabel}{" "}
                <span class="optional-tag">({t.optionalTag})</span>
              </label>
              <input
                id="editor-version-title"
                type="text"
                class="text-input"
                value={activeVersion.title}
                onInput={(e) => {
                  const val = e.currentTarget.value;
                  updateActiveVersion((v) => ({ ...v, title: val }));
                }}
                placeholder={t.fieldVersionTitlePlaceholder}
              />
            </div>
          </div>
        )}

        <div class="form-field">
          <span class="field-label">{t.fieldLengthLabel}</span>
          <div class="segmented-control" role="group" aria-label={t.fieldLengthLabel}>
            {(["auto", "short", "long"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                class={`seg-btn ${activeVersion.lengthOverride === mode ? "active" : ""}`}
                onClick={() =>
                  updateActiveVersion((v) => ({ ...v, lengthOverride: mode }))
                }
              >
                {mode === "auto"
                  ? t.themeAuto
                  : mode === "short"
                    ? t.shortLabel
                    : t.longLabel}
              </button>
            ))}
          </div>
          <span class="field-hint">{autoLengthText}</span>
        </div>

        {draft.versions.length > 1 && (
          <div class="editor-version-footer">
            <button
              type="button"
              class="secondary-btn compact"
              onClick={() => void handleSplitVersion(activeVersion.id)}
            >
              {t.splitVersion}
            </button>
            <button
              type="button"
              class="danger-link-btn"
              onClick={() => handleRemoveVersion(activeVersion.id)}
            >
              {t.removeVersion}
            </button>
          </div>
        )}
      </section>

      {/* Refrain */}
      <section class="editor-card">
        <div class="editor-section-header">
          <label class="field-label" for="editor-refrain-input">
            {t.fieldRefrainLabel}
          </label>
          <button
            type="button"
            class="icon-mini-btn"
            aria-label={t.fullscreenEdit}
            title={t.fullscreenEdit}
            onClick={() => setFullscreenField({ kind: "refrain" })}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          </button>
        </div>
        <textarea
          ref={refrainRef}
          id="editor-refrain-input"
          class="text-area"
          rows={4}
          value={activeVersion.refrainText}
          onInput={(e) => {
            const val = e.currentTarget.value;
            updateActiveVersion((v) => ({ ...v, refrainText: val }));
          }}
          placeholder={t.fieldRefrainPlaceholder}
        />
      </section>

      {/* Verses — Option 3: Unified Grouped Sheet with drag-to-reorder & Done lock */}
      {activeVersion.verses.length > 0 && (
        <div class="verses-sheet-wrap">
          <div class="verses-sheet-header">
            <span class="verses-sheet-count">
              {t.manualVerse} ({activeVersion.verses.length})
            </span>
            <button
              type="button"
              class="icon-mini-btn verses-sheet-add-icon"
              aria-label={t.manualVerse}
              title={t.manualVerse}
              onClick={handleManualAddVerse}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
          </div>

          <section class="verses-grouped-sheet">
            {activeVersion.verses.map((verseText, vIdx) => {
              const isEditing = editingVerseIdx === vIdx;
              const isDragging = draggingVerseIdx === vIdx;
              const numLabel = String(vIdx + 1).padStart(2, "0");
              const firstLine =
                verseText
                  .split("\n")
                  .map((l) => l.trim())
                  .find((l) => l.length > 0) || "";

              return (
                <div
                  key={vIdx}
                  ref={(el) => {
                    verseRowRefs.current[vIdx] = el;
                  }}
                  class={`verse-sheet-row ${isEditing ? "is-editing" : ""} ${isDragging ? "is-dragging" : ""}`}
                >
                  {isEditing ? (
                    <>
                      <div class="verse-sheet-row-top">
                        <div class="verse-sheet-left">
                          <span
                            class="verse-drag-handle"
                            role="button"
                            tabIndex={-1}
                            aria-label="Drag to reorder"
                            onPointerDown={(e) => handleVerseDragStart(vIdx, e)}
                            onPointerMove={handleVerseDragMove}
                            onPointerUp={handleVerseDragEnd}
                            onPointerCancel={handleVerseDragEnd}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                              <circle cx="9" cy="6" r="1.7" />
                              <circle cx="15" cy="6" r="1.7" />
                              <circle cx="9" cy="12" r="1.7" />
                              <circle cx="15" cy="12" r="1.7" />
                              <circle cx="9" cy="18" r="1.7" />
                              <circle cx="15" cy="18" r="1.7" />
                            </svg>
                          </span>
                          <label
                            class="verse-sheet-badge"
                            for={`editor-verse-${vIdx}`}
                          >
                            {numLabel} · አዝ፡-
                          </label>
                        </div>

                        <div class="editor-section-actions">
                          <button
                            type="button"
                            class="icon-mini-btn"
                            aria-label={t.fullscreenEdit}
                            title={t.fullscreenEdit}
                            onClick={() =>
                              setFullscreenField({ kind: "verse", index: vIdx })
                            }
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <polyline points="15 3 21 3 21 9" />
                              <polyline points="9 21 3 21 3 15" />
                              <line x1="21" y1="3" x2="14" y2="10" />
                              <line x1="3" y1="21" x2="10" y2="14" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            class="icon-mini-btn verse-done-btn"
                            aria-label={t.done}
                            title={t.done}
                            onClick={() => setEditingVerseIdx(null)}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            class="icon-mini-btn verse-trash-btn"
                            aria-label={t.removeSection}
                            title={t.removeSection}
                            onClick={() => {
                              updateActiveVersion((v) => ({
                                ...v,
                                verses: v.verses.filter((_, i) => i !== vIdx),
                              }));
                              setEditingVerseIdx(null);
                            }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6" />
                              <path d="M14 11v6" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      <textarea
                        ref={(el) => {
                          verseRefs.current[vIdx] = el;
                        }}
                        id={`editor-verse-${vIdx}`}
                        class="text-area verse-sheet-textarea"
                        rows={3}
                        value={verseText}
                        onInput={(e) => {
                          const val = e.currentTarget.value;
                          updateActiveVersion((v) => ({
                            ...v,
                            verses: v.verses.map((item, i) =>
                              i === vIdx ? val : item
                            ),
                          }));
                        }}
                        placeholder={t.fieldVersePlaceholder}
                      />
                    </>
                  ) : (
                    <div class="verse-sheet-row-top">
                      <div class="verse-sheet-left verse-sheet-locked-main">
                        <span
                          class="verse-drag-handle"
                          role="button"
                          tabIndex={-1}
                          aria-label="Drag to reorder"
                          onPointerDown={(e) => handleVerseDragStart(vIdx, e)}
                          onPointerMove={handleVerseDragMove}
                          onPointerUp={handleVerseDragEnd}
                          onPointerCancel={handleVerseDragEnd}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <circle cx="9" cy="6" r="1.7" />
                            <circle cx="15" cy="6" r="1.7" />
                            <circle cx="9" cy="12" r="1.7" />
                            <circle cx="15" cy="12" r="1.7" />
                            <circle cx="9" cy="18" r="1.7" />
                            <circle cx="15" cy="18" r="1.7" />
                          </svg>
                        </span>
                        <div class="verse-sheet-preview-col">
                          <span class="verse-sheet-badge">
                            {numLabel} · አዝ፡-
                          </span>
                          <span
                            class={`verse-sheet-preview-text ${!firstLine ? "is-empty" : ""}`}
                          >
                            {firstLine || t.fieldVersePlaceholder}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        class="icon-mini-btn verse-edit-btn"
                        aria-label={t.editMuzmur}
                        title={t.editMuzmur}
                        onClick={() => {
                          setEditingVerseIdx(vIdx);
                          window.requestAnimationFrame(() => {
                            verseRefs.current[vIdx]?.focus();
                          });
                        }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* Optional Translation */}
      {activeVersion.translationText !== null && (
        <section class="editor-card translation-editor-card">
          <div class="editor-section-header">
            <label class="field-label" for="editor-translation-input">
              {t.fieldTranslationLabel}{" "}
              <span class="optional-tag">({t.optionalTag})</span>
            </label>
            <div class="editor-section-actions">
              <button
                type="button"
                class="icon-mini-btn"
                aria-label={t.fullscreenEdit}
                title={t.fullscreenEdit}
                onClick={() => setFullscreenField({ kind: "translation" })}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
              </button>
              <button
                type="button"
                class="danger-link-btn"
                onClick={() =>
                  updateActiveVersion((v) => ({ ...v, translationText: null }))
                }
              >
                {t.removeSection}
              </button>
            </div>
          </div>
          <textarea
            ref={translationRef}
            id="editor-translation-input"
            class="text-area"
            rows={3}
            value={activeVersion.translationText}
            onInput={(e) => {
              const val = e.currentTarget.value;
              updateActiveVersion((v) => ({ ...v, translationText: val }));
            }}
            placeholder={t.fieldTranslationPlaceholder}
          />
        </section>
      )}

      {/* Recording from phone */}
      <section class="editor-card">
        <div class="editor-section-header">
          <span class="field-label">
            {t.recordingSection}{" "}
            <span class="optional-tag">({t.optionalTag})</span>
          </span>
          {activeVersion.audio && (
            <span class="audio-source-tag">
              {activeVersion.audio.source === "local"
                ? t.phoneRecordingTag
                : t.existingRecordingTag}
            </span>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.m4a,.mp3,.wav,.ogg,.opus,.aac,.flac,.amr"
          class="sr-only"
          onChange={(e) => void handleFileChange(e)}
        />

        <div class="recording-actions">
          <button
            type="button"
            class="secondary-btn compact"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRecording}
          >
            {t.chooseAudioFile}
          </button>

          {!isRecording ? (
            <button
              type="button"
              class="secondary-btn compact"
              onClick={() => void startMicRecording()}
            >
              {t.recordFromMic}
            </button>
          ) : (
            <button
              type="button"
              class="danger-btn compact"
              onClick={stopMicRecording}
            >
              {t.stopRecording} ({recordingSeconds}s)
            </button>
          )}
        </div>

        {isRecording && (
          <p class="recording-live-pill" role="status">
            <span class="recording-dot" aria-hidden="true" />
            {t.recordingLive(recordingSeconds)}
          </p>
        )}

        {recordingError && (
          <p class="field-error" role="alert">
            {recordingError}
          </p>
        )}

        {activeVersion.audio && (
          <div class="attached-audio-box">
            <div class="attached-audio-meta">
              <span class="attached-audio-name">{activeVersion.audio.name}</span>
              <span class="attached-audio-size">
                {formatBytes(activeVersion.audio.size)}
              </span>
            </div>
            {activeAudioPreviewUrl && (
              <audio
                class="attached-audio-player"
                controls
                preload="metadata"
                src={activeAudioPreviewUrl}
              />
            )}
            <div class="attached-audio-actions">
              {activeAudioPreviewUrl && stats.lineCount > 0 && (
                <button
                  type="button"
                  class="secondary-btn compact sync-launch-btn"
                  onClick={() => setSyncRecorderOpen(true)}
                  disabled={publishing}
                >
                  <span>{t.syncOpenRecorder}</span>
                  {activeVersion.syncedLyrics && activeVersion.syncedLyrics.length > 0 && (
                    <span class="sync-launch-count">
                      {t.syncCuesCount(activeVersion.syncedLyrics.length)}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                class="danger-link-btn"
                onClick={() => void handleRemoveRecording()}
              >
                {t.removeRecording}
              </button>
            </div>
          </div>
        )}
      </section>

      {playlists.length > 0 && (
        <section class="editor-card">
          <details class="help-item">
            <summary>
              {t.addToPlaylistsOptional}
              {(draft.targetPlaylistIds?.length ?? 0) > 0
                ? ` (${draft.targetPlaylistIds!.length})`
                : ""}
            </summary>
            <div
              class="filter-chip-grid"
              role="group"
              aria-label={t.addToPlaylistsOptional}
              style={{ marginTop: "10px" }}
            >
              {playlists.map((pl) => {
                const selected = (draft.targetPlaylistIds ?? []).includes(pl.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    class={`filter-icon-chip ${selected ? "active" : ""}`}
                    aria-pressed={selected}
                    disabled={publishing}
                    onClick={() => toggleTargetPlaylist(pl.id)}
                  >
                    {pl.name}
                  </button>
                );
              })}
            </div>
          </details>
        </section>
      )}

      {syncRecorderOpen && activeAudioPreviewUrl && (() => {
        const previewVer =
          previewMuzmur.versions?.find((v) => v.id === activeVersion.id) ??
          previewMuzmur;
        return (
          <SyncLyricsRecorder
            t={t}
            title={activeVersion.title.trim() || draft.title.trim() || t.untitledDraft}
            audioUrl={activeAudioPreviewUrl}
            refrain={previewVer.refrain}
            verses={previewVer.verses}
            initialCues={activeVersion.syncedLyrics}
            onSave={(nextCues) => {
              updateActiveVersion((v) => ({ ...v, syncedLyrics: nextCues }));
              setSyncRecorderOpen(false);
            }}
            onClose={() => setSyncRecorderOpen(false)}
          />
        );
      })()}

      {/* Move shortcuts moved into ⋯ menu */}
      <ActionSheet
        isOpen={toolsMenuOpen}
        title={t.editorToolsTitle}
        closeLabel={t.done}
        onClose={() => setToolsMenuOpen(false)}
        items={editorToolItems}
        dangerItems={editorDangerItems}
      />

      {fullscreenField && (() => {
        const fsTitle =
          fullscreenField.kind === "refrain"
            ? t.fieldRefrainLabel
            : fullscreenField.kind === "verse"
              ? t.fieldVerseLabel(fullscreenField.index + 1)
              : t.fieldTranslationLabel;
        const fsPlaceholder =
          fullscreenField.kind === "refrain"
            ? t.fieldRefrainPlaceholder
            : fullscreenField.kind === "verse"
              ? t.fieldVersePlaceholder
              : t.fieldTranslationPlaceholder;
        const fsValue =
          fullscreenField.kind === "refrain"
            ? activeVersion.refrainText
            : fullscreenField.kind === "verse"
              ? activeVersion.verses[fullscreenField.index] ?? ""
              : activeVersion.translationText ?? "";
        const handleFsInput = (val: string) => {
          if (fullscreenField.kind === "refrain") {
            updateActiveVersion((v) => ({ ...v, refrainText: val }));
          } else if (fullscreenField.kind === "verse") {
            const idx = fullscreenField.index;
            updateActiveVersion((v) => ({
              ...v,
              verses: v.verses.map((item, i) => (i === idx ? val : item)),
            }));
          } else {
            updateActiveVersion((v) => ({ ...v, translationText: val }));
          }
        };
        return (
          <div
            class="fullscreen-editor-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={fsTitle}
            style={
              viewportStyle
                ? {
                    top: `${viewportStyle.top}px`,
                    height: `${viewportStyle.height}px`,
                  }
                : undefined
            }
          >
            <div class="fullscreen-editor-bar">
              <span class="fullscreen-editor-title">{fsTitle}</span>
              <button
                type="button"
                class="primary-btn compact"
                onClick={() => setFullscreenField(null)}
              >
                {t.done}
              </button>
            </div>
            <textarea
              ref={fullscreenTextareaRef}
              class="fullscreen-editor-textarea"
              value={fsValue}
              onInput={(e) => handleFsInput(e.currentTarget.value)}
              placeholder={fsPlaceholder}
            />
          </div>
        );
      })()}
    </main>
    </>
  );
}
