// mqtt.js - just enough MQTT 3.1.1 to listen and to speak: connect,
// subscribe, publish at most once, keep alive, and reconnect by itself.
// The broker is on this box or this network, never on the internet.
import net from 'node:net';
import tls from 'node:tls';

const two = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; };
const str = (s) => { const b = Buffer.from(s, 'utf8'); return Buffer.concat([two(b.length), b]); };
const size = (n) => { const out = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; out.push(b); } while (n); return Buffer.from(out); };
export const packet = (head, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([Buffer.from([head]), size(body.length), body]); };
/** Take whole packets off the front of what has arrived. */
export function unpack(buf) {
  const out = []; let at = 0;
  while (at < buf.length) {
    let n = 0; let mul = 1; let i = at + 1; let b;
    do { if (i >= buf.length) return { out, rest: buf.subarray(at) }; b = buf[i++]; n += (b & 127) * mul; mul *= 128; if (mul > 128 ** 4) throw new Error('Not MQTT.'); } while (b & 128);
    if (n > 4_000_000) throw new Error('A message too big to be a light switch.'); if (buf.length < i + n) return { out, rest: buf.subarray(at) };
    out.push({ head: buf[at], body: buf.subarray(i, i + n) }); at = i + n;
  }
  return { out, rest: Buffer.alloc(0) };
}
export const topicMatches = (filter, topic) => { const f = filter.split('/'); const t = topic.split('/'); for (let i = 0; i < f.length; i++) { if (f[i] === '#') return true; if (t[i] === undefined || (f[i] !== '+' && f[i] !== t[i])) return false; } return f.length === t.length; };

export function connectMqtt({ host = '127.0.0.1', port = 1883, username, password, secure = false, id = `hub-${process.pid}`, onMessage, onState = () => {}, keepAlive = 30 }) {
  let sock = null; let rest = Buffer.alloc(0); let up = false; let closed = false; let wait = 1000; let beat = null; let heard = 0; let n = 0; const topics = new Set();
  const send = (p) => { if (sock?.writable) sock.write(p); };
  const ask = (list) => { if (!up || !list.length) return; n = (n % 65535) + 1; send(packet(0x82, two(n), ...list.flatMap((t) => [str(t), Buffer.from([0])]))); };
  function open() {
    sock = secure ? tls.connect({ host, port, servername: host }) : net.connect({ host, port }); rest = Buffer.alloc(0); sock.setNoDelay(true);
    sock.on(secure ? 'secureConnect' : 'connect', () => send(packet(0x10, str('MQTT'), Buffer.from([4, 2 | (username ? 128 : 0) | (password ? 64 : 0)]), two(keepAlive), str(id), ...(username ? [str(username)] : []), ...(password ? [str(password)] : []))));
    sock.on('data', (d) => { heard = Date.now(); let got; try { got = unpack(rest.length ? Buffer.concat([rest, d]) : d); } catch { sock.destroy(); return; } rest = Buffer.from(got.rest); for (const p of got.out) take(p); });
    sock.on('error', () => { /* close follows, and says so */ });
    sock.on('close', () => { clearInterval(beat); if (up) { up = false; onState(false); } if (closed) return; setTimeout(open, wait).unref(); wait = Math.min(60_000, wait * 2); });
  }
  function take({ head, body }) {
    const kind = head >> 4;
    if (kind === 2) {
      if (body[1] !== 0) { onState(false, 'The broker refused the name or password.'); sock.destroy(); return; }
      up = true; wait = 1000; onState(true); ask([...topics]); clearInterval(beat);
      beat = setInterval(() => { if (Date.now() - heard > keepAlive * 2000) sock.destroy(); else send(packet(0xc0)); }, keepAlive * 500); beat.unref();
    } else if (kind === 3) {
      const l = body.readUInt16BE(0); const qos = (head >> 1) & 3; if (qos === 1) send(packet(0x40, body.subarray(2 + l, 4 + l)));
      try { onMessage(body.toString('utf8', 2, 2 + l), body.toString('utf8', 2 + l + (qos ? 2 : 0))); } catch { /* one bad message is not worth the connection */ }
    }
  }
  open();
  return {
    get up() { return up; },
    subscribe(list) { const fresh = [].concat(list).filter((t) => !topics.has(t)); fresh.forEach((t) => topics.add(t)); ask(fresh); },
    publish(topic, payload) { if (!up) return false; send(packet(0x30, str(topic), Buffer.from(typeof payload === 'string' ? payload : JSON.stringify(payload)))); return true; },
    close() { closed = true; clearInterval(beat); send(packet(0xe0)); sock?.end(); },
  };
}
