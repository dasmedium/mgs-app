const CACHE = 'gymnastics-skills-v2'
const STATIC_ASSETS = ['/', '/index.html', '/icon.svg', '/manifest.webmanifest']

function isPrivateRequest(request, url) {
  return url.pathname === '/v1' ||
    url.pathname.startsWith('/v1/') ||
    request.headers.has('authorization')
}

function isCacheableAsset(request, url) {
  return request.mode === 'navigate' ||
    STATIC_ASSETS.includes(url.pathname) ||
    url.pathname.startsWith('/assets/')
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || isPrivateRequest(event.request, url)) return
  if (!isCacheableAsset(event.request, url)) return
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone()
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy)))
    }
    return response
  }).catch(() => caches.match(event.request).then(hit => hit || (event.request.mode === 'navigate' ? caches.match('/index.html') : Response.error()))))
})
