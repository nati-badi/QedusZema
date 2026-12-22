import type { Catalog, Playlist } from "../types";

const DB_NAME = "qedus-zema-db";
const DB_VERSION = 2;
const STORE_CATALOG = "catalog";
const STORE_DOWNLOADS = "downloads";
const STORE_FAVORITES = "favorites";
const STORE_PLAYLISTS = "playlists";
const STORE_META = "meta";

export const AUDIO_CACHE_NAME = "qz-audio-v1";

export interface DownloadRecord {
  id: string;
  url: string;
  hash: string;
  size: number;
  downloadedAt: number;
}

export interface FavoriteRecord {
  id: string;
  addedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CATALOG)) {
        db.createObjectStore(STORE_CATALOG);
      }
      if (!db.objectStoreNames.contains(STORE_DOWNLOADS)) {
        db.createObjectStore(STORE_DOWNLOADS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_FAVORITES)) {
        db.createObjectStore(STORE_FAVORITES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function getCachedCatalog(): Promise<Catalog | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG, "readonly");
      const req = tx.objectStore(STORE_CATALOG).get("latest");
      req.onsuccess = () => resolve((req.result as Catalog | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveCachedCatalog(catalog: Catalog): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG, "readwrite");
      tx.objectStore(STORE_CATALOG).put(catalog, "latest");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export async function getAllDownloadRecords(): Promise<Record<string, DownloadRecord>> {
  try {
    const db = await openDb();
    const list = await new Promise<DownloadRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_DOWNLOADS, "readonly");
      const req = tx.objectStore(STORE_DOWNLOADS).getAll();
      req.onsuccess = () => resolve((req.result as DownloadRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    const map: Record<string, DownloadRecord> = {};
    for (const item of list) {
      map[item.id] = item;
    }
    return map;
  } catch {
    return {};
  }
}

export async function saveDownloadRecord(record: DownloadRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DOWNLOADS, "readwrite");
      tx.objectStore(STORE_DOWNLOADS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export async function deleteDownloadRecord(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DOWNLOADS, "readwrite");
      tx.objectStore(STORE_DOWNLOADS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export async function clearAllDownloadRecords(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DOWNLOADS, "readwrite");
      tx.objectStore(STORE_DOWNLOADS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      const already = await navigator.storage.persisted?.();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore
  }
  return false;
}

export function resolveAudioAbsoluteUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const base = new URL(import.meta.env.BASE_URL, window.location.href);
  return new URL(url.replace(/^\/+/, ""), base).href;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ===== Stage 5: Favorites, Playlists, Profile & Meta =====

export async function getAllFavorites(): Promise<FavoriteRecord[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FAVORITES, "readonly");
      const req = tx.objectStore(STORE_FAVORITES).getAll();
      req.onsuccess = () => resolve((req.result as FavoriteRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function putFavorite(record: FavoriteRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FAVORITES, "readwrite");
      tx.objectStore(STORE_FAVORITES).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function removeFavorite(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FAVORITES, "readwrite");
      tx.objectStore(STORE_FAVORITES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function getAllPlaylists(): Promise<Playlist[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PLAYLISTS, "readonly");
      const req = tx.objectStore(STORE_PLAYLISTS).getAll();
      req.onsuccess = () => resolve((req.result as Playlist[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function putPlaylist(playlist: Playlist): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PLAYLISTS, "readwrite");
      tx.objectStore(STORE_PLAYLISTS).put(playlist);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function deletePlaylistRecord(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PLAYLISTS, "readwrite");
      tx.objectStore(STORE_PLAYLISTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function getMeta<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, "readonly");
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, "readwrite");
      tx.objectStore(STORE_META).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}
