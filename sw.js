// sw.js - the app itself, kept on this device, so it opens in a shop with
// no signal. One whole version at a time: a new one is fetched quietly,
// every file of it, and takes over the next time the app is opened. It
// keeps the app and nothing else: never the database, never the house.
const NOTE = 'hh-app'; const box = (build) => caches.open(`hh-app-${build}`); const at = (f) => new URL(f, self.registration.scope).href;
const note = async (k) => (await (await caches.open(NOTE)).match(at(k)))?.text() ?? null;
const write = async (k, v) => { const c = await caches.open(NOTE); if (v) await c.put(at(k), new Response(v)); else await c.delete(at(k)); };

/** Fetch a whole version. Half of one is thrown away. */
let busy = null;
async function gather({ build, files }) {
  if ([await note('now'), await note('next')].includes(build)) return; const c = await box(build);
  try { for (let i = 0; i < files.length; i += 16) await Promise.all(files.slice(i, i + 16).map(async (f) => { const r = await fetch(at(f), { cache: 'reload' }); if (!r.ok) throw new Error(f); await c.put(at(f), r); })); } catch { await caches.delete(`hh-app-${build}`); return; }
  await write(await note('now') ? 'next' : 'now', build);
}
/** The app is being opened: if a newer one is all here, it is that one. */
async function turnOver() { const next = await note('next'); if (!next) return; await write('now', next); await write('next', null); for (const k of await caches.keys()) if (k.startsWith('hh-app-') && k !== `hh-app-${next}`) await caches.delete(k); }

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { busy = (busy ?? Promise.resolve()).then(() => gather(e.data)).then(() => e.source?.postMessage({ ready: e.data.build })); e.waitUntil(busy); });
self.addEventListener('fetch', (e) => {
  const { request: q } = e; const url = new URL(q.url); if (q.method !== 'GET' || !q.url.startsWith(self.registration.scope) || q.cache === 'reload' || q.cache === 'no-store') return;
  e.respondWith((async () => {
    const opening = q.mode === 'navigate'; if (opening) await turnOver(); const build = await note('now'); if (!build) return fetch(q);
    const front = opening && [at(''), at('index.html')].includes(url.origin + url.pathname); return (await (await box(build)).match(front ? at('index.html') : url.origin + url.pathname)) ?? fetch(q);
  })());
});
