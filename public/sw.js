// Service worker de Antojitos MXL: que el sitio aguante señal débil o nula.
// - Páginas: primero la red (máx. 2.5 s); si no hay, la copia guardada; si no, /sin-senal.
// - Archivos de Next (/_next/static, con hash) e íconos: primero el caché.
// - Mosaicos del mapa (OpenStreetMap): primero el caché (máx. 300), para no gastar datos.
// - Supabase, /admin y /auth: siempre la red (datos privados o que cambian).
// VERSION llega en la URL (/sw.js?v=<commit>): cada deploy estrena caché de páginas y archivos,
// así nunca se sirve HTML viejo apuntando a archivos que ya no existen. Los mosaicos se conservan.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'local';
const PAGINAS = `paginas-${VERSION}`;
const ESTATICOS = `estaticos-${VERSION}`;
const MOSAICOS = 'mosaicos-v1';
const MAX_PAGINAS = 40;
const MAX_ESTATICOS = 150;
const MAX_MOSAICOS = 300;
const ESPERA_RED_MS = 2500;
const OFFLINE = '/sin-senal';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGINAS)
      // Si alguna falla (señal mala al instalar) no se cancela la instalación.
      .then((c) => Promise.allSettled([OFFLINE, '/'].map((u) => c.add(u))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const vigentes = [PAGINAS, ESTATICOS, MOSAICOS];
  event.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => !vigentes.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function recortar(nombre, max) {
  const cache = await caches.open(nombre);
  const llaves = await cache.keys();
  for (let i = 0; i < llaves.length - max; i++) await cache.delete(llaves[i]);
}

function conLimite(promesa, ms) {
  return new Promise((ok, mal) => {
    const t = setTimeout(() => mal(new Error('tiempo agotado')), ms);
    promesa.then((r) => { clearTimeout(t); ok(r); }, (e) => { clearTimeout(t); mal(e); });
  });
}

async function pagina(event) {
  const req = event.request;
  const cache = await caches.open(PAGINAS);
  const red = fetch(req);
  // Si la red tarda pero sí responde, de todos modos se guarda la copia nueva.
  event.waitUntil(
    red.then(async (res) => {
      if (res.ok && res.type === 'basic') {
        await cache.put(req, res.clone());
        await recortar(PAGINAS, MAX_PAGINAS);
      }
    }).catch(() => {}),
  );
  try {
    const res = await conLimite(red, ESPERA_RED_MS);
    return res.ok ? res.clone() : (await cache.match(req)) ?? res.clone();
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) ?? (await cache.match(OFFLINE)) ?? Response.error();
  }
}

async function primeroCache(event, nombre, max) {
  const req = event.request;
  const cache = await caches.open(nombre);
  const guardada = await cache.match(req);
  if (guardada) return guardada;
  const res = await fetch(req);
  if (res.ok) {
    event.waitUntil(cache.put(req, res.clone()).then(() => recortar(nombre, max)).catch(() => {}));
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/auth')) return;
    if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
      event.respondWith(primeroCache(event, ESTATICOS, MAX_ESTATICOS));
      return;
    }
    if (req.mode === 'navigate') event.respondWith(pagina(event));
    return;
  }

  if (url.hostname === 'tile.openstreetmap.org') event.respondWith(primeroCache(event, MOSAICOS, MAX_MOSAICOS));
});
