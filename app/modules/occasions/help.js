// help.js - presents and cards: what comes next, and by when.
import { daysBetween } from '../../kernel/time.js';

export const STATES = [{ id: 'idea', label: 'Idea' }, { id: 'bought', label: 'Bought' }, { id: 'wrapped', label: 'Wrapped' }, { id: 'given', label: 'Given' }];
const NEXT = { idea: 'bought', ordered: 'bought', bought: 'wrapped', wrapped: 'given', given: null };
export const nextState = (s) => NEXT[s] ?? null;
export const stateWord = (s) => ({ idea: 'Idea', ordered: 'On its way', bought: 'Bought', wrapped: 'Wrapped', given: 'Given' }[s] ?? s);
/** What a button says when somebody has just done it. */
export const didWord = (s) => ({ bought: 'Bought it', wrapped: 'Wrapped it', given: 'Gave it', written: 'Wrote it', posted: 'Posted it' }[s] ?? s);
export const got = (g) => g.state !== 'idea';
export const CARD = { to_write: 'To write', written: 'Written', posted: 'Posted', none: 'None this year' };
export const nextCard = (s) => ({ to_write: 'written', written: 'posted' }[s] ?? null);

/** The one thing to do about a day, and the last good day to do it. */
export function nextMove(o, gifts, card, today) {
  const at = (what, by, icon) => ({ what, by, icon, late: !!by && by < today });
  if (o.present && !gifts.some(got)) return at(gifts.length ? 'Buy the present' : 'Find a present', o.buyBy, 'gift');
  if (o.card && (!card || card.state === 'to_write')) return at('Write the card', o.postBy, 'mail');
  if (o.card && card.state === 'written') return at('Post the card', o.postBy, 'mail');
  if (gifts.some((g) => g.state === 'ordered')) return at('Present on its way', null, 'gift');
  if (gifts.some((g) => g.state === 'bought')) return at('Wrap it', o.on, 'gift');
  return at('All ready', null, 'check');
}

/** What was spent, what the ideas would come to, and how many have no price. */
export function money(gifts) {
  const add = (l) => l.reduce((a, g) => a + (g.price ?? 0), 0); const own = gifts.filter(got); const ideas = gifts.filter((g) => !got(g));
  return { spent: add(own), ideas: add(ideas), unpriced: gifts.filter((g) => g.price === null || g.price === undefined).length };
}

/** "Garden kneeler £32" or a pasted link, read as an idea. */
export function readIdea(text) {
  const link = /https:\/\/\S+/.exec(text)?.[0] ?? null; const price = /\u00a3\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/.exec(text); const idea = text.replace(link ?? '', ' ').replace(price?.[0] ?? '', ' ').replace(/\s+/g, ' ').replace(/[\s,-]+$/, '').trim();
  if (!idea && !link) return null; let host = null; if (!idea) { try { host = new URL(link).hostname.replace(/^www\./, ''); } catch { return null; } }
  return { idea: idea || `Something from ${host}`, price: price ? Number(price[1].replaceAll(',', '')) : null, url: link };
}

const Q = encodeURIComponent;
/** Shops to look in. A search, and nothing more: a person buys. */
export const shops = (words) => [['Amazon', `https://www.amazon.co.uk/s?k=${Q(words)}`], ['John Lewis', `https://www.johnlewis.com/search?search-term=${Q(words)}`], ['Etsy', `https://www.etsy.com/uk/search?q=${Q(words)}`], ['Everywhere', `https://www.google.com/search?tbm=shop&q=${Q(words)}`]].map(([name, url]) => ({ name, url }));

/** Which Christmas is meant: the one just gone, until Twelfth Night. */
export const season = (today) => +today.slice(0, 4) - (today.slice(5) <= '01-06' ? 1 : 0);

// Royal Mail's last days, as published for each year it has said. The
// dates move with the weekend, so another year borrows the newest and
// says that it has.
const PUBLISHED = { 2026: { europe: '12-11', second: '12-18', first: '12-21', special: '12-23' } };
const POST = [['europe', 'Europe'], ['second', 'Second'], ['first', 'First'], ['special', 'Special']];
export function posting(year, today) {
  const from = PUBLISHED[year] ? year : Math.max(...Object.keys(PUBLISHED).map(Number)); const d = PUBLISHED[from];
  return { from, sure: from === year, days: POST.map(([id, label]) => { const on = `${year}-${d[id]}`; return { id, label, on, days: daysBetween(today, on) }; }) };
}

/** Marks along a year, pushed down a line where two would touch. */
export function layOut(list, width, gap = 34) {
  const ends = []; return [...list].sort((a, b) => a.days - b.days).map((o) => { const x = Math.min(width - 15, Math.max(15, (o.days / 365) * width)); let lane = ends.findIndex((e) => x - e >= gap); if (lane < 0) lane = ends.length; ends[lane] = x; return { ...o, x, lane }; });
}
