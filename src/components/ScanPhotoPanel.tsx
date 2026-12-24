import { useEffect, useRef, useState } from "preact/hooks";
import type { Strings } from "../i18n";
import type { CropRect, OcrProgress } from "../utils/ocrScan";

export type ApplyTarget =
  | "replace-refrain"
  | "replace-refrain-format"
  | "append-refrain"
  | "add-verse"
  | "translation";

interface ScanPhotoItem {
  id: string;
  url: string;
  name: string;
  rotation: 0 | 90 | 180 | 270;
  crop: CropRect | null;
  scannedText: string | null;
  confidence: number | null;
}

interface ScanPhotoPanelProps {
  t: Strings;
  hasExistingRefrain: boolean;
  onApplyText: (text: string, target: ApplyTarget) => void;
  onClose: () => void;
}

type DragMode = "move" | "nw" | "ne" | "sw" | "se";

const DEFAULT_CROP: CropRect = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };
const MIN_CROP_SIZE = 0.08;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function makePhotoId(): string {
  return `photo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Renders the photo at the requested rotation (and optional crop when not editing crop)
 * into a lightweight data URL so the preview and crop overlay always share upright coordinates.
 */
async function buildPreviewDataUrl(
  imageUrl: string,
  rotation: 0 | 90 | 180 | 270,
  crop: CropRect | null
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      const rotW = rotation === 90 || rotation === 270 ? srcH : srcW;
      const rotH = rotation === 90 || rotation === 270 ? srcW : srcH;

      const rotCanvas = document.createElement("canvas");
      rotCanvas.width = rotW;
      rotCanvas.height = rotH;
      const rotCtx = rotCanvas.getContext("2d");
      if (!rotCtx) {
        reject(new Error("Canvas unavailable"));
        return;
      }

      rotCtx.save();
      rotCtx.translate(rotW / 2, rotH / 2);
      rotCtx.rotate((rotation * Math.PI) / 180);
      rotCtx.drawImage(img, -srcW / 2, -srcH / 2);
      rotCtx.restore();

      const cx = crop ? clamp(crop.x, 0, 1) : 0;
      const cy = crop ? clamp(crop.y, 0, 1) : 0;
      const cw = crop ? clamp(crop.w, MIN_CROP_SIZE, 1 - cx) : 1;
      const ch = crop ? clamp(crop.h, MIN_CROP_SIZE, 1 - cy) : 1;

      const sx = Math.round(cx * rotW);
      const sy = Math.round(cy * rotH);
      const sw = Math.max(1, Math.round(cw * rotW));
      const sh = Math.max(1, Math.round(ch * rotH));

      const MAX_PREVIEW = 1280;
      const scale = Math.min(1, MAX_PREVIEW / Math.max(sw, sh));
      const outW = Math.max(1, Math.round(sw * scale));
      const outH = Math.max(1, Math.round(sh * scale));

      const outCanvas = document.createElement("canvas");
      outCanvas.width = outW;
      outCanvas.height = outH;
      const outCtx = outCanvas.getContext("2d");
      if (!outCtx) {
        reject(new Error("Canvas unavailable"));
        return;
      }

      outCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
      resolve(outCanvas.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = imageUrl;
  });
}

export function ScanPhotoPanel({
  t,
  hasExistingRefrain,
  onApplyText,
  onClose,
}: ScanPhotoPanelProps) {
  const [photos, setPhotos] = useState<ScanPhotoItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [cropMode, setCropMode] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [editableText, setEditableText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<OcrProgress | null>(null);
  const [scanBatchLabel, setScanBatchLabel] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [appliedNotice, setAppliedNotice] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cropStageRef = useRef<HTMLDivElement | null>(null);
  const photosRef = useRef<ScanPhotoItem[]>(photos);
  photosRef.current = photos;

  const dragStateRef = useRef<{
    mode: DragMode;
    startClientX: number;
    startClientY: number;
    startRect: CropRect;
    stageW: number;
    stageH: number;
  } | null>(null);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      for (const p of photosRef.current) {
        URL.revokeObjectURL(p.url);
      }
    };
  }, []);

  const activePhoto =
    photos.find((p) => p.id === activeId) ?? photos[0] ?? null;
  const activeIndex = activePhoto
    ? photos.findIndex((p) => p.id === activePhoto.id)
    : -1;

  // Rebuild upright preview whenever active photo, rotation, crop, or cropMode changes
  useEffect(() => {
    if (!activePhoto) {
      setPreviewUrl(null);
      return;
    }
    let cancelled = false;
    // In cropMode, show full rotated image so user can adjust the crop box freely.
    // Outside cropMode, show the cropped region if a crop is set.
    const cropToApply = cropMode ? null : activePhoto.crop;
    void buildPreviewDataUrl(
      activePhoto.url,
      activePhoto.rotation,
      cropToApply
    )
      .then((dataUrl) => {
        if (!cancelled) setPreviewUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(activePhoto.url);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activePhoto?.id,
    activePhoto?.url,
    activePhoto?.rotation,
    activePhoto?.crop,
    cropMode,
  ]);

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: ScanPhotoItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(f.name)) {
        continue;
      }
      added.push({
        id: makePhotoId(),
        url: URL.createObjectURL(f),
        name: f.name || `photo-${i + 1}.jpg`,
        rotation: 0,
        crop: null,
        scannedText: null,
        confidence: null,
      });
    }
    if (added.length === 0) return;
    setPhotos((prev) => [...prev, ...added]);
    setActiveId(added[0].id);
    setCropMode(false);
    setScanError(null);
    setAppliedNotice(false);
  };

  const updateActivePhoto = (
    updater: (photo: ScanPhotoItem) => ScanPhotoItem
  ) => {
    if (!activePhoto) return;
    const targetId = activePhoto.id;
    setPhotos((prev) =>
      prev.map((p) => (p.id === targetId ? updater(p) : p))
    );
  };

  const handleRotate = (delta: 90 | -90) => {
    if (!activePhoto || scanning) return;
    updateActivePhoto((p) => ({
      ...p,
      rotation: (((p.rotation + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270,
      // Reset crop on rotation so coordinates stay intuitive
      crop: null,
    }));
  };

  const handleToggleCropMode = () => {
    if (!activePhoto || scanning) return;
    if (!cropMode) {
      if (!activePhoto.crop) {
        updateActivePhoto((p) => ({ ...p, crop: { ...DEFAULT_CROP } }));
      }
      setCropMode(true);
    } else {
      setCropMode(false);
    }
  };

  const handleResetCrop = () => {
    if (!activePhoto || scanning) return;
    updateActivePhoto((p) => ({ ...p, crop: null }));
    setCropMode(false);
  };

  const handleRemovePhoto = (id: string) => {
    if (scanning) return;
    const target = photos.find((p) => p.id === id);
    if (target) {
      URL.revokeObjectURL(target.url);
    }
    const remaining = photos.filter((p) => p.id !== id);
    setPhotos(remaining);
    if (activeId === id) {
      setActiveId(remaining[0]?.id ?? null);
      setCropMode(false);
    }
  };

  const handleMovePhoto = (index: number, direction: -1 | 1) => {
    if (scanning) return;
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= photos.length) return;
    setPhotos((prev) => {
      const copy = [...prev];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      return copy;
    });
  };

  // Interactive crop pointer handlers
  const handleCropPointerDown = (mode: DragMode, e: PointerEvent) => {
    if (!activePhoto || !cropStageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = cropStageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const currentCrop = activePhoto.crop ?? { ...DEFAULT_CROP };
    dragStateRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startRect: { ...currentCrop },
      stageW: rect.width,
      stageH: rect.height,
    };

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore on unsupported browsers
    }
  };

  const handleCropPointerMove = (e: PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag || !activePhoto) return;
    e.preventDefault();

    const dx = (e.clientX - drag.startClientX) / drag.stageW;
    const dy = (e.clientY - drag.startClientY) / drag.stageH;
    const s = drag.startRect;

    let next: CropRect = { ...s };
    if (drag.mode === "move") {
      next = {
        x: clamp(s.x + dx, 0, 1 - s.w),
        y: clamp(s.y + dy, 0, 1 - s.h),
        w: s.w,
        h: s.h,
      };
    } else if (drag.mode === "nw") {
      const nx = clamp(s.x + dx, 0, s.x + s.w - MIN_CROP_SIZE);
      const ny = clamp(s.y + dy, 0, s.y + s.h - MIN_CROP_SIZE);
      next = {
        x: nx,
        y: ny,
        w: s.x + s.w - nx,
        h: s.y + s.h - ny,
      };
    } else if (drag.mode === "ne") {
      const ny = clamp(s.y + dy, 0, s.y + s.h - MIN_CROP_SIZE);
      const nw = clamp(s.w + dx, MIN_CROP_SIZE, 1 - s.x);
      next = {
        x: s.x,
        y: ny,
        w: nw,
        h: s.y + s.h - ny,
      };
    } else if (drag.mode === "sw") {
      const nx = clamp(s.x + dx, 0, s.x + s.w - MIN_CROP_SIZE);
      const nh = clamp(s.h + dy, MIN_CROP_SIZE, 1 - s.y);
      next = {
        x: nx,
        y: s.y,
        w: s.x + s.w - nx,
        h: nh,
      };
    } else if (drag.mode === "se") {
      next = {
        x: s.x,
        y: s.y,
        w: clamp(s.w + dx, MIN_CROP_SIZE, 1 - s.x),
        h: clamp(s.h + dy, MIN_CROP_SIZE, 1 - s.y),
      };
    }

    updateActivePhoto((p) => ({ ...p, crop: next }));
  };

  const handleCropPointerUp = () => {
    dragStateRef.current = null;
  };

  const stageLabel = (status: string): string => {
    switch (status) {
      case "preparing":
        return t.scanStagePreparing;
      case "loading-core":
      case "initializing":
        return t.scanStageLoadingEngine;
      case "loading-lang":
        return t.scanStageLoadingLang;
      default:
        return t.scanStageRecognizing;
    }
  };

  const runScanSingle = async () => {
    if (!activePhoto || scanning) return;
    setCropMode(false);
    setScanning(true);
    setScanError(null);
    setAppliedNotice(false);
    setScanBatchLabel(null);
    setScanProgress({ status: "preparing", percent: 5 });

    try {
      // Dynamic import so Tesseract.js is ONLY ever loaded for admin when scanning
      const { scanPhotoWithOcr } = await import("../utils/ocrScan");
      const result = await scanPhotoWithOcr({
        imageUrl: activePhoto.url,
        rotation: activePhoto.rotation,
        crop: activePhoto.crop,
        onProgress: (p) => setScanProgress(p),
      });

      const targetId = activePhoto.id;
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === targetId
            ? { ...p, scannedText: result.text, confidence: result.confidence }
            : p
        )
      );

      // Update editable text: if multiple photos already scanned, rebuild combined text;
      // otherwise put this photo's result directly (or append if user already typed something)
      setEditableText((prev) => {
        if (!prev.trim() || photos.length === 1) {
          return result.text;
        }
        return `${prev.trim()}\n\n${result.text}`;
      });
    } catch (err) {
      setScanError(
        err instanceof Error && err.message
          ? err.message
          : t.scanErrorGeneric
      );
    } finally {
      setScanning(false);
      setScanProgress(null);
      setScanBatchLabel(null);
    }
  };

  const runScanAll = async () => {
    if (photos.length === 0 || scanning) return;
    setCropMode(false);
    setScanning(true);
    setScanError(null);
    setAppliedNotice(false);

    try {
      const { scanPhotoWithOcr } = await import("../utils/ocrScan");
      const snapshot = [...photos];
      const combinedParts: string[] = [];

      for (let i = 0; i < snapshot.length; i++) {
        const item = snapshot[i];
        setActiveId(item.id);
        setScanBatchLabel(`${i + 1} / ${snapshot.length}`);
        setScanProgress({ status: "preparing", percent: 5 });

        const result = await scanPhotoWithOcr({
          imageUrl: item.url,
          rotation: item.rotation,
          crop: item.crop,
          onProgress: (p) => setScanProgress(p),
        });

        setPhotos((prev) =>
          prev.map((p) =>
            p.id === item.id
              ? { ...p, scannedText: result.text, confidence: result.confidence }
              : p
          )
        );
        if (result.text.trim()) {
          combinedParts.push(result.text.trim());
        }
      }

      setEditableText(combinedParts.join("\n\n"));
    } catch (err) {
      setScanError(
        err instanceof Error && err.message
          ? err.message
          : t.scanErrorGeneric
      );
    } finally {
      setScanning(false);
      setScanProgress(null);
      setScanBatchLabel(null);
    }
  };

  const handleApply = (target: ApplyTarget) => {
    const trimmed = editableText.trim();
    if (!trimmed) return;
    onApplyText(trimmed, target);
    setAppliedNotice(true);
  };

  const scannedCount = photos.filter((p) => p.scannedText !== null).length;
  const activeCrop = activePhoto?.crop ?? DEFAULT_CROP;

  return (
    <section class="editor-card scan-panel" aria-label={t.scanPanelTitle}>
      <div class="scan-panel-header">
        <div>
          <h3 class="scan-panel-title">{t.scanPanelTitle}</h3>
          <p class="scan-draft-note">{t.scanDraftOnlyNote}</p>
        </div>
        <button
          type="button"
          class="secondary-btn compact"
          disabled={scanning}
          onClick={onClose}
        >
          {t.scanClose}
        </button>
      </div>

      {/* Hidden camera & gallery inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        class="sr-only"
        onChange={(e) => {
          const input = e.currentTarget as HTMLInputElement;
          handleFilesSelected(input.files);
          input.value = "";
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        class="sr-only"
        onChange={(e) => {
          const input = e.currentTarget as HTMLInputElement;
          handleFilesSelected(input.files);
          input.value = "";
        }}
      />

      {/* Camera / Gallery picker bar */}
      <div class="scan-source-bar">
        <button
          type="button"
          class="primary-btn compact scan-source-btn"
          disabled={scanning}
          onClick={() => cameraInputRef.current?.click()}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          <span>{t.scanTakePhoto}</span>
        </button>

        <button
          type="button"
          class="secondary-btn compact scan-source-btn"
          disabled={scanning}
          onClick={() => galleryInputRef.current?.click()}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <span>{t.scanChooseGallery}</span>
        </button>
      </div>

      <p class="scan-camera-warning" role="note">
        {t.scanCameraWarning}
      </p>

      {photos.length === 0 ? (
        <p class="scan-empty-hint">{t.scanEmptyHint}</p>
      ) : (
        <>
          <p class="scan-hint-small">{t.scanAddMoreHint}</p>

          {/* Multiple photos thumbnail strip */}
          <div class="scan-thumbs-strip" role="list">
            {photos.map((photo, idx) => {
              const isSelected = activePhoto?.id === photo.id;
              return (
                <div
                  key={photo.id}
                  role="listitem"
                  class={`scan-thumb-item ${isSelected ? "active" : ""}`}
                >
                  <button
                    type="button"
                    class="scan-thumb-btn"
                    onClick={() => {
                      setActiveId(photo.id);
                      setCropMode(false);
                    }}
                  >
                    <img
                      src={photo.url}
                      alt={t.scanPhotoLabel(idx + 1)}
                      class="scan-thumb-img"
                    />
                    <span class="scan-thumb-label">
                      {idx + 1}
                      {photo.scannedText !== null ? " ✓" : ""}
                    </span>
                  </button>
                  {photos.length > 1 && isSelected && !scanning && (
                    <div class="scan-thumb-order">
                      {idx > 0 && (
                        <button
                          type="button"
                          class="scan-order-btn"
                          aria-label={t.moveUp}
                          onClick={() => handleMovePhoto(idx, -1)}
                        >
                          ←
                        </button>
                      )}
                      {idx < photos.length - 1 && (
                        <button
                          type="button"
                          class="scan-order-btn"
                          aria-label={t.moveDown}
                          onClick={() => handleMovePhoto(idx, 1)}
                        >
                          →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Side-by-side workspace: photo on left/top, editable text on right/bottom */}
          <div class="scan-split-layout">
            {/* Photo column */}
            <div class="scan-photo-col">
              <div class="scan-photo-controls">
                <button
                  type="button"
                  class="editor-tool-btn scan-ctrl-btn"
                  disabled={scanning}
                  onClick={() => handleRotate(-90)}
                  aria-label={t.scanRotateLeft}
                >
                  ↺ {t.scanRotateLeft}
                </button>
                <button
                  type="button"
                  class="editor-tool-btn scan-ctrl-btn"
                  disabled={scanning}
                  onClick={() => handleRotate(90)}
                  aria-label={t.scanRotateRight}
                >
                  ↻ {t.scanRotateRight}
                </button>
                <button
                  type="button"
                  class={`editor-tool-btn scan-ctrl-btn ${cropMode ? "active" : ""}`}
                  disabled={scanning}
                  onClick={handleToggleCropMode}
                >
                  {cropMode ? t.scanCropDone : t.scanCropToggle}
                </button>
                {activePhoto?.crop && (
                  <button
                    type="button"
                    class="text-link-btn"
                    disabled={scanning}
                    onClick={handleResetCrop}
                  >
                    {t.scanCropReset}
                  </button>
                )}
                {activePhoto && (
                  <button
                    type="button"
                    class="danger-link-btn"
                    disabled={scanning}
                    onClick={() => handleRemovePhoto(activePhoto.id)}
                  >
                    {t.scanRemovePhoto}
                  </button>
                )}
              </div>

              {cropMode && <p class="scan-crop-hint">{t.scanCropHint}</p>}

              <div class="scan-stage-wrap">
                <div ref={cropStageRef} class="scan-stage">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt={
                        activeIndex >= 0
                          ? t.scanPhotoLabel(activeIndex + 1)
                          : t.scanPhoto
                      }
                      class="scan-stage-img"
                      draggable={false}
                    />
                  )}

                  {cropMode && (
                    <div
                      class="scan-crop-box"
                      style={{
                        left: `${activeCrop.x * 100}%`,
                        top: `${activeCrop.y * 100}%`,
                        width: `${activeCrop.w * 100}%`,
                        height: `${activeCrop.h * 100}%`,
                      }}
                      onPointerDown={(e) => handleCropPointerDown("move", e)}
                      onPointerMove={handleCropPointerMove}
                      onPointerUp={handleCropPointerUp}
                      onPointerCancel={handleCropPointerUp}
                    >
                      <span
                        class="scan-crop-handle nw"
                        onPointerDown={(e) => handleCropPointerDown("nw", e)}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={handleCropPointerUp}
                        onPointerCancel={handleCropPointerUp}
                      />
                      <span
                        class="scan-crop-handle ne"
                        onPointerDown={(e) => handleCropPointerDown("ne", e)}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={handleCropPointerUp}
                        onPointerCancel={handleCropPointerUp}
                      />
                      <span
                        class="scan-crop-handle sw"
                        onPointerDown={(e) => handleCropPointerDown("sw", e)}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={handleCropPointerUp}
                        onPointerCancel={handleCropPointerUp}
                      />
                      <span
                        class="scan-crop-handle se"
                        onPointerDown={(e) => handleCropPointerDown("se", e)}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={handleCropPointerUp}
                        onPointerCancel={handleCropPointerUp}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Scan action buttons */}
              <div class="scan-run-actions">
                <button
                  type="button"
                  class="primary-btn compact"
                  disabled={scanning || !activePhoto}
                  onClick={() => void runScanSingle()}
                >
                  {scanning ? t.scanRunning : t.scanRunCurrent}
                </button>
                {photos.length > 1 && (
                  <button
                    type="button"
                    class="secondary-btn compact"
                    disabled={scanning}
                    onClick={() => void runScanAll()}
                  >
                    {t.scanRunAll(photos.length)}
                  </button>
                )}
              </div>

              {/* Live OCR progress */}
              {scanning && scanProgress && (
                <div class="scan-progress-box" role="status" aria-live="polite">
                  <div class="publish-progress-row">
                    <span class="publish-progress-label">
                      {scanBatchLabel ? `[${scanBatchLabel}] ` : ""}
                      {stageLabel(scanProgress.status)}
                    </span>
                    <span class="publish-progress-pct">
                      {scanProgress.percent}%
                    </span>
                  </div>
                  <div class="publish-progress-track">
                    <div
                      class="publish-progress-fill"
                      style={{
                        width: `${Math.max(4, scanProgress.percent)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {activePhoto?.confidence !== null &&
                activePhoto?.confidence !== undefined &&
                !scanning && (
                  <p class="scan-confidence-note">
                    {t.scanConfidence(activePhoto.confidence)}
                  </p>
                )}

              {scanError && (
                <p class="field-error" role="alert">
                  {scanError}
                </p>
              )}
            </div>

            {/* Editable text column beside the photo */}
            <div class="scan-text-col">
              <div class="editor-section-header">
                <label class="field-label" for="scan-editable-textarea">
                  {t.scanTextLabel}
                </label>
                {scannedCount > 1 && (
                  <span class="meta-chip">
                    {t.scanCombinedBadge(scannedCount)}
                  </span>
                )}
              </div>

              <textarea
                id="scan-editable-textarea"
                class="text-area scan-text-area"
                rows={10}
                value={editableText}
                onInput={(e) => {
                  setEditableText(e.currentTarget.value);
                  setAppliedNotice(false);
                }}
                placeholder={t.scanTextPlaceholder}
              />

              <div class="scan-apply-actions">
                <button
                  type="button"
                  class="primary-btn compact"
                  disabled={!editableText.trim()}
                  onClick={() => handleApply("replace-refrain-format")}
                >
                  {t.pasteApplyAutoFormat}
                </button>
                <button
                  type="button"
                  class="secondary-btn compact"
                  disabled={!editableText.trim()}
                  onClick={() =>
                    handleApply(
                      hasExistingRefrain ? "append-refrain" : "replace-refrain"
                    )
                  }
                >
                  {hasExistingRefrain
                    ? t.scanAppendRefrain
                    : t.scanApplyRefrain}
                </button>
                <button
                  type="button"
                  class="secondary-btn compact"
                  disabled={!editableText.trim()}
                  onClick={() => handleApply("add-verse")}
                >
                  + {t.scanApplyVerse}
                </button>
                <button
                  type="button"
                  class="secondary-btn compact"
                  disabled={!editableText.trim()}
                  onClick={() => handleApply("translation")}
                >
                  {t.scanApplyTranslation}
                </button>
              </div>

              {appliedNotice && (
                <p class="scan-applied-notice" role="status">
                  {t.scanAppliedNotice}
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
