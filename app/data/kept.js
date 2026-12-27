// kept.js - the household's lists as they were last read, on this device,
// so the shopping list opens in a shop with no signal. Written after every
// read, and gone when somebody signs out.
const BOX = 'hh-lists'; const AT = '/hh-lists.json'; const HOUSE = '/hh-house.json';
const box = () => (typeof caches === 'undefined' ? null : caches.open(BOX));
async function put(at, v) { try { await (await box())?.put(at, new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } })); } catch { /* no room, or private browsing: it opens with a connection */ } }
async function got(at) { try { const r = await (await box())?.match(at); return r ? await r.json() : null; } catch { return null; } }
export const keepLists = (v) => put(AT, v);
export const keptLists = () => got(AT);
/** The drawing of the real house, which is private and changes seldom. */
export const keepHouse = (v) => put(HOUSE, v);
export const keptHouse = () => got(HOUSE);
export async function forgetLists() { try { await caches.delete(BOX); } catch { /* there was none */ } }
