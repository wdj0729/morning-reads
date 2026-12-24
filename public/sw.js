// 온라인이면 항상 최신 파일을, 연결이 안 되거나 느리면 마지막으로 받은 파일을 보여 줍니다.
const CACHE = 'morning-reads-v1';
const SHELL = ['./', 'style.css', 'app.js', 'manifest.webmanifest', 'articles.json', 'icons/192.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const SLOW_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('morning-reads-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(event) {
  const cache = await caches.open(CACHE);
  const { request } = event;
  const network = fetch(request).then(async (res) => {
    if (res.ok) await cache.put(request, res.clone());
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
  if (!cached) return network;
  const slow = new Promise((resolve) => { setTimeout(resolve, SLOW_MS, cached); });
  return Promise.race([network.then((res) => (res.ok ? res : cached), () => cached), slow]);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (FONT_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(request));
  else if (url.origin === self.location.origin) event.respondWith(networkFirst(event));
});
