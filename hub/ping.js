// ping.js - is it there? Opens a connection to a device on this network
// and times it. A refusal is an answer: the thing is up.
import net from 'node:net';

export const reach = (host, port = 80, ms = 1500) => new Promise((done) => {
  const t0 = performance.now(); const s = net.connect({ host, port }); const end = (online) => { s.destroy(); done({ online, latency: online ? Math.round((performance.now() - t0) * 10) / 10 : null }); };
  s.setTimeout(ms, () => end(false)); s.once('connect', () => end(true)); s.once('error', (e) => end(e.code === 'ECONNREFUSED' || e.code === 'ECONNRESET'));
});
/** Look at each device in turn, never all at once. */
export function watch(list, tell, every = 60_000) {
  let stopped = false; const misses = new Map();
  (async () => { while (!stopped) { for (const d of list) { if (stopped) return; const r = await reach(d.host, d.port); const n = r.online ? 0 : (misses.get(d.id) ?? 0) + 1; misses.set(d.id, n); if (r.online || n >= 3) tell(d.id, r.online ? r : { online: false }); await new Promise((f) => { setTimeout(f, every / Math.max(1, list.length)).unref(); }); } if (!list.length) return; } })();
  return () => { stopped = true; };
}
