// ========================================================
// PENTACLE III - Service Worker
// 本番ビルド専用（開発サーバーでは main.tsx が登録しない）
// ========================================================

const CACHE_NAME = 'pentacle-v4';

// インストール時：即座にアクティベート（waiting をスキップ）
self.addEventListener('install', () => {
  self.skipWaiting();
});

// アクティベート時：
// - 古いキャッシュ（CACHE_NAME 以外）をすべて削除
// - 即座にクライアントを制御下に置く
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // ナビゲーション（HTML）は常に Network-First
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Vite がビルドしたハッシュ付きアセット（例: index-DJwDYUC3.js）は Cache-First でOK
  // ハッシュがファイル名に含まれているため、内容が変わればURLも変わる＝安全
  const isHashedAsset = /\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(url.pathname);

  if (isHashedAsset) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // その他（manifest.json など）は Network-First
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
