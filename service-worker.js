/**
 * Zen Oscillator - Service Worker
 * PWA対応・オフラインキャッシュ
 */

const CACHE_NAME = 'zen-oscillator-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/script.js',
  '/manifest.json'
];

// インストール時：アセットをキャッシュ
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// アクティベート時：古いキャッシュを削除
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// フェッチ時：キャッシュから返す、なければネットワーク
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // キャッシュヒット
        if (response) {
          return response;
        }

        // ネットワークフェッチ
        return fetch(event.request)
          .then((networkResponse) => {
            // 有効なレスポンスをキャッシュ
            if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
              return networkResponse;
            }

            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });

            return networkResponse;
          })
          .catch(() => {
            // オフライン時のフォールバック
            if (event.request.destination === 'document') {
              return caches.match('/index.html');
            }
          });
      })
  );
});

// バックグラウンド同期（Thundernet対応）
self.addEventListener('sync', (event) => {
  if (event.tag === 'audio-state-sync') {
    event.waitUntil(syncAudioState());
  }
});

// プッシュ通知対応
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    event.waitUntil(
      self.registration.showNotification(data.title || 'Zen Oscillator', {
        body: data.body || 'タイマーが終了しました',
        icon: '/icon-192x192.png',
        badge: '/icon-72x72.png',
        tag: 'zen-oscillator-notification',
        requireInteraction: true
      })
    );
  }
});

// 通知クリック時
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow('/')
  );
});
