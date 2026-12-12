/*
 * Service worker de Comunidad Vipers.
 *
 * - Los datos (ranking, torneos, puntos, sesión) NUNCA se guardan: siempre se piden en vivo.
 * - El diseño (JS y CSS con hash en /assets) se guarda para que la app abra rápido.
 * - Las imágenes subidas (/api?img=...) no cambian nunca, así que también se guardan.
 * - Sin internet, las páginas muestran offline.html en lugar de datos viejos.
 *
 * Si cambiás la estrategia, subí VERSION para que los teléfonos descarten lo anterior.
 */
const VERSION = 'v1';
const SHELL = `vipers-shell-${VERSION}`;
const ASSETS = `vipers-assets-${VERSION}`;
const IMAGES = `vipers-images-${VERSION}`;
const KEEP = [SHELL, ASSETS, IMAGES];
const MAX_IMAGES = 150;

const OFFLINE_FILES = ['/offline.html', '/offline.css', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(OFFLINE_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !KEEP.includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i += 1) await cache.delete(keys[i]);
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
    if (cacheName === IMAGES) trim(IMAGES, MAX_IMAGES);
  }
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

async function networkFirstPage(request) {
  try {
    return await fetch(request);
  } catch {
    return (await caches.match('/offline.html')) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Otros dominios (fuentes de Google, etc.) los maneja el navegador como siempre.
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (OFFLINE_FILES.includes(url.pathname)) {
    event.respondWith(cacheFirst(request, SHELL));
    return;
  }

  if (url.pathname === '/api') {
    // Solo las imágenes subidas; el resto de la API siempre va en vivo.
    if (url.searchParams.has('img')) event.respondWith(cacheFirst(request, IMAGES));
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSETS));
    return;
  }

  if (url.pathname.startsWith('/brand/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
