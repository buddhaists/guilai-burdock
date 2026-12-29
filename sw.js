// 離線快取。更新網站內容後，請把版本號加一，使用者下次開啟就會換新。
const CACHE = 'guilai-burdock-v2';
const FILES = ['./', 'index.html', 'manifest.json', 'css/style.css',
  'js/main.js', 'js/kit.js', 'js/content.js', 'js/model.js', 'js/world.js', 'js/flora.js', 'js/people.js', 'js/machines.js', 'js/buildings.js', 'js/audio.js', 'js/narration.js', 'js/panels.js', 'js/landmarks.js', 'js/quiz.js', 'js/i18n/zh.js', 'js/i18n/en.js',
  'vendor/three.module.min.js', 'vendor/OrbitControls.js', 'vendor/BufferGeometryUtils.js', 'vendor/gsap.min.js', 'vendor/tone.min.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('guilai-burdock-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));

// 網路優先、失敗用快取：線上永遠拿到最新版，離線也能開
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 大型函式庫內容固定，直接用快取
  if (u.pathname.includes('/vendor/')) { e.respondWith(caches.match(e.request).then((r) => r ?? fetch(e.request))); return; }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try { const r = await fetch(e.request); if (r.ok) cache.put(e.request, r.clone()); return r; }
    catch { return (await cache.match(e.request, { ignoreSearch: true })) ?? (e.request.mode === 'navigate' ? cache.match('index.html') : Response.error()); }
  })());
});
