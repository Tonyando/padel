'use strict';

const scope = new URL(self.registration.scope);
const endpoint = 'https://padel-klub-team.richdune64.chatgpt.site/api/team-package';
const loginCache = 'padel-login-shell-v1';
const gameCache = 'padel-github-game-v1';
const sessionKey = new URL('.team-session', scope);
const routes = ['index.html', 'rules.html', 'style.css', 'game.js', 'backup.js', 'app.js',
  'app.webmanifest', 'icon-192.png', 'icon-512.png', 'court.webp'];
const loginPages = ['', 'index.html', 'signin.js'];
const responseHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};

self.addEventListener('install', event => {
  event.waitUntil(caches.open(loginCache).then(cache => cache.addAll(
    ['', 'signin.js'].map(path => new Request(new URL(path, scope), { cache: 'reload' }))
  )).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('padel-club-app-') || key.startsWith('padel-login-shell-') && key !== loginCache)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

async function authorize(phrase) {
  const request = await fetch(endpoint, {
    method: 'POST',
    credentials: 'omit',
    body: new URLSearchParams({ phrase })
  });
  if (!request.ok) return request.status;
  const { assets, expires } = await request.json();
  if (!Number.isSafeInteger(expires) || expires * 1000 <= Date.now() ||
      !assets || !routes.every(path => Array.isArray(assets['/' + path]))) return 502;

  const cache = await caches.open(gameCache);
  for (const path of routes) {
    const [type, content] = assets['/' + path];
    const bytes = Uint8Array.from(atob(content), character => character.charCodeAt(0));
    await cache.put(new URL(path, scope), new Response(bytes, {
      headers: { ...responseHeaders, 'Content-Type': type }
    }));
  }
  await cache.put(sessionKey, new Response(String(expires)));
  return 200;
}

self.addEventListener('message', event => {
  const reply = event.ports[0];
  if (!reply || !event.source?.url?.startsWith(scope.href)) return;
  if (event.data?.type === 'team-check') {
    reply.postMessage(200);
  } else if (event.data?.type === 'team-login' && typeof event.data.phrase === 'string') {
    event.waitUntil(authorize(event.data.phrase).then(
      result => reply.postMessage(result),
      () => reply.postMessage(503)
    ));
  }
});

async function signedInResponse(path) {
  if (!(await caches.has(gameCache))) return undefined;
  const cache = await caches.open(gameCache);
  const marker = await cache.match(sessionKey);
  if (!marker || Number(await marker.text()) * 1000 <= Date.now()) return undefined;
  return cache.match(new URL(path || 'index.html', scope));
}

async function serve(request, path) {
  const gamePage = await signedInResponse(path);
  if (gamePage) return gamePage;
  if (!loginPages.includes(path)) {
    if (request.mode === 'navigate') return Response.redirect(scope.href, 303);
    return new Response(null, { status: 401 });
  }
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(loginCache);
    return (await cache.match(new URL(path === 'index.html' ? '' : path, scope))) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length);
  if (request.method === 'POST' && path === 'logout') {
    event.respondWith(caches.delete(gameCache).then(() => Response.redirect(scope.href, 303)));
  } else if (request.method === 'GET' && (loginPages.includes(path) || routes.includes(path))) {
    event.respondWith(serve(request, path));
  }
});