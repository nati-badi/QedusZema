/// <reference lib="webworker" />

export {};

const sw = self as unknown as ServiceWorkerGlobalScope;

const APP_CACHE_PREFIX = "qz-app-";
const APP_CACHE_NAME = `${APP_CACHE_PREFIX}v1`;
const AUDIO_CACHE_NAME = "qz-audio-v1";
const CATALOG_CACHE_NAME = "qz-catalog-v1";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const manifestEntries: Array<{ url: string; revision: string | null }> = (self as any).__WB_MANIFEST ?? [];
const PRECACHE_URLS = manifestEntries.map((entry) =>
  new URL(entry.url, sw.registration.scope).href
);

sw.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(APP_CACHE_NAME);
      if (PRECACHE_URLS.length > 0) {
        await cache.addAll(PRECACHE_URLS);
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
  // Match by URL only (ignore Range / Vary headers)
  const cached = await cache.match(request.url, { ignoreVary: true });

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
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      cache.put(request.url, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cached = await cache.match(request.url);
    if (cached) return cached;
    return new Response("Offline", { status: 503, statusText: "Offline" });
  }
}

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // 1. Audio files (.m4a, .mp3, .aac, .ogg, .wav, or /audio/ path)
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

  // 3. Same-origin app shell & assets: cache-first, fallback to network & index.html
  if (url.origin === sw.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(APP_CACHE_NAME);
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;

        try {
          const response = await fetch(request);
          if (response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          if (request.mode === "navigate") {
            const indexUrl = new URL("index.html", sw.registration.scope).href;
            const fallback = await cache.match(indexUrl);
            if (fallback) return fallback;
          }
          return new Response("Offline", { status: 503, statusText: "Offline" });
        }
      })()
    );
  }
});
