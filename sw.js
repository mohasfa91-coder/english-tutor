// Offline cache for the English tutor app.
// App files: served from cache, refreshed in the background.
// Libraries and fonts (jsDelivr, Google Fonts): cached on first use.
// The AI model files are cached by WebLLM itself (its own "webllm/..." caches), so they are left alone here.
const V = 'et-v1';
const CDN = 'et-cdn';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('et-v') && k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function refresh(cacheName, req, key) {
  return fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) {
      const copy = res.clone();
      caches.open(cacheName).then(c => c.put(key || req, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    const key = req.mode === 'navigate' ? './index.html' : req;
    e.respondWith(
      caches.match(key).then(hit => {
        const net = refresh(V, req, key).catch(() => hit);
        if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
        return net;
      })
    );
    return;
  }

  if (/(^|\.)jsdelivr\.net$|^esm\.run$|^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.open(CDN).then(c => c.match(req).then(hit => hit || refresh(CDN, req)))
    );
  }
});
