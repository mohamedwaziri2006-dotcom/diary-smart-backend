// ==========================================================================
// DIARY SMART — SERVICE WORKER (OFFLINE SUPPORT & CACHING)
// ==========================================================================

importScripts('https://storage.googleapis.com/workbox-cdn/releases/5.1.2/workbox-sw.js');

const CACHE_NAME = 'diary-smart-v4';
const offlineFallbackPage = "index.html";

const assetsToCache = [
  '/',
  '/index.html',
  '/diary.html',
  '/goals.html',
  '/settings.html',
  '/script.js',
  '/icon-192.png',
  '/icon-512.png'
];

// 1. Skip waiting ili Service Worker mpya ichukue nafasi mara moja
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// 2. Usakinishaji na kuhifadhi faili zote kwenye cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(assetsToCache);
    })
  );
  self.skipWaiting();
});

// 3. Kuondoa cache za zamani zilizopitwa na wakati wakati wa activation
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Wezesha navigation preload kama inatumika
if (workbox.navigationPreload.isSupported()) {
  workbox.navigationPreload.enable();
}

// 4. Mfumo wa Fetch (Network-First kwa Script/JS na Offline Fallback kwa Kurasa)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Usiingilie maombi ya kwenda kwenye Backend API ya Render
  if (url.origin !== location.origin) {
    return;
  }

  // Kama ombi ni la kurasa (navigate), tumia mfumo wa offline fallback
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const preloadResp = await event.preloadResponse;
        if (preloadResp) {
          return preloadResp;
        }
        const networkResp = await fetch(event.request);
        return networkResp;
      } catch (error) {
        const cache = await caches.open(CACHE_NAME);
        const cachedResp = await cache.match(offlineFallbackPage);
        return cachedResp || cache.match('/');
      }
    })());
    return;
  }

  // Kwa faili za JavaScript au CSS: Tumia Network-First ili zipakue toleo jipya kila linapokuwepo
  if (event.request.destination === 'script' || event.request.destination === 'style' || url.pathname.endsWith('.js')) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, networkResponse.clone());
            return networkResponse;
          });
        })
        .catch(() => {
          return caches.match(event.request);
        })
    );
    return;
  }

  // Kwa faili zingine (picha, n.k): Cache-First
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      return cachedResponse || fetch(event.request);
    })
  );
});

// 5. Kupokea Web Push Notification na kuonyesha aina ya reminder tu
self.addEventListener('push', (event) => {
  let data = { title: 'Diary Smart', body: 'General Notification', url: '/tasks.html' };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch (e) {
      data.body = event.data.text() || data.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'diary-smart-reminder',
      renotify: true,
      data: { url: data.url || '/tasks.html' }
    })
  );
});

// 6. Kufungua ukurasa wa Diary Smart mtumiaji akigusa notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/tasks.html';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});