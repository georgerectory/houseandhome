// links.js - where each thing on this screen has its home: a house on
// its own page, the rest behind a tab. What a figure feeds and what a
// decision changed are read from the rows, never from a second list.
import { DEPENDS } from '../../engine/road-ahead/provenance.js';
import { offerInputs } from '../../engine/offer.js';
import { LIMIT_RESTS, joinedTo, named } from './help.js';

/** A thing's home by its kind and its code: { path, more }, or nothing
 *  when it has none here. */
export function homeOf(type, code, data) {
  const behind = (see, q) => ({ more: { tab: 'behind', see, ...(q ? { q } : {}) } });
  switch (type) {
    case 'ra_variable': case 'ra_variables': return behind('figures', code);
    case 'ra_rule': return behind('rules');
    case 'decision': return behind('decisions', code);
    case 'signal': return behind('words', code);
    case 'road': return { more: { tab: 'roads', q: code } };
    case 'ra_scenarios': return { more: { tab: 'roads', s: code } };
    case 'listing': case 'ra_listings': return { path: code };
    case 'evidence': { const e = data?.evidence.find((x) => x.code === code); return e ? { path: e.used_in, more: { tab: 'found' } } : null; }
    default: return null;
  }
}

/** Every figure behind a sum, by the words `feeds` gives it below. */
export const BEHIND = Object.freeze({ house: 'answer on every house', road: 'every road', offer: 'the most an offer could be' });
export const figuresFor = (sum) => ({ tab: 'behind', see: 'figures', q: BEHIND[sum] });

const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
/** Every sum each figure feeds, and where that sum is shown. An offer is
 *  asked, not listed: a figure feeds it if the offer changes without it. */
export function feeds(data) {
  const { variables } = data; const offer = (list) => JSON.stringify(offerInputs(list, [])); const whole = offer(variables); const ways = JSON.stringify(variables.find((v) => v.key === 'routes.inputs')?.value ?? null);
  const roads = { more: { tab: 'roads' } }; const behind = (see) => ({ more: { tab: 'behind', see } });
  return new Map(variables.map(({ key }) => {
    const house = [DEPENDS.profit.includes(key) && 'profit', LIMIT_RESTS.includes(key) && 'limit', DEPENDS.cash_left.includes(key) && 'cash left', key === 'mortgage.mip_amount' && 'loan', DEPENDS.verdict.includes(key) && 'answer'].filter(Boolean);
    const list = [house.length > 0 && { text: `the ${and(house)} on every house`, path: null, more: { tab: 'houses' } }, DEPENDS.forever_budget.includes(key) && { text: BEHIND.road, ...roads }, key === 'targets.endgame_today_target' && { text: 'the target the roads are held to', ...roads },
      (key.startsWith('offer.') || offer(variables.filter((v) => v.key !== key)) !== whole) && { text: BEHIND.offer, ...behind('offer') }, (key === 'routes.inputs' || ways.includes(`"$var":"${key}"`)) && { text: 'the wait until the next home', ...roads },
      ...data.rules.filter((r) => r.params?.includes(key)).map((r) => ({ text: `rule ${r.code}`, ...behind('rules') }))];
    return [key, list.filter(Boolean)];
  }));
}

/** What a decision changed: the rules written from it, the figures and
 *  logged changes that name it, and the words it answers. */
export function changedBy(code, data) {
  const names = new RegExp(`(^|[^\\w-])${code}(?![\\w-])`); const says = (...texts) => texts.some((t) => names.test(t ?? '')); const at = (type, c) => homeOf(type, c, data); const type = { ra_variables: 'the figure', ra_scenarios: 'the case', ra_listings: '' };
  const all = [...data.rules.filter((r) => r.decision_code === code).map((r) => ({ text: `rule ${r.code}`, ...at('ra_rule', r.code) })),
    ...data.variables.filter((v) => says(v.source)).map((v) => ({ text: `the figure ${named(v.label ?? v.key)}`, ...at('ra_variable', v.key) })), ...data.changes.filter((c) => c.code && says(c.source, c.why)).map((c) => ({ text: `${type[c.entity_type] ?? ''} ${named(c.label ?? c.code)}`.trim(), ...at(c.entity_type, c.code) })),
    ...data.signals.filter((s) => (s.links ?? []).some((l) => l.type === 'decision' && l.code === code)).map((s) => ({ text: 'your words', ...at('signal', s.code) }))];
  return all.filter((x, i) => all.findIndex((y) => y.text === x.text && y.more?.q === x.more?.q && y.path === x.path) === i);
}
/** What some words are joined to, each with its home. */
export const joined = (s, data) => joinedTo(s, data).map((l) => ({ ...l, ...homeOf(l.type, l.code, data) }));
/** The decision a day in the diary is the checkpoint of. */
export const waitsOn = (title, decisions) => decisions.find((d) => d.is_current && d.checkpoint && String(title).startsWith(`${d.checkpoint}:`)) ?? null;
