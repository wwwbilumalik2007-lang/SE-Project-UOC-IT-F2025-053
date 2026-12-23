/**
 * Service Worker for Shopping Wopping PWA (FR-76)
 * Open-source browser caching for offline fallback and fast loading
 */

const CACHE_NAME = 'shopping-wopping-v4';
const ASSETS_TO_CACHE = [
  '/',
  '/catalog',
  '/css/style.css',
  '/css/responsive.css',
  '/css/rtl.css',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).catch(err => console.log('PWA cache pre-load skipped for dynamic routes:', err))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Only cache GET requests
  if (event.request.method !== 'GET') return;
  
  event.respondWith(
    fetch(event.request).catch(() => {
      return caches.match(event.request);
    })
  );
});