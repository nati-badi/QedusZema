import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { AudioInfo, Muzmur } from "../types";
import { getVersions } from "../utils/muzmur";
import {
  AUDIO_CACHE_NAME,
  clearAllDownloadRecords,
  deleteDownloadRecord,
  getAllDownloadRecords,
  resolveAudioAbsoluteUrl,
  saveDownloadRecord,
  type DownloadRecord,
} from "../utils/db";

export interface DownloadableItem {
  id: string;
  audio: AudioInfo | null;
}

export interface ActiveDownload {
  progress: number; // 0..1
  loaded: number;
  total: number;
}

export interface BatchDownloadState {
  active: boolean;
  completed: number;
  total: number;
  failed: number;
}

export interface DownloadsState {
  records: Record<string, DownloadRecord>;
  activeDownloads: Record<string, ActiveDownload>;
  errors: Record<string, boolean>;
  batch: BatchDownloadState;
  downloadedCount: number;
  totalAudioCount: number;
  remainingBytes: number;
  downloadedBytes: number;
  isDownloaded: (item: DownloadableItem) => boolean;
  downloadItem: (item: DownloadableItem) => Promise<boolean>;
  cancelDownload: (id: string) => void;
  deleteDownload: (item: DownloadableItem) => Promise<void>;
  downloadList: (items: DownloadableItem[]) => Promise<void>;
  downloadAll: () => Promise<void>;
  cancelDownloadAll: () => void;
  deleteAllDownloads: () => Promise<void>;
}

export function useDownloads(muzmurs: Muzmur[], isOnline: boolean): DownloadsState {
  const [records, setRecords] = useState<Record<string, DownloadRecord>>({});
  const [activeDownloads, setActiveDownloads] = useState<Record<string, ActiveDownload>>({});
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [batch, setBatch] = useState<BatchDownloadState>({
    active: false,
    completed: 0,
    total: 0,
    failed: 0,
  });

  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const batchCancelledRef = useRef(false);
  const recordsRef = useRef(records);
  recordsRef.current = records;

  const allVersions = useMemo<DownloadableItem[]>(() => {
    const items: DownloadableItem[] = [];
    for (const m of muzmurs) {
      for (const v of getVersions(m)) {
        items.push({ id: v.id, audio: v.audio });
      }
    }
    return items;
  }, [muzmurs]);

  // Load saved download records from IndexedDB and verify against Cache Storage
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await getAllDownloadRecords();
      if (cancelled) return;

      if (typeof caches !== "undefined") {
        try {
          const cache = await caches.open(AUDIO_CACHE_NAME);
          const verified: Record<string, DownloadRecord> = {};
          for (const [id, rec] of Object.entries(saved)) {
            const match = await cache.match(rec.url, { ignoreVary: true });
            if (match) {
              verified[id] = rec;
            } else {
              await deleteDownloadRecord(id);
            }
          }
          if (!cancelled) setRecords(verified);
          return;
        } catch {
          // Fall back to saved records
        }
      }

      if (!cancelled) setRecords(saved);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const isDownloaded = useCallback(
    (item: DownloadableItem) => {
      if (!item.audio) return false;
      const rec = records[item.id];
      return Boolean(rec && rec.hash === item.audio.hash);
    },
    [records]
  );

  const downloadItem = useCallback(async (item: DownloadableItem): Promise<boolean> => {
    if (!item.audio || typeof caches === "undefined") return false;
    if (controllersRef.current.has(item.id)) return false;

    const existing = recordsRef.current[item.id];
    if (existing && existing.hash === item.audio.hash) return true;

    const absUrl = resolveAudioAbsoluteUrl(item.audio.url);
    const controller = new AbortController();
    controllersRef.current.set(item.id, controller);

    setErrors((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    setActiveDownloads((prev) => ({
      ...prev,
      [item.id]: { progress: 0, loaded: 0, total: item.audio!.size },
    }));

    try {
      const response = await fetch(absUrl, {
        signal: controller.signal,
        cache: "no-cache",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const contentType = response.headers.get("Content-Type") || "audio/mp4";
      const headerTotal = Number(response.headers.get("Content-Length")) || item.audio.size;

      let blob: Blob;
      if (response.body && typeof response.body.getReader === "function") {
        const reader = response.body.getReader();
        const chunks: BlobPart[] = [];
        let loaded = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            loaded += value.byteLength;
            const total = Math.max(headerTotal, loaded);
            setActiveDownloads((prev) => ({
              ...prev,
              [item.id]: {
                progress: total > 0 ? Math.min(1, loaded / total) : 0,
                loaded,
                total,
              },
            }));
          }
        }
        blob = new Blob(chunks, { type: contentType });
      } else {
        blob = await response.blob();
      }

      const cache = await caches.open(AUDIO_CACHE_NAME);
      const cacheResponse = new Response(blob, {
        status: 200,
        statusText: "OK",
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(blob.size),
          "Accept-Ranges": "bytes",
        },
      });
      await cache.put(absUrl, cacheResponse);

      const record: DownloadRecord = {
        id: item.id,
        url: absUrl,
        hash: item.audio.hash,
        size: blob.size || item.audio.size,
        downloadedAt: Date.now(),
      };
      await saveDownloadRecord(record);

      setRecords((prev) => ({ ...prev, [item.id]: record }));
      return true;
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      if (!isAbort) {
        setErrors((prev) => ({ ...prev, [item.id]: true }));
      }
      return false;
    } finally {
      controllersRef.current.delete(item.id);
      setActiveDownloads((prev) => {
        if (!prev[item.id]) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }, []);

  const cancelDownload = useCallback((id: string) => {
    const controller = controllersRef.current.get(id);
    if (controller) {
      controller.abort();
    }
  }, []);

  const deleteDownload = useCallback(async (item: DownloadableItem) => {
    cancelDownload(item.id);
    const rec = recordsRef.current[item.id];
    const absUrl = rec?.url ?? (item.audio ? resolveAudioAbsoluteUrl(item.audio.url) : null);

    if (absUrl && typeof caches !== "undefined") {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        await cache.delete(absUrl, { ignoreVary: true });
      } catch {
        // Ignore
      }
    }
    await deleteDownloadRecord(item.id);
    setRecords((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
  }, [cancelDownload]);

  const downloadList = useCallback(
    async (items: DownloadableItem[]) => {
      const pending = items.filter((item) => {
        if (!item.audio) return false;
        const rec = recordsRef.current[item.id];
        return !rec || rec.hash !== item.audio.hash;
      });
      if (pending.length === 0) return;

      batchCancelledRef.current = false;
      setBatch({ active: true, completed: 0, total: pending.length, failed: 0 });

      let completed = 0;
      let failed = 0;

      for (const item of pending) {
        if (batchCancelledRef.current) break;
        const ok = await downloadItem(item);
        if (batchCancelledRef.current) break;
        if (ok) {
          completed += 1;
        } else {
          failed += 1;
        }
        setBatch({ active: true, completed, total: pending.length, failed });
      }

      setBatch((prev) => ({ ...prev, active: false }));
    },
    [downloadItem]
  );

  const downloadAll = useCallback(async () => {
    await downloadList(allVersions);
  }, [allVersions, downloadList]);

  const cancelDownloadAll = useCallback(() => {
    batchCancelledRef.current = true;
    for (const controller of controllersRef.current.values()) {
      controller.abort();
    }
    setBatch((prev) => ({ ...prev, active: false }));
  }, []);

  const deleteAllDownloads = useCallback(async () => {
    cancelDownloadAll();
    if (typeof caches !== "undefined") {
      try {
        await caches.delete(AUDIO_CACHE_NAME);
      } catch {
        // Ignore
      }
    }
    await clearAllDownloadRecords();
    setRecords({});
    setErrors({});
  }, [cancelDownloadAll]);

  // Quietly re-download any already-downloaded version whose recording hash changed
  useEffect(() => {
    if (!isOnline || allVersions.length === 0) return;
    const outdated = allVersions.filter((item) => {
      if (!item.audio) return false;
      const rec = recordsRef.current[item.id];
      return Boolean(rec && rec.hash !== item.audio.hash);
    });
    if (outdated.length === 0) return;

    for (const item of outdated) {
      void downloadItem(item);
    }
  }, [allVersions, isOnline, downloadItem]);

  const stats = useMemo(() => {
    let totalAudioCount = 0;
    let downloadedCount = 0;
    let remainingBytes = 0;
    let downloadedBytes = 0;

    for (const item of allVersions) {
      if (!item.audio) continue;
      totalAudioCount += 1;
      const rec = records[item.id];
      if (rec && rec.hash === item.audio.hash) {
        downloadedCount += 1;
        downloadedBytes += rec.size || item.audio.size;
      } else {
        remainingBytes += item.audio.size;
      }
    }

    return { totalAudioCount, downloadedCount, remainingBytes, downloadedBytes };
  }, [allVersions, records]);

  return {
    records,
    activeDownloads,
    errors,
    batch,
    ...stats,
    isDownloaded,
    downloadItem,
    cancelDownload,
    deleteDownload,
    downloadList,
    downloadAll,
    cancelDownloadAll,
    deleteAllDownloads,
  };
}
