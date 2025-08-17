
importScripts('https://storage.googleapis.com/workbox-cdn/releases/6.4.1/workbox-sw.js');

workbox.setConfig({ debug: false });

const { registerRoute } = workbox.routing;
const { CacheFirst, NetworkFirst, StaleWhileRevalidate } = workbox.strategies;
const { CacheableResponsePlugin } = workbox.cacheableResponse;
const { ExpirationPlugin } = workbox.expiration;
const { precacheAndRoute } = workbox.precaching;

// Precache the app shell
precacheAndRoute([
  { url: '/index.html', revision: null },
  // Add other assets to precache here, e.g., JS, CSS, fonts, main icons
  // Since we are in a single file environment, we'll mainly rely on runtime caching
]);

// Caching strategy for the app's own assets (JS, CSS, etc.)
// In a real build, these would have revisions. Here we use StaleWhileRevalidate.
registerRoute(
  ({ request }) => request.destination === 'script' || request.destination === 'style',
  new StaleWhileRevalidate({
    cacheName: 'static-resources',
  })
);

// Caching strategy for Open Food Facts API
registerRoute(
  ({ url }) => url.hostname === 'world.openfoodfacts.org',
  new NetworkFirst({
    cacheName: 'food-api-cache',
    plugins: [
      new CacheableResponsePlugin({
        statuses: [0, 200], // Cache successful responses and opaque responses
      }),
      new ExpirationPlugin({
        maxEntries: 50,
        maxAgeSeconds: 24 * 60 * 60, // 1 Day
      }),
    ],
  })
);

// Caching strategy for food images
registerRoute(
  ({ request }) => request.destination === 'image' && request.url.includes('images.openfoodfacts.org'),
  new CacheFirst({
    cacheName: 'food-image-cache',
    plugins: [
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
      new ExpirationPlugin({
        maxEntries: 100,
        maxAgeSeconds: 30 * 24 * 60 * 60, // 30 Days
      }),
    ],
  })
);

// Offline fallback for navigation
const { warmStrategyCache } = workbox.recipes;
const strategy = new StaleWhileRevalidate();
const urls = ['/index.html'];
warmStrategyCache({ urls, strategy });

registerRoute(
  ({ request }) => request.mode === 'navigate',
  async ({ event }) => {
    try {
      return await strategy.handle({ event, request: event.request });
    } catch (error) {
      return caches.match('/index.html');
    }
  }
);


self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
