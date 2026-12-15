// Template: the build fills in VERSION and ASSETS (see vite.config.ts).
const VERSION = '__VERSION__';
const ASSETS = __ASSETS__;
const PREFIX = 'split-squad-';
const CACHE = `${PREFIX}${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', ...ASSETS])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Delete only this app's old caches: other apps on the same github.io site share this cache storage.
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Pages: network first so updates land; everything else: cache first (file names are hashed).
// cache: 'no-cache' makes the page fetch ask the server every time (a tiny "not modified" when nothing changed),
// because GitHub Pages lets browsers reuse the page for 10 minutes, which kept reloads on the old build after a deploy.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          // A server error page (a 404 mid-deploy, a 503) must never replace the saved app: show the saved one instead.
          if (!res.ok) return caches.match('./', { ignoreVary: true }).then((hit) => hit || res);
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./', copy));
          return res;
        })
        .catch(() => caches.match('./', { ignoreVary: true })),
    );
    return;
  }
  // ignoreVary: servers may send "Vary: Origin", and module scripts/styles carry an Origin header the precache didn't.
  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req)));
});
