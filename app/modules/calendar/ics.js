// ics.js - the diary as a file any phone or laptop can take in. To the
// letter of RFC 5545: CRLF, 75 octets a line, UTC times.
import { addDays, dateKey } from '../../kernel/time.js';
import { endOf, span } from './sums.js';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const utc = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
const day = (key) => key.replace(/-/g, '');
/** No line over 75 octets, and no character cut in half. */
export function fold(line) { const enc = new TextEncoder(); const out = []; let cur = ''; let size = 0; for (const ch of line) { const n = enc.encode(ch).length; if (size + n > 75) { out.push(cur); cur = ' '; size = 1; } cur += ch; size += n; } out.push(cur); return out.join('\r\n'); }

const YEARLY = new Set(['birthday', 'christmas', 'anniversary']);
/** `occasions` that fall on the same date each year repeat; the rest go in
 *  once, on the day they fall. */
export function calendar({ events = [], occasions = [], stamp }) {
  const box = (id, lines) => ['BEGIN:VEVENT', `UID:${id}@houseandhome`, `DTSTAMP:${utc(stamp)}`, ...lines.filter(Boolean), 'END:VEVENT']; const text = (k, v) => (v ? `${k}:${esc(v)}` : null);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//House and Home//Calendar//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:House & Home',
    ...events.filter((e) => e.status !== 'cancelled').flatMap((e) => { const s = span(e); return box(e.id, [e.all_day ? `DTSTART;VALUE=DATE:${day(s.from)}` : `DTSTART:${utc(e.starts_at)}`, e.all_day ? `DTEND;VALUE=DATE:${day(addDays(s.to, 1))}` : `DTEND:${utc(endOf(e))}`, text('SUMMARY', e.title), text('LOCATION', e.location), text('DESCRIPTION', e.notes)]); }),
    ...occasions.flatMap((o) => box(o.key.replace(/-\d{4}$/, ''), [`DTSTART;VALUE=DATE:${day(o.on)}`, `DTEND;VALUE=DATE:${day(addDays(o.on, 1))}`, YEARLY.has(o.kind) ? 'RRULE:FREQ=YEARLY' : null, 'TRANSP:TRANSPARENT', text('SUMMARY', o.title)])), 'END:VCALENDAR'];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
export const fileName = (title, stamp) => `${(title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event')}-${dateKey(stamp)}.ics`;
/** Hand it over. The browser makes the file; nothing is sent anywhere. */
export function hand(text, name) { const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000); }
