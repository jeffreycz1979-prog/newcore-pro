// ==========================================
// NewCore 安親接車系統 — Service Worker
// ==========================================

const CACHE_NAME = 'anchin-pickup-v3';

// 靜態資源：離線也能開啟
const STATIC_ASSETS = [
  '/newcore-pro/anchin_pickup.html',
  '/newcore-pro/anchin_pickup_manifest.json',
];

// ── 安裝：預先快取靜態資源 ──
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      console.log('[SW] 預快取靜態資源');
      return cache.addAll(STATIC_ASSETS.map(u => new Request(u, { cache: 'reload' })));
    })
  );
  self.skipWaiting();
});

// ── 啟用：清除舊版快取 ──
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key.startsWith('anchin-pickup-') && key !== CACHE_NAME)   // 只清自己的快取
          .map(key => {
            console.log('[SW] 清除舊快取：', key);
            return caches.delete(key);
          })
      )
    )
  );
  self.clients.claim();
});

// ── Fetch 攔截：頁面先抓最新，離線才用存檔 ──
// GAS 的資料不存（裡面有學生姓名和電話）
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(event.request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkResponse = await fetch(request, { cache: 'no-cache' });
    if (networkResponse.ok) cache.put(request, networkResponse.clone());
    return networkResponse;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || new Response('離線中，資源無法載入', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}
