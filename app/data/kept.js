// kept.js - the household's lists as they were last read, on this device,
// so the shopping list opens in a shop with no signal. Written after every
// read, and gone when somebody signs out.
const BOX = 'hh-lists'; const AT = '/hh-lists.json';
const box = () => (typeof caches === 'undefined' ? null : caches.open(BOX));
export async function keepLists(v) { try { await (await box())?.put(AT, new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } })); } catch { /* no room, or private browsing: it opens with a connection */ } }
export async function keptLists() { try { const r = await (await box())?.match(AT); return r ? await r.json() : null; } catch { return null; } }
export async function forgetLists() { try { await caches.delete(BOX); } catch { /* there was none */ } }
