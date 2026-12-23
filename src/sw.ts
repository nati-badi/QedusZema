/// <reference lib="webworker" />

export {};

const sw = self as unknown as ServiceWorkerGlobalScope;

const APP_CACHE_PREFIX = "qz-app-";
const AUDIO_CACHE_NAME = "qz-audio-v1";
const CATALOG_CACHE_NAME = "qz-catalog-v1";

interface ManifestEntry {
  url: string;
  revision: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const manifestEntries: ManifestEntry[] = (self as any).__WB_MANIFEST ?? [];

function computeCacheVersion(entries: ManifestEntry[]): string {
  // Deterministic FNV-1a hash of precache manifest so each build gets a fresh app cache
  let hash = 0x811c9dc5;
  const serialized = entries
    .map((e) => `${e.url}:${e.revision ?? ""}`)
    .sort()
    .join("|");
  for (let i = 0; i < serialized.length; i++) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

const APP_CACHE_NAME = `${APP_CACHE_PREFIX}${computeCacheVersion(manifestEntries)}`;

function getPrecacheUrls(): string[] {
  const unique = new Set<string>();
  for (const entry of manifestEntries) {
    unique.add(new URL(entry.url, sw.registration.scope).href);
  }
  return Array.from(unique);
}

function getIndexUrl(): string {
  return new URL("index.html", sw.registration.scope).href;
}

function getCatalogUrl(): string {
  return new URL("catalog.json", sw.registration.scope).href;
}

sw.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const appCache = await caches.open(APP_CACHE_NAME);
      const urls = getPrecacheUrls();

      // Fetch and cache each unique asset (bypassing HTTP cache so updates are fresh)
      await Promise.all(
        urls.map(async (url) => {
          const response = await fetch(new Request(url, { cache: "reload" }));
          if (!response.ok) {
            throw new Error(`Failed to precache ${url}: HTTP ${response.status}`);
          }
          await appCache.put(url, response);
        })
      );

      // Also precache catalog.json so all lyrics are guaranteed offline immediately
      try {
        const catalogUrl = getCatalogUrl();
        const catalogRes = await fetch(new Request(catalogUrl, { cache: "reload" }));
        if (catalogRes.ok) {
          const catalogCache = await caches.open(CATALOG_CACHE_NAME);
          await catalogCache.put(catalogUrl, catalogRes);
        }
      } catch {
        // Non-fatal: App.tsx also caches catalog in IndexedDB and on next online fetch
      }

      await sw.skipWaiting();
    })()
  );
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Only remove old app-shell caches; NEVER remove audio or catalog caches
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(APP_CACHE_PREFIX) && k !== APP_CACHE_NAME)
          .map((k) => caches.delete(k))
      );
      await sw.clients.claim();
    })()
  );
});

/**
 * Serves an audio response from Cache Storage with full HTTP Range (206) support.
 * Required for offline playback and seeking on iOS Safari and Android Chrome.
 */
async function handleAudioRequest(request: Request): Promise<Response> {
  const cache = await caches.open(AUDIO_CACHE_NAME);
  // Match by URL only (ignore Range / Vary / query headers)
  const cached = await cache.match(request.url, { ignoreVary: true, ignoreSearch: true });

  if (!cached) {
    return fetch(request);
  }

  const rangeHeader = request.headers.get("range");
  const contentType = cached.headers.get("Content-Type") || "audio/mp4";

  if (!rangeHeader) {
    const headers = new Headers(cached.headers);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Content-Type", contentType);
    return new Response(cached.body, {
      status: 200,
      statusText: "OK",
      headers,
    });
  }

  const buffer = await cached.arrayBuffer();
  const totalSize = buffer.byteLength;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());

  if (!match) {
    return new Response(null, {
      status: 416,
      statusText: "Range Not Satisfiable",
      headers: {
        "Content-Range": `bytes */${totalSize}`,
      },
    });
  }

  let start = match[1] ? Number.parseInt(match[1], 10) : 0;
  let end = match[2] ? Number.parseInt(match[2], 10) : totalSize - 1;

  if (!match[1] && match[2]) {
    // Suffix range: bytes=-500
    const suffixLength = Number.parseInt(match[2], 10);
    start = Math.max(0, totalSize - suffixLength);
    end = totalSize - 1;
  }

  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
    return new Response(null, {
      status: 416,
      statusText: "Range Not Satisfiable",
      headers: {
        "Content-Range": `bytes */${totalSize}`,
      },
    });
  }

  end = Math.min(end, totalSize - 1);
  const sliced = buffer.slice(start, end + 1);

  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(sliced.byteLength),
      "Content-Range": `bytes ${start}-${end}/${totalSize}`,
      "Accept-Ranges": "bytes",
    },
  });
}

/**
 * Network-first for catalog.json so online users get updates quietly,
 * falling back to cached catalog when offline.
 */
async function handleCatalogRequest(request: Request): Promise<Response> {
  const cache = await caches.open(CATALOG_CACHE_NAME);
  const catalogUrl = getCatalogUrl();
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      await cache.put(catalogUrl, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cached =
      (await cache.match(catalogUrl, { ignoreSearch: true, ignoreVary: true })) ??
      (await cache.match(request.url, { ignoreSearch: true, ignoreVary: true }));
    if (cached) return cached;
    return new Response("Offline", { status: 503, statusText: "Offline" });
  }
}

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // 1. Audio files (.m4a, .mp3, .aac, .ogg, .wav, .opus, or /audio/ path)
  if (
    /\.(m4a|mp3|aac|ogg|wav|opus)(\?|$)/i.test(url.pathname) ||
    url.pathname.includes("/audio/")
  ) {
    event.respondWith(handleAudioRequest(request));
    return;
  }

  // 2. Catalog JSON
  if (url.pathname.endsWith("/catalog.json") || url.pathname === "/catalog.json") {
    event.respondWith(handleCatalogRequest(request));
    return;
  }

  // 3. Same-origin navigations & app shell / fonts / assets
  if (url.origin === sw.location.origin) {
    // Navigations (including Home Screen start_url "./"): serve precached index.html immediately
    if (request.mode === "navigate") {
      event.respondWith(
        (async () => {
          const cache = await caches.open(APP_CACHE_NAME);
          const indexUrl = getIndexUrl();
          const cachedIndex = await cache.match(indexUrl, { ignoreSearch: true, ignoreVary: true });
          if (cachedIndex) return cachedIndex;

          try {
            const response = await fetch(request);
            if (response.ok) {
              await cache.put(indexUrl, response.clone());
            }
            return response;
          } catch {
            return new Response("Offline", { status: 503, statusText: "Offline" });
          }
        })()
      );
      return;
    }

    event.respondWith(
      (async () => {
        const cache = await caches.open(APP_CACHE_NAME);
        const cached = await cache.match(request.url, { ignoreSearch: true, ignoreVary: true });
        if (cached) return cached;

        try {
          const response = await fetch(request);
          if (response.ok) {
            cache.put(request.url, response.clone());
          }
          return response;
        } catch {
          return new Response("Offline", { status: 503, statusText: "Offline" });
        }
      })()
    );
  }
});
