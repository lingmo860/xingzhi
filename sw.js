'use strict';
// The builder refreshes the cache version and allowlist from the actual web files.
// BEGIN PRECACHE
const VERSION = '642bd5314146c30bfe54';
const FILES = [
  "assets/eclipse-tall.webp",
  "assets/eclipse.webp",
  "assets/manrope-OFL.txt",
  "assets/manrope.woff2",
  "assets/mark.svg",
  "assets/noto-sans.woff2",
  "assets/notosanssc-OFL.txt",
  "assets/planet-0.png",
  "assets/planet-1.png",
  "assets/planet-2.png",
  "assets/planet-3.png",
  "assets/planet-4.png",
  "assets/planet-5.png",
  "assets/planet-6.png",
  "data/courses.json",
  "data/courses.schema.json",
  "dawn.css",
  "explore.css",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "index.html",
  "manifest.json",
  "reader.css",
  "scripts/app.js",
  "scripts/boot.js",
  "scripts/cards.js",
  "scripts/catalog.js",
  "scripts/cosmos.js",
  "scripts/icons.js",
  "scripts/journey.js",
  "scripts/labs.js",
  "scripts/map.js",
  "scripts/models.js",
  "scripts/objects.js",
  "scripts/planets.js",
  "scripts/pwa.js",
  "settings.js",
  "space.css"
];
// END PRECACHE
const base = self.registration.scope;
const prefix = 'xingzhi-pwa:' + base + ':';
const current = prefix + VERSION;
const index = new URL('index.html', base).href;
// Only build-owned version tokens may be stored. Never key on visitor input.
const files = new Map(FILES.map(name => {
  const url = new URL(name, base).href;
  const versioned = /\.(?:js|css)$/.test(name) || name.startsWith('data/');
  return [url, versioned ? url + '?v=' + VERSION : url];
}));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(current);
    // Commit the whole release in a single batch. A failed install leaves the
    // previous offline version active. Never cache a redirected sign-in page.
    await cache.addAll([...files.values()].map(url => new Request(url, {
      cache: 'reload', credentials: 'omit', redirect: 'error'
    })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== current).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function respond(event, key, cacheFirst) {
  let cache, saved;
  try {
    cache = await caches.open(current);
    saved = await cache.match(key);
  } catch { /* Online browsing still works if local storage is restricted. */ }
  if (cacheFirst && saved) return saved;
  let response;
  try {
    response = await fetch(event.request);
  } catch (error) {
    if (saved) return saved;
    throw error;
  }
  if (response.status >= 500 && saved) return saved;
  if (cache && response.status === 200 && response.type === 'basic' &&
      !response.redirected && !event.request.url.includes('?') &&
      !/no-store|private/i.test(response.headers.get('cache-control') || '')) {
    try { await cache.put(key, response.clone()); } catch { /* Quota exceeded. */ }
  }
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(base)) return;
  url.hash = '';
  url.search = '';
  const key = files.get(url.href === base ? index : url.href);
  if (!key) return;
  if (request.mode === 'navigate' && key !== index) return;
  // JSON and code are network-first so editors can replace courses independently.
  // Hash routes share index.html. User queries never become cache keys.
  event.respondWith(respond(event, key, /\.(png|svg|webp|woff2|txt)$/.test(url.pathname)));
});
