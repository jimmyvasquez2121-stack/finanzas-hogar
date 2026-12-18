// ===== SERVICE WORKER =====
// Estrategia: primero la red (para que siempre llegue la versión nueva),
// y si no hay internet, lo guardado en caché.
const CACHE_NAME = 'finanzas-v3.1';

const ARCHIVOS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/css/estilos.css?v=3.0',
    '/css/dashboard.css?v=3.0',
    '/js/almacenamiento.js?v=3.0',
    '/js/calculos.js?v=3.0',
    '/js/firebase-config.js?v=3.0',
    '/js/app.js?v=3.0',
    '/js/formularios.js?v=3.0',
    '/js/dashboard.js?v=3.0',
    '/js/negocios.js?v=3.0',
    '/js/hogar.js?v=3.0',
    '/js/historial.js?v=3.0',
    '/js/configuracion.js?v=3.0',
    '/js/aguinaldos.js?v=3.0'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(ARCHIVOS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(nombres => Promise.all(nombres.filter(n => n !== CACHE_NAME).map(n => caches.delete(n))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    // Solo manejar archivos de esta misma página (Firebase va directo a la red)
    if (url.origin !== self.location.origin) return;

    event.respondWith(
        fetch(req)
            .then(resp => {
                if (resp && resp.status === 200) {
                    const copia = resp.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(req, copia));
                }
                return resp;
            })
            .catch(() => caches.match(req).then(r => r || caches.match('/index.html')))
    );
});
