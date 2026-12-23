// Street Vendor Digital Registry — PWA Service Worker
//
// Bump CACHE_VERSION on every deploy that changes the app shell or static
// assets; old caches are deleted on activate. Authenticated and admin pages
// are never cached, so a shared device cannot leak a previous user's HTML.
const CACHE_VERSION = "v3-logo";
const CACHE_NAME = `sadak-vyapar-${CACHE_VERSION}`;
const STATIC_ASSETS = [
  "/",
  "/customer",
  "/manifest.webmanifest",
  "/favicon.png",
  "/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

// Pages that must never be written to (or served from) the cache.
const PRIVATE_PATH_PREFIXES = ["/admin", "/vendor/dashboard", "/api/"];

function isPrivatePath(pathname) {
  return PRIVATE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle same-origin GET requests. API calls, uploads, auth, admin
  // and dashboard navigations always go to the network untouched.
  if (req.method !== "GET") return;
  if (url.origin !== self.location.origin) return;
  if (isPrivatePath(url.pathname)) return;

  // Static images and icons: cache-first.
  if (url.pathname.match(/\.(png|jpg|jpeg|svg|ico|webmanifest)$/)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        return (
          cached ||
          fetch(req).then((res) => {
            if (res.ok) {
              const resClone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
            }
            return res;
          })
        );
      })
    );
    return;
  }

  // Public page navigations: network-first, falling back to the cached
  // copy of that page, then to the cached app shell when offline.
  if (req.mode === "navigate" || req.headers.get("accept")?.includes("text/html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const resClone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match("/")))
    );
  }
});
