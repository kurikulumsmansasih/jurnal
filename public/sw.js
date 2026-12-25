const CACHE_NAME = "jurnal-smansasih-v4";
const OFFLINE_FALLBACK = "/offline.html";
const APP_SHELL = ["/manifest.webmanifest", "/icons/icon.svg", OFFLINE_FALLBACK];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
  );
  self.clients.claim();
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    /\.(?:woff2?|ttf|otf|eot|png|jpg|jpeg|webp|svg|ico)$/i.test(pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Di localhost/development, lewati cache SW agar HMR/Turbopack tidak terganggu
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return;
  // Jangan cache request lintas-origin (Supabase API/Storage) atau API internal
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  // Network-first untuk navigasi HTML agar pembaruan aplikasi & iframe selalu sinkron
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const fallback = await caches.match(OFFLINE_FALLBACK);
          return fallback || Response.error();
        })
    );
    return;
  }

  // Cache-first hanya untuk aset statis (JS/CSS ber-hash, ikon, font)
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
  }
});
