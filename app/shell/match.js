// match.js - finding what somebody meant. Whole words come first, then
// how a word begins, then a slip of the thumb. Pure, so it is tested.

/** Lower case, no accents, no punctuation: what is compared. */
export const plain = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const one = (w) => (w.length > 3 ? w.replace(/(?<=o|x|sh|ch|ss)es$|(?<!s)s$/, '') : w);
/** Different words for one thing. Whatever says one of them says them all. */
const SAME = [['fuse box', 'fuse board', 'consumer unit', 'trip switch'], ['stopcock', 'stop tap', 'stop cock'], ['tv', 'telly', 'television'], ['hoover', 'vacuum'], ['loo', 'toilet', 'wc'], ['fridge', 'freezer'], ['wi fi', 'wifi', 'internet', 'broadband'], ['lounge', 'sitting room', 'front room', 'living room'], ['bin', 'rubbish', 'recycling'], ['sofa', 'settee', 'couch'], ['thermostat', 'heating', 'radiator', 'temperature'], ['cooker', 'oven', 'hob'], ['washing machine', 'washer'], ['blind', 'curtain'], ['loft', 'attic'], ['bath', 'tub']].map((g) => g.map((w) => [w, new RegExp(`\\b${w}s?\\b`)]));
/** Words that carry nothing: "turn off the lights" is about lights. */
const LITTLE = new Set('a an the my our your is are was were be been in on of off to for at and do does did i we it me us please can you how much many when where what whats wheres which who turn turned switch show open go find see all any some have has with from'.split(' '));
export const asked = (q) => { const w = plain(q).split(' ').filter(Boolean); const says = w.filter((x) => !LITTLE.has(x)); return says.length ? says : w; };

/** How far apart two words are, counting two letters swapped as one slip.
 *  Stops counting past `most`. */
export function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1; let two = []; let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const row = [i]; for (let j = 1; j <= b.length; j++) { row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1); } if (Math.min(...row) > most) return most + 1; two = prev; prev = row; }
  return prev[b.length];
}
const allowed = (w) => (w.length < 4 ? 0 : w.length < 8 ? 1 : 2);

const seen = new WeakMap();
function made(x) {
  if (seen.has(x)) return seen.get(x); const title = plain(x.title); let hay = plain(`${x.title} ${x.words ?? ''}`); const more = SAME.filter((g) => g.some(([, re]) => re.test(hay))).flatMap((g) => g.map(([w]) => w)); hay = `${hay} ${more.join(' ')}`;
  const words = [...new Set(hay.split(' ').filter(Boolean))]; const m = { title, titled: new Set(title.split(' ').map(one)), hay, words, ones: new Set(words.map(one)), run: hay.replaceAll(' ', '') }; seen.set(x, m); return m;
}
/** How well one word typed fits one thing, 0 when it does not. */
function fits(k, m, loose) {
  if (m.ones.has(one(k))) return m.titled.has(one(k)) ? 6 : 3;
  if (k.length > 1 && m.words.some((w) => w.startsWith(k))) return m.title.split(' ').some((w) => w.startsWith(k)) ? 4 : 2;
  if (k.length > 4 && m.run.includes(k)) return m.title.replaceAll(' ', '').includes(k) ? 3 : 1;
  if (loose && allowed(k) && m.words.some((w) => w[0] === k[0] && slips(k, w, allowed(k)) <= allowed(k))) return 1;
  return 0;
}
/**
 * The things that answer to what was typed, best first. `list` is
 * [{ title, words, boost, sort }]: `sort` 'date' or 'place' is preferred
 * when the question begins with when or where. Slips of the thumb are
 * only forgiven when nothing fits as typed; after that, whatever answers
 * to at least half of a longer question.
 */
export function search(q, list, most = 24) {
  const w = asked(q); if (!w.length) return []; const all = plain(q); const how = /^when/.test(all) ? 'date' : /^where/.test(all) ? 'place' : null;
  const go = (loose, need) => list.map((x) => { const m = made(x); const got = w.map((k) => fits(k, m, loose)); const n = got.filter(Boolean).length; if (n < need) return null; const said = w.join(' '); return { x, s: got.reduce((a, b) => a + b, 0) / w.length + n * 2 + (x.boost ?? 0) + (m.title === all || m.title === said ? 12 : m.title.startsWith(said) ? 3 : 0) + (how && x.sort === how ? 6 : 0) }; }).filter(Boolean).sort((a, b) => b.s - a.s || a.x.title.localeCompare(b.x.title)).slice(0, most).map((y) => y.x);
  for (const [loose, need] of [[false, w.length], [true, w.length], [true, Math.max(1, Math.ceil(w.length / 2))]]) { const got = go(loose, need); if (got.length) return got; }
  return [];
}

/**
 * Whether what was typed can only be meant as something to write down,
 * so that Enter writes it down, rather than a guess made from a word that
 * already has a meaning here. `r` is what capture.js read.
 */
export function plainly(r, q, best = null) {
  if (!r || r.kind === 'inbox' || onlyDay(r, q)) return false; if (['birthday', 'event', 'spend', 'readings'].includes(r.kind)) return true; const said = plain(q);
  if (r.kind === 'basket') return !!r.items || /^(buy|get|need|order|add|more|\d+)\b/.test(said) || said.split(' ').map(one).join(' ') === plain(r.label).split(' ').map(one).join(' ');
  return /\bevery\b/.test(said) || (said.includes(' ') && !(best && asked(q).every((k) => plain(best.title).split(' ').map(one).includes(one(k)))));
}
/** A day and nothing else: "tuesday" asks about Tuesday. */
export const onlyDay = (r, q) => r?.kind === 'event' && !r.repeats && plain(r.title) === plain(q);
