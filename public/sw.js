/*
  Bol Didi's offline copy. The app is kept on the phone so it opens and
  works with no network: the rule reader, the phone's own voice, the
  registers (already on the phone). The API is never cached: offline the app
  falls back to its rules by itself.

  Pages: network first, the kept copy when offline, or when a weak signal
  has not answered in a few seconds.
  Built files (hashed names, never change): the kept copy first.
*/
const CACHE = "boldidi-v3";
/** On one bar of signal a page can hang for a minute: after this, the kept copy opens instead. */
const PAGE_WAIT_MS = 4000;
const SHELL = [
  "/",
  "/checkin",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-192.png",
  "/icons/maskable-512.png",
];

self.addEventListener("install", (e) => {
  // One by one, so a single missing file does not leave the rest uncached.
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("boldidi-v") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page tells us which files its first visit loaded, so they are kept too.
self.addEventListener("message", (e) => {
  if (e.data?.type !== "cache" || !Array.isArray(e.data.urls)) return;
  const same = e.data.urls.filter((u) => {
    try {
      return new URL(u, self.location.origin).origin === self.location.origin;
    } catch {
      return false;
    }
  });
  e.waitUntil?.(caches.open(CACHE).then((c) => Promise.all(same.map((u) => c.add(u).catch(() => {})))));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    const network = fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    });
    // "/?go=due" from a home-screen shortcut is the same page as "/".
    const kept = () => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("/"));
    const slow = new Promise((resolve) => setTimeout(resolve, PAGE_WAIT_MS)).then(() => kept().then((r) => r || network));
    e.respondWith(
      Promise.race([network, slow]).catch(() => kept().then((r) => r || Response.error())),
    );
    // The fresh copy is still kept for next time, even if the old one answered first.
    e.waitUntil(network.catch(() => {}));
    return;
  }

  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && (url.pathname.startsWith("/_next/static/") || /\.(woff2?|svg|png|css|js|mjs|wasm)$/.test(url.pathname))) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
