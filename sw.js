'use strict';

const cacheName = 'padel-public-v2';
const scope = self.registration.scope;
const paths = ['./', './index.html', './rules.html', './app.js', './game.js', './backup.js',
  './style.css', './rules.css', './app.webmanifest', './court.webp', './icon-192.png', './icon-512.png'];
const appUrls = new Set(paths.map(path => new URL(path, scope).href));

async function precache() {
  const files = await Promise.all([...appUrls].map(async url => {
    const current = new URL(url);
    current.searchParams.set('v', cacheName);
    const response = await fetch(current, { cache: 'reload' });
    if (!response.ok) throw new Error('Offline asset is unavailable');
    if ((url === scope || url.endsWith('/index.html')) &&
        !(await response.clone().text()).includes('<main id="app"></main>')) {
      throw new Error('The public app shell is unavailable');
    }
    return [url, response];
  }));
  const cache = await caches.open(cacheName);
  await Promise.all(files.map(([url, response]) => cache.put(url, response)));
}

self.addEventListener('install', event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key !== cacheName && (
      key.startsWith('padel-public-') || key.startsWith('padel-club-app-') ||
      key.startsWith('padel-github-game-') || key.startsWith('padel-login-shell-')
    ))
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  url.search = '';
  if (request.method !== 'GET' || !appUrls.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(cache =>
    cache.match(url.href).then(response => response || fetch(request))));
});
