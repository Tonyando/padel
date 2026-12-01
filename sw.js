'use strict';

const cacheName = 'padel-club-app-v5';
const appFiles = ['./', './index.html', './rules.html', './style.css', './game.js', './app.js', './app.webmanifest', './icon-192.png', './icon-512.png', './court.webp'];
const appUrls = new Set(appFiles.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName)
    .then(cache => cache.addAll(appFiles.map(file => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('padel-club-app-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !appUrls.has(request.url)) return;
  event.respondWith(caches.open(cacheName).then(cache =>
    cache.match(request).then(response => response || fetch(request))));
});
