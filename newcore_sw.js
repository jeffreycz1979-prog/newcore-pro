// ==========================================
// NewCore 班級管理系統 — Service Worker
// ==========================================

const CACHE_NAME = 'newcore-v2';

// 靜態資源：登入畫面離線也能顯示
const STATIC_ASSETS = [
  '/newcore-pro/',
  '/newcore-pro/index.html',
  '/newcore-pro/newcore_manifest.json',
  '/newcore-pro/icons/newcore-icon-192.png',
];

// 永遠需要網路的網域（授權 + GAS）
const NETWORK_ONLY_PATTERNS = [
  'script.google.com',
  'googleapis.com',
  'generativelanguage.googleapis.com',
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
          .filter(key => key.startsWith('newcore-') && key !== CACHE_NAME)   // 同網域還有教學工具、英文島的快取，不能刪
          .map(key => {
            console.log('[SW] 清除舊快取：', key);
            return caches.delete(key);
          })
      )
    )
  );
  self.clients.claim();
});

// ── Fetch 攔截 ──
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // 授權中心 / GAS / Gemini → 永遠走網路，不快取
  if (NETWORK_ONLY_PATTERNS.some(p => url.includes(p))) {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(
          JSON.stringify({ ok: false, error: '離線中，無法連線至伺服器' }),
          { headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
    return;
  }

  // 頁面和圖示 → 先抓最新，離線才用快取（以前是快取優先，老師會一直看到舊版）
  if (event.request.method !== 'GET' || new URL(url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(event.request));
});

// Network First 策略
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkResponse = await fetch(request, { cache: 'no-cache' });   // 每次都向網站確認有沒有新版
    if (networkResponse.ok) cache.put(request, networkResponse.clone());
    return networkResponse;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || new Response('離線中，資源無法載入', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}
