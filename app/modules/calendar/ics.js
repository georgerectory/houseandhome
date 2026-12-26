// ics.js - the diary as a file any phone or laptop can take in. To the
// letter of RFC 5545: CRLF, 75 octets a line, UTC times.
import { addDays, atClock, dateKey, local } from '../../kernel/time.js';
import { endOf, span } from './sums.js';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const utc = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
const day = (key) => key.replace(/-/g, '');
/** No line over 75 octets, and no character cut in half. */
export function fold(line) { const enc = new TextEncoder(); const out = []; let cur = ''; let size = 0; for (const ch of line) { const n = enc.encode(ch).length; if (size + n > 75) { out.push(cur); cur = ' '; size = 1; } cur += ch; size += n; } out.push(cur); return out.join('\r\n'); }

const RULE = { day: 'DAILY', week: 'WEEKLY', fortnight: 'WEEKLY;INTERVAL=2', month: 'MONTHLY', year: 'YEARLY' };
/** A repeat keeps to the clock on the wall, so its times name the zone. */
const wall = (t) => { const { minutes } = local(t); return `${day(dateKey(t))}T${String(Math.floor(minutes / 60)).padStart(2, '0')}${String(Math.floor(minutes % 60)).padStart(2, '0')}00`; };
const ZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/London', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0100', 'TZNAME:BST', 'DTSTART:19700329T010000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000', 'TZNAME:GMT', 'DTSTART:19701025T020000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
/** The 31st falls on the 30th where there is no 31st, as it does here. */
const late = (e, on) => (e.repeats === 'month' && +on.slice(8) > 28 ? `;BYMONTHDAY=${[28, 29, 30, 31].filter((n) => n <= +on.slice(8)).join(',')};BYSETPOS=-1` : '');
const YEARLY = new Set(['birthday', 'christmas', 'anniversary']);
/** `occasions` that fall on the same date each year repeat; the rest go in
 *  once, on the day they fall. */
export function calendar({ events = [], occasions = [], stamp }) {
  const box = (id, lines) => ['BEGIN:VEVENT', `UID:${id}@houseandhome`, `DTSTAMP:${utc(stamp)}`, ...lines.filter(Boolean), 'END:VEVENT']; const text = (k, v) => (v ? `${k}:${esc(v)}` : null);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//House and Home//Calendar//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:House & Home', ...(events.some((e) => e.repeats && !e.all_day) ? ZONE : []),
    ...events.filter((e) => e.status !== 'cancelled').flatMap((e) => { const s = span(e); return box(e.id, [...(e.all_day ? [`DTSTART;VALUE=DATE:${day(s.from)}`, `DTEND;VALUE=DATE:${day(addDays(s.to, 1))}`] : e.repeats ? [`DTSTART;TZID=Europe/London:${wall(e.starts_at)}`, `DTEND;TZID=Europe/London:${wall(endOf(e))}`] : [`DTSTART:${utc(e.starts_at)}`, `DTEND:${utc(endOf(e))}`]), e.repeats ? `RRULE:FREQ=${RULE[e.repeats]}${late(e, s.from)}${e.repeats_until ? `;UNTIL=${e.all_day ? day(e.repeats_until) : utc(atClock(e.repeats_until, 1439))}` : ''}` : null, ...(e.repeats ? (e.skips ?? []).map((k) => (e.all_day ? `EXDATE;VALUE=DATE:${day(k)}` : `EXDATE;TZID=Europe/London:${day(k)}${wall(e.starts_at).slice(8)}`)) : []), text('SUMMARY', e.title), text('LOCATION', e.location), text('DESCRIPTION', e.notes)]); }),
    ...occasions.flatMap((o) => box(o.key.replace(/-\d{4}$/, ''), [`DTSTART;VALUE=DATE:${day(o.on)}`, `DTEND;VALUE=DATE:${day(addDays(o.on, 1))}`, YEARLY.has(o.kind) ? 'RRULE:FREQ=YEARLY' : null, 'TRANSP:TRANSPARENT', text('SUMMARY', o.title)])), 'END:VCALENDAR'];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
export const fileName = (title, stamp) => `${(title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event')}-${dateKey(stamp)}.ics`;
/** Hand it over. The browser makes the file; nothing is sent anywhere. */
export function hand(text, name) { const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000); }
