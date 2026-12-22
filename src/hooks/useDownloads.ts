import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Muzmur } from "../types";
import {
  AUDIO_CACHE_NAME,
  clearAllDownloadRecords,
  deleteDownloadRecord,
  getAllDownloadRecords,
  resolveAudioAbsoluteUrl,
  saveDownloadRecord,
  type DownloadRecord,
} from "../utils/db";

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
  isDownloaded: (m: Muzmur) => boolean;
  downloadMuzmur: (m: Muzmur) => Promise<boolean>;
  cancelDownload: (id: string) => void;
  deleteDownload: (m: Muzmur) => Promise<void>;
  downloadList: (items: Muzmur[]) => Promise<void>;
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
    (m: Muzmur) => {
      if (!m.audio) return false;
      const rec = records[m.id];
      return Boolean(rec && rec.hash === m.audio.hash);
    },
    [records]
  );

  const downloadMuzmur = useCallback(async (m: Muzmur): Promise<boolean> => {
    if (!m.audio || typeof caches === "undefined") return false;
    if (controllersRef.current.has(m.id)) return false;

    const existing = recordsRef.current[m.id];
    if (existing && existing.hash === m.audio.hash) return true;

    const absUrl = resolveAudioAbsoluteUrl(m.audio.url);
    const controller = new AbortController();
    controllersRef.current.set(m.id, controller);

    setErrors((prev) => {
      if (!prev[m.id]) return prev;
      const next = { ...prev };
      delete next[m.id];
      return next;
    });

    setActiveDownloads((prev) => ({
      ...prev,
      [m.id]: { progress: 0, loaded: 0, total: m.audio!.size },
    }));

    try {
      const response = await fetch(absUrl, {
        signal: controller.signal,
        cache: "no-cache",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const contentType = response.headers.get("Content-Type") || "audio/mp4";
      const headerTotal = Number(response.headers.get("Content-Length")) || m.audio.size;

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
              [m.id]: {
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
        id: m.id,
        url: absUrl,
        hash: m.audio.hash,
        size: blob.size || m.audio.size,
        downloadedAt: Date.now(),
      };
      await saveDownloadRecord(record);

      setRecords((prev) => ({ ...prev, [m.id]: record }));
      return true;
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      if (!isAbort) {
        setErrors((prev) => ({ ...prev, [m.id]: true }));
      }
      return false;
    } finally {
      controllersRef.current.delete(m.id);
      setActiveDownloads((prev) => {
        if (!prev[m.id]) return prev;
        const next = { ...prev };
        delete next[m.id];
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

  const deleteDownload = useCallback(async (m: Muzmur) => {
    cancelDownload(m.id);
    const rec = recordsRef.current[m.id];
    const absUrl = rec?.url ?? (m.audio ? resolveAudioAbsoluteUrl(m.audio.url) : null);

    if (absUrl && typeof caches !== "undefined") {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        await cache.delete(absUrl, { ignoreVary: true });
      } catch {
        // Ignore
      }
    }
    await deleteDownloadRecord(m.id);
    setRecords((prev) => {
      if (!prev[m.id]) return prev;
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
  }, [cancelDownload]);

  const downloadList = useCallback(
    async (items: Muzmur[]) => {
      const pending = items.filter((m) => {
        if (!m.audio) return false;
        const rec = recordsRef.current[m.id];
        return !rec || rec.hash !== m.audio.hash;
      });
      if (pending.length === 0) return;

      batchCancelledRef.current = false;
      setBatch({ active: true, completed: 0, total: pending.length, failed: 0 });

      let completed = 0;
      let failed = 0;

      for (const m of pending) {
        if (batchCancelledRef.current) break;
        const ok = await downloadMuzmur(m);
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
    [downloadMuzmur]
  );

  const downloadAll = useCallback(async () => {
    await downloadList(muzmurs);
  }, [muzmurs, downloadList]);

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

  // Quietly re-download any already-downloaded muzmur whose recording hash changed
  useEffect(() => {
    if (!isOnline || muzmurs.length === 0) return;
    const outdated = muzmurs.filter((m) => {
      if (!m.audio) return false;
      const rec = recordsRef.current[m.id];
      return Boolean(rec && rec.hash !== m.audio.hash);
    });
    if (outdated.length === 0) return;

    for (const m of outdated) {
      void downloadMuzmur(m);
    }
  }, [muzmurs, isOnline, downloadMuzmur]);

  const stats = useMemo(() => {
    let totalAudioCount = 0;
    let downloadedCount = 0;
    let remainingBytes = 0;
    let downloadedBytes = 0;

    for (const m of muzmurs) {
      if (!m.audio) continue;
      totalAudioCount += 1;
      const rec = records[m.id];
      if (rec && rec.hash === m.audio.hash) {
        downloadedCount += 1;
        downloadedBytes += rec.size || m.audio.size;
      } else {
        remainingBytes += m.audio.size;
      }
    }

    return { totalAudioCount, downloadedCount, remainingBytes, downloadedBytes };
  }, [muzmurs, records]);

  return {
    records,
    activeDownloads,
    errors,
    batch,
    ...stats,
    isDownloaded,
    downloadMuzmur,
    cancelDownload,
    deleteDownload,
    downloadList,
    downloadAll,
    cancelDownloadAll,
    deleteAllDownloads,
  };
}
