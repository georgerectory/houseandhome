// serve.js - the hub's front desk: the app's own files, what the house
// is doing, and the one way to ask it for something.
//
// Everything but the sign-in needs a session. A page on another site
// cannot use it: the cookie is same-site, a change must come from our
// own origin as JSON, and a name we do not know is turned away.
import http from 'node:http';
import https from 'node:https';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { isIP } from 'node:net';
import { KINDS, ruleMay } from '../app/kernel/capabilities.js';

const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const OPEN = ['app/', 'data/buildings/', 'data/fixtures/', 'icons/']; const SINGLE = ['index.html', 'manifest.webmanifest'];
const COOKIE = 'hh';
const cookies = (req) => Object.fromEntries((req.headers.cookie ?? '').split(';').map((c) => c.trim().split('=')).filter((p) => p.length === 2));

/** Ours is an address, a .local name, or one written in house.json. */
export function ourName(host, names = []) { const h = String(host ?? '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase(); return h === 'localhost' || isIP(h) > 0 || /\.(local|lan|home\.arpa|internal|ts\.net)$/.test(h) || names.includes(h); }

const sameOrigin = (origin, host) => { try { return !!origin && new URL(origin).host === host; } catch { return false; } };

export function createDesk({ root, live, door, keep, version, names = [], tls = null, page = 'index.html', now = () => Date.now(), offers = () => [], onRules = () => {} }) {
  const { house } = live; const streams = new Set(); const nameOf = (id) => house.people().find((p) => p.id === id)?.name ?? id;
  const secure = tls ? '; Secure' : '';
  const headers = { 'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org; connect-src 'self' https://*.supabase.co wss://*.supabase.co; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', ...(tls ? { 'strict-transport-security': 'max-age=31536000' } : {}) };
  const json = (res, code, body, extra = {}) => { res.writeHead(code, { ...headers, 'content-type': 'application/json', 'cache-control': 'no-store', ...extra }); res.end(JSON.stringify(body)); };
  const read = (req) => new Promise((done, no) => { let n = 0; const parts = []; req.on('data', (d) => { n += d.length; if (n > 16_384) { no(Object.assign(new Error('Too long.'), { code: 413 })); req.destroy(); } else parts.push(d); }); req.on('end', () => { try { const j = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error(); done(j); } catch { no(Object.assign(new Error('Not understood.'), { code: 400 })); } }); req.on('error', no); });

  const snapshot = (who) => ({ version, at: now(), example: live.example, name: live.name, tariff: live.tariff, you: who, building: live.building, place: house.place, devices: house.devices.map(({ state, ...d }) => d), states: Object.fromEntries(house.devices.map((d) => [d.id, house.state(d.id)])), rules: house.rules, scenes: house.scenes, people: house.people(), events: house.events, commands: house.commands, offers: who.kind === 'person' ? offers() : [], weather: live.weather() });

  /** What unlocks, opens or disarms: a named person, holding, now. */
  function command(who, b) {
    const device = house.device(b.id); if (!device) return { ok: false, reason: 'There is no such device.' };
    let person = who.person; const lets = KINDS[device.kind].cls === 'security' && !ruleMay(device.kind, b.settings ?? {}, house.state(device.id));
    if (lets && who.kind === 'panel') { if (!b.person || !b.pin) return { ok: false, reason: 'Whose PIN?', pin: true }; const c = door.checkPin(b.person, String(b.pin)); if (!c.ok) { keep?.note(now(), 'refused', { device: b.id, who: b.person, why: 'pin' }); return { ok: false, reason: c.wait ? `Too many tries. Wait ${c.wait} min.` : 'That PIN is not right.', pin: true }; } person = b.person; }
    return house.command(b.id, b.settings, { by: 'person', who: person ? nameOf(person) : who.label || 'A panel', confirmed: b.confirmed === true, key: typeof b.key === 'string' ? b.key.slice(0, 60) : null, sentAt: Number.isFinite(b.sentAt) ? b.sentAt : null });
  }

  const get = {
    '/api/house': (who, res) => json(res, 200, snapshot(who)), '/api/history': (who, res) => json(res, 200, house.history.dump()),
    '/api/log': (who, res, url) => json(res, 200, who.kind === 'person' ? keep.notes(now() - Math.min(730, +(url.searchParams.get('days') ?? 7) || 7) * 864e5) : []),
    '/api/sessions': (who, res) => json(res, 200, who.kind === 'person' ? door.sessions() : []),
    '/api/stream'(who, res, url, req) { if (streams.size >= 24) { json(res, 503, { reason: 'Too many screens at once.' }); return; } res.writeHead(200, { ...headers, 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' }); res.write(': here\n\n'); const s = { res, token: cookies(req)[COOKIE], person: who.kind === 'person' }; streams.add(s); req.on('close', () => streams.delete(s)); },
  };
  const post = {
    '/api/command': (who, b) => command(who, b),
    '/api/scene': (who, b) => house.scene(b.id, { by: 'person', who: who.person ? nameOf(who.person) : who.label || 'A panel' }),
    '/api/rule'(who, b) { if (who.kind !== 'person') return { ok: false, reason: 'Sign in as yourself to change that.' }; const r = house.rules.find((x) => x.id === b.id); if (!r) return { ok: false, reason: 'There is no such rule.' }; r.enabled = b.enabled === true; const all = keep.get('rules', {}); all[r.id] = r.enabled; keep.set('rules', all); keep.note(now(), 'rule', { rule: r.id, enabled: r.enabled, who: who.person }); tell({ topic: 'rules', rules: house.rules }); return { ok: true }; },
    '/api/offer'(who, b) { if (who.kind !== 'person') return { ok: false, reason: 'Sign in as yourself to accept that.' }; const o = offers().find((x) => x.id === b.id); if (!o) return { ok: false, reason: 'That is no longer on offer.' }; const r = onRules(o, b.accept === true, who.person); if (r.ok) tell({ topic: 'rules', rules: house.rules, scenes: house.scenes, offers: offers() }); return r; },
    '/api/run': (who, b) => { const r = house.rules.find((x) => x.id === b.id); if (!r || who.kind !== 'person') return { ok: false, reason: 'Not from here.' }; house.engine.run(r, now()); return { ok: true }; },
  };

  async function file(req, res, path) {
    let p = decodeURIComponent(path).replace(/^\/+/, ''); if (p === '') p = page; p = normalize(p).split(sep).join('/');
    if (p.includes('..') || p.includes('\0') || !(SINGLE.includes(p) || OPEN.some((o) => p.startsWith(o))) || !TYPE[extname(p)]) { json(res, 404, { reason: 'Nothing here.' }); return; }
    const full = join(root, p); const s = await stat(full).catch(() => null); if (!s?.isFile()) { json(res, 404, { reason: 'Nothing here.' }); return; }
    const tag = `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`; if (req.headers['if-none-match'] === tag) { res.writeHead(304, headers); res.end(); return; }
    res.writeHead(200, { ...headers, 'content-type': TYPE[extname(p)], 'cache-control': 'no-cache', etag: tag, ...(p === page ? { 'set-cookie': `hub=1; Path=/; SameSite=Strict${secure}` } : {}) }); res.end(req.method === 'HEAD' ? undefined : await readFile(full));
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://hub'); const path = url.pathname; if (!ourName(req.headers.host, names)) { json(res, 421, { reason: 'Not a name this house answers to.' }); return; }
    if (!path.startsWith('/api/')) { if (req.method !== 'GET' && req.method !== 'HEAD') { json(res, 405, {}); return; } await file(req, res, path); return; }
    const token = cookies(req)[COOKIE]; const who = door.who(token);
    if (req.method === 'GET') { if (path === '/api/hello') { json(res, 200, { hub: true, version, you: who, ...(who ? { saved: keep.saved() } : {}) }); return; } if (!who) { json(res, 401, { reason: 'Sign in first.' }); return; } const h = get[path]; if (!h) { json(res, 404, {}); return; } h(who, res, url, req); return; }
    if (req.method !== 'POST') { json(res, 405, {}); return; } if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) { json(res, 415, { reason: 'JSON only.' }); return; }
    // A phone's shortcut has no origin and no cookie, only its own long
    // secret, and all it can do is say where its owner is.
    if (path === '/api/here') { const b = await read(req); const ok = door.isHere(String(b.person ?? ''), String(b.token ?? '')) && live.arrive(b.person, { home: b.home, miles: Number.isFinite(b.miles) ? b.miles : undefined }); json(res, ok ? 200 : 403, { ok }); return; }
    if (!sameOrigin(req.headers.origin, req.headers.host)) { json(res, 403, { reason: 'Not from this page.' }); return; }
    const b = await read(req);
    if (path === '/api/sign-in') { const r = door.signIn(String(b.name ?? '').trim().toLowerCase(), String(b.passphrase ?? ''), { label: b.label, panel: b.panel === true }); const name = String(b.name ?? '').trim().toLowerCase();
      // People type a passphrase in the wrong box, so what is not a name we
      // know is never written down.
      if (!r.quiet) keep?.note(now(), r.ok ? 'signed in' : 'refused', { who: door.knows(name) ? name : 'A name not known here', panel: b.panel === true }); if (!r.ok) { json(res, 401, { reason: r.wait ? `Too many tries. Wait ${r.wait} min.` : 'That name and passphrase did not match.' }); return; } json(res, 200, { ok: true, kind: r.kind }, { 'set-cookie': `${COOKIE}=${r.token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${r.seconds}${secure}` }); return; }
    if (!who) { json(res, 401, { reason: 'Sign in first.' }); return; }
    if (path === '/api/sign-out') { door.signOut(token); json(res, 200, { ok: true }, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}` }); return; }
    const h = post[path]; if (!h) { json(res, 404, {}); return; } const r = h(who, b) ?? { ok: true }; json(res, r.ok ? 200 : 409, r);
  }

  // What is on offer is for a person to answer, so a wall panel is not told.
  const tell = ({ offers: some, ...m }) => { const all = `data: ${JSON.stringify(m)}\n\n`; const own = some ? `data: ${JSON.stringify({ ...m, offers: some })}\n\n` : all; for (const s of streams) s.res.write(s.person ? own : all); };
  house.subscribe((m) => tell(m.topic === 'state' ? { topic: 'state', id: m.id, state: m.state } : m));
  const beat = setInterval(() => { for (const s of streams) if (door.who(s.token)) s.res.write(': still here\n\n'); else { s.res.end(); streams.delete(s); } }, 20_000); beat.unref();
  const answer = (req, res) => { handle(req, res).catch((e) => { if (!res.headersSent) json(res, e.code >= 400 && e.code < 500 ? e.code : 500, { reason: e.code ? e.message : 'Something went wrong in the hub.' }); else res.end(); }); };
  const server = tls ? https.createServer(tls, answer) : http.createServer(answer); server.requestTimeout = 20_000; server.headersTimeout = 10_000;
  return { server, tell, close: () => { clearInterval(beat); for (const s of streams) s.res.end(); server.close(); } };
}
