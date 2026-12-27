// Year Jar offline support: fresh files when online, the saved copy when not.
// Bump CACHE whenever a file changes so installed copies pick it up.
const CACHE = 'yj-v3';
const SHELL = [
  './', './index.html', './css/app.css', './manifest.webmanifest', './vendor/supabase-2.120.0.js',
  './js/app.js', './js/api.js', './js/config.js', './js/demo.js', './js/jar.js', './js/logic.js',
  './js/photos.js', './js/prompts.js', './js/recap.js', './js/sheets.js', './js/state.js', './js/ui.js', './js/views.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png',
];

self.addEventListener('install', e => {
  const files = SHELL.map(f => new Request(f, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('yj-v') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// GitHub Pages lets browsers reuse a file for 10 minutes without asking. Always ask, so an
// update reaches every phone the next time it opens, and old and new files never mix.
const fresh = req => (req.mode === 'navigate'
  ? fetch(req.url, { cache: 'no-cache', redirect: req.redirect })
  : fetch(req, { cache: 'no-cache' }));

const keep = (req, res) => {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.includes('/__photo/')) return;
    e.respondWith(fresh(req).then(res => keep(req, res))
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html'))));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => keep(req, res))));
  }
});
