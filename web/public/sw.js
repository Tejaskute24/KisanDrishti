// Kisan Drishti — Public static cache for offline landing support only.
// Strictly excludes /api/*, authentication responses, and private farming records.

const CACHE_NAME = "kd-public-static-v1";
const PRECACHE_URLS = ["/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isCacheableStatic(url) {
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith("/api/")) return false;
  return (
    url.pathname === "/" ||
    url.pathname === "/icon.svg" ||
    url.pathname.startsWith("/kd-lite/") ||
    url.pathname.startsWith("/assets/fonts/") ||
    url.pathname.startsWith("/_next/static/")
  );
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CACHE_PUBLIC_ASSETS" || !Array.isArray(data.urls)) {
    return;
  }
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const raw of data.urls) {
        try {
          const url = new URL(raw, self.location.origin);
          if (!isCacheableStatic(url)) continue;
          const existing = await cache.match(url.href);
          if (existing) continue;
          const res = await fetch(url.href, { cache: "force-cache" });
          if (res.ok && res.type === "basic") {
            await cache.put(url.href, res);
          }
        } catch {
          // ignore individual cache misses
        }
      }
    })
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!isCacheableStatic(url)) return;

  if (req.mode === "navigate" && url.pathname === "/") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put("/", copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match("/").then((cached) => cached || Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => undefined);
        }
        return res;
      });
    })
  );
});
