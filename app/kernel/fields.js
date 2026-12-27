// fields.js - what was typed into a form, as the values of a row.
//
// A field is { key, label, type, must, get(row), out(value, row) }. What
// was not touched is not sent, so two people changing two things about
// one row never undo each other.
const two = (n) => String(n).padStart(2, '0');
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const daysIn = (m) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 0;
/** A day of the year. A year nobody has said is kept as 1896, which had a
 *  29 February; 1900 did not. Every reader asks whether it is after 1900. */
export const dayParts = (key) => { const [y, m, d] = String(key ?? '').split('-').map(Number); return key ? { d: String(d), m: String(m), y: y > 1900 ? String(y) : '' } : { d: '', m: '', y: '' }; };

/** What a field holds before anybody types: the row's own answer. */
export function start(fields, row) { return Object.fromEntries(fields.map((f) => { const v = f.get ? f.get(row ?? {}) : row?.[f.key] ?? f.blank ?? null; return [f.key, f.type === 'day' ? dayParts(v) : f.type === 'many' ? [...(v ?? [])] : f.type === 'yes' ? !!v : f.type === 'pick' ? v : v === null ? '' : String(v)]; })); }
/** One value, tidied: null for nothing said. */
export function tidy(f, v) {
  switch (f.type) {
    case 'number': { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return String(v ?? '').trim() === '' || !Number.isFinite(n) ? null : n; }
    case 'day': return v.d && v.m ? `${/^\d{4}$/.test(v.y ?? '') ? v.y : 1896}-${two(+v.m)}-${two(+v.d)}` : null;
    case 'url': { const s = String(v ?? '').trim(); return !s ? null : /^https?:\/\//i.test(s) ? s.replace(/^http:/i, 'https:') : `https://${s}`; }
    case 'many': case 'yes': case 'pick': return v ?? null;
    default: { const s = String(v ?? '').trim(); return s === '' ? null : s; }
  }
}
/** What is wrong with an answer, in words, or null. `check` may look at
 *  the other answers too. */
export function wrong(f, v, all = {}) {
  const x = tidy(f, v);
  if (f.must && (x === null || x === '')) return 'This one is needed';
  if (f.type === 'day' && (v.d || v.m || v.y) && !(+v.m && +v.d >= 1 && +v.d <= daysIn(+v.m))) return 'That is not a day of the year';
  if (f.type === 'day' && v.y && !(/^\d{4}$/.test(v.y) && +v.y > 1900 && +v.y < 2200)) return 'The year in full, or leave it out';
  if (f.type === 'number' && x !== null && f.min !== undefined && x < f.min) return `${f.min} or more`;
  if (f.type === 'url' && x) { try { if (!new URL(x).hostname.includes('.')) return 'That is not a web address'; } catch { return 'That is not a web address'; } }
  return x === null ? null : f.check?.(x, all) ?? null;
}
/** The columns to write: only what was changed. */
export function changed(fields, values, row = null) {
  const was = start(fields, row); const out = {};
  for (const f of fields) { const v = tidy(f, values[f.key]); if (row && same(v, tidy(f, was[f.key]))) continue; if (!row && (v === null || (f.type === 'many' && !v.length)) && !f.out) continue; if (f.out) Object.assign(out, f.out(v, row)); else out[f.key] = v; }
  return out;
}
