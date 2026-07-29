const CACHE_NAME = 'pentacle-v1';

// キャッシュ対象は index.html のみ（その他のアセットはネットワーク優先で取得）
// 注意: /src/main.tsx や /src/styles.css は本番ビルド後には存在しないため除外
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  // 新しい SW をすぐに有効化する
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // 古いキャッシュを削除する
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // ナビゲーションリクエスト（ページ遷移）はキャッシュを使用
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('/index.html').then((res) => res || fetch(event.request))
    );
    return;
  }
  // その他のリクエストはネットワーク優先（失敗時にキャッシュを使用）
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
