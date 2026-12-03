/*
 * Install helper. Pages stay network-first so the site is never stale; static
 * files (fingerprinted assets, frames, fonts, icons, uploads) are cache-first.
 * The API is never cached. The cached page copy is only used when offline.
 */
const PAGES = "arv-pages-v2";
const STATIC = "arv-static-v2";
const STATIC_PATH = /^\/(assets|frames|fonts|icons|uploads|og)\//;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((cache) => cache.add("/")).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith("arv-") && key !== PAGES && key !== STATIC).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  // Only complete 200 responses can be stored; a 206 (video seeking) or a
  // redirect would make Cache.put throw and break the request.
  const storable = (response) => response.status === 200 && !request.headers.has("range");
  const remember = (cache, response) =>
    cache.put(request, response.clone()).catch(() => {});

  if (request.mode === "navigate") {
    // The admin console has nothing useful to show offline and should not be
    // kept in the page cache.
    const cacheable = !url.pathname.startsWith("/admin");
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (cacheable && storable(fresh)) {
            const cache = await caches.open(PAGES);
            await remember(cache, fresh);
          }
          return fresh;
        } catch {
          const cache = await caches.open(PAGES);
          return (await cache.match(request)) || (await cache.match("/")) || Response.error();
        }
      })(),
    );
    return;
  }

  // A Range request (video seeking) must reach the network: the Cache API
  // matches on URL alone and would answer it with a cached full file.
  if (request.headers.has("range")) return;

  if (STATIC_PATH.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC);
        const hit = await cache.match(request);
        if (hit) return hit;
        const fresh = await fetch(request);
        if (storable(fresh)) await remember(cache, fresh);
        return fresh;
      })(),
    );
  }
});
